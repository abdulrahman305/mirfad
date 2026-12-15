import { z } from "zod";
import { assertInstitutionPermission, type InstitutionContext } from "./authorization";
import { generateTimetable } from "./timetable-engine";
import { prisma } from "./prisma";

const requirementSchema = z.object({
  classGroupId: z.string().min(1),
  teacherUserId: z.string().min(1),
  subject: z.string().trim().min(1).max(80),
  periodsPerWeek: z.number().int().min(1).max(84),
  roomName: z.string().trim().max(80).optional().nullable()
});
const createPlanSchema = z.object({
  name: z.string().trim().min(1).max(100),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/),
  daysPerWeek: z.number().int().min(1).max(7).default(5),
  periodsPerDay: z.number().int().min(1).max(12).default(7),
  requirements: z.array(requirementSchema).min(1).max(200)
});

export class TimetableValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimetableValidationError";
  }
}

export async function createTimetablePlan(context: InstitutionContext, input: unknown) {
  assertInstitutionPermission(context, "timetable:manage");
  const parsed = createPlanSchema.safeParse(input);
  if (!parsed.success) {
    throw new TimetableValidationError(parsed.error.issues[0]?.message ?? "Invalid timetable plan.");
  }
  const capacity = parsed.data.daysPerWeek * parsed.data.periodsPerDay;
  const total = parsed.data.requirements.reduce((sum, item) => sum + item.periodsPerWeek, 0);
  if (total > 500 || parsed.data.requirements.some((item) => item.periodsPerWeek > capacity)) {
    throw new TimetableValidationError("The requested weekly periods exceed the timetable capacity.");
  }

  const classIds = [...new Set(parsed.data.requirements.map((item) => item.classGroupId))];
  const teacherIds = [...new Set(parsed.data.requirements.map((item) => item.teacherUserId))];
  const [classes, teachers] = await Promise.all([
    prisma.classGroup.findMany({
      where: { institutionId: context.institutionId, id: { in: classIds } },
      select: { id: true }
    }),
    prisma.membership.findMany({
      where: {
        institutionId: context.institutionId,
        userId: { in: teacherIds },
        role: { in: ["TEACHER", "SCHOOL_LEADER", "ADMIN", "OWNER"] }
      },
      select: { userId: true }
    })
  ]);
  if (classes.length !== classIds.length) {
    throw new TimetableValidationError("Every selected class must belong to this institution.");
  }
  if (teachers.length !== teacherIds.length) {
    throw new TimetableValidationError("Every selected teacher must be a member of this institution.");
  }

  return prisma.$transaction(async (tx) => {
    const plan = await tx.timetablePlan.create({
      data: {
        institutionId: context.institutionId,
        name: parsed.data.name,
        academicYear: parsed.data.academicYear,
        daysPerWeek: parsed.data.daysPerWeek,
        periodsPerDay: parsed.data.periodsPerDay,
        createdById: context.userId
      }
    });
    await tx.timetableRequirement.createMany({
      data: parsed.data.requirements.map((requirement) => ({
        ...requirement,
        roomName: requirement.roomName || null,
        planId: plan.id
      }))
    });
    await tx.classTeacherAssignment.createMany({
      data: parsed.data.requirements.map((requirement) => ({
        institutionId: context.institutionId,
        classGroupId: requirement.classGroupId,
        teacherUserId: requirement.teacherUserId,
        subject: requirement.subject
      })),
      skipDuplicates: true
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "timetable.plan_created",
        entityType: "TimetablePlan",
        entityId: plan.id,
        metadata: { requirementCount: parsed.data.requirements.length }
      }
    });
    return plan;
  });
}

export async function listTimetablePlans(context: InstitutionContext) {
  assertInstitutionPermission(context, "timetable:read");
  return prisma.timetablePlan.findMany({
    where: {
      institutionId: context.institutionId,
      ...(context.role === "TEACHER" ? {
        requirements: { some: { teacherUserId: context.userId } }
      } : {})
    },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      academicYear: true,
      daysPerWeek: true,
      periodsPerDay: true,
      status: true,
      createdAt: true,
      _count: { select: { requirements: true, slots: true } }
    }
  });
}

export async function getTimetablePlan(context: InstitutionContext, planId: string) {
  assertInstitutionPermission(context, "timetable:read");
  const plan = await prisma.timetablePlan.findFirst({
    where: { id: planId, institutionId: context.institutionId },
    include: {
      requirements: {
        include: { classGroup: { select: { name: true } } },
        orderBy: [{ classGroupId: "asc" }, { subject: "asc" }]
      },
      slots: {
        include: { classGroup: { select: { name: true } } },
        orderBy: [{ dayOfWeek: "asc" }, { periodIndex: "asc" }, { classGroupId: "asc" }]
      }
    }
  });
  if (!plan) throw new TimetableValidationError("Timetable plan not found.");
  if (context.role === "TEACHER") {
    return {
      ...plan,
      requirements: plan.requirements.filter((item) => item.teacherUserId === context.userId),
      slots: plan.slots.filter((item) => item.teacherUserId === context.userId)
    };
  }
  return plan;
}

export async function generateTimetablePlan(context: InstitutionContext, planId: string) {
  assertInstitutionPermission(context, "timetable:manage");
  const plan = await prisma.timetablePlan.findFirst({
    where: { id: planId, institutionId: context.institutionId },
    include: { requirements: true }
  });
  if (!plan) throw new TimetableValidationError("Timetable plan not found.");
  if (plan.status === "PUBLISHED") {
    throw new TimetableValidationError("Published timetables are locked. Create a new draft to make changes.");
  }

  const teacherIds = [...new Set(plan.requirements.map((item) => item.teacherUserId))];
  const unavailable = teacherIds.length
    ? await prisma.teacherAvailability.findMany({
        where: {
          institutionId: context.institutionId,
          teacherUserId: { in: teacherIds },
          isAvailable: false
        },
        select: { teacherUserId: true, dayOfWeek: true, periodIndex: true }
      })
    : [];

  const result = generateTimetable({
    daysPerWeek: plan.daysPerWeek,
    periodsPerDay: plan.periodsPerDay,
    requirements: plan.requirements.map((item) => ({
      classGroupId: item.classGroupId,
      teacherUserId: item.teacherUserId,
      subject: item.subject,
      periodsPerWeek: item.periodsPerWeek,
      roomName: item.roomName
    })),
    unavailable
  });
  if (!result.ok) return result;

  await prisma.$transaction(async (tx) => {
    await tx.timetableSlot.deleteMany({ where: { planId, plan: { institutionId: context.institutionId } } });
    await tx.timetableSlot.createMany({
      data: result.slots.map((slot) => ({ ...slot, planId }))
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "timetable.generated",
        entityType: "TimetablePlan",
        entityId: planId,
        metadata: { lessonCount: result.slots.length, exploredNodes: result.exploredNodes }
      }
    });
  });
  return { ...result, status: "DRAFT" as const };
}

export async function moveTimetableSlot(
  context: InstitutionContext,
  planId: string,
  slotId: string,
  input: unknown
) {
  assertInstitutionPermission(context, "timetable:manage");
  const parsed = z.object({
    dayOfWeek: z.number().int().min(1).max(7),
    periodIndex: z.number().int().min(1).max(16)
  }).safeParse(input);
  if (!parsed.success) throw new TimetableValidationError("Choose a valid day and period.");

  return prisma.$transaction(async (tx) => {
    const slot = await tx.timetableSlot.findFirst({
      where: { id: slotId, planId, plan: { institutionId: context.institutionId, status: "DRAFT" } },
      include: { plan: true }
    });
    if (!slot) throw new TimetableValidationError("Draft timetable slot not found.");
    if (parsed.data.dayOfWeek > slot.plan.daysPerWeek ||
        parsed.data.periodIndex > slot.plan.periodsPerDay) {
      throw new TimetableValidationError("The selected time is outside the plan's timetable grid.");
    }
    const availability = await tx.teacherAvailability.findFirst({
      where: {
        institutionId: context.institutionId,
        teacherUserId: slot.teacherUserId,
        dayOfWeek: parsed.data.dayOfWeek,
        periodIndex: parsed.data.periodIndex,
        isAvailable: false
      },
      select: { id: true }
    });
    if (availability) throw new TimetableValidationError("This teacher is unavailable at the selected time.");

    const conflict = await tx.timetableSlot.findFirst({
      where: {
        planId,
        id: { not: slotId },
        dayOfWeek: parsed.data.dayOfWeek,
        periodIndex: parsed.data.periodIndex,
        OR: [
          { classGroupId: slot.classGroupId },
          { teacherUserId: slot.teacherUserId },
          ...(slot.roomName ? [{ roomName: { equals: slot.roomName, mode: "insensitive" as const } }] : [])
        ]
      },
      select: { classGroupId: true, teacherUserId: true, roomName: true }
    });
    if (conflict) {
      const reason = conflict.classGroupId === slot.classGroupId ? "class" :
        conflict.teacherUserId === slot.teacherUserId ? "teacher" : "room";
      throw new TimetableValidationError(`The selected period conflicts with another ${reason} booking.`);
    }

    const updated = await tx.timetableSlot.update({
      where: { id: slotId },
      data: parsed.data
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "timetable.slot_moved",
        entityType: "TimetableSlot",
        entityId: slotId,
        metadata: {
          from: { dayOfWeek: slot.dayOfWeek, periodIndex: slot.periodIndex },
          to: parsed.data
        }
      }
    });
    return updated;
  });
}

export async function publishTimetablePlan(
  context: InstitutionContext,
  planId: string,
  confirm: unknown
) {
  assertInstitutionPermission(context, "timetable:manage");
  if (confirm !== true) throw new TimetableValidationError("Explicit confirmation is required to publish.");
  return prisma.$transaction(async (tx) => {
    const plan = await tx.timetablePlan.findFirst({
      where: { id: planId, institutionId: context.institutionId, status: "DRAFT" },
      include: { _count: { select: { slots: true } }, requirements: true }
    });
    if (!plan) throw new TimetableValidationError("Draft timetable plan not found.");
    const required = plan.requirements.reduce((sum, item) => sum + item.periodsPerWeek, 0);
    if (required === 0 || plan._count.slots !== required) {
      throw new TimetableValidationError("Generate a complete timetable before publishing.");
    }
    const updated = await tx.timetablePlan.update({
      where: { id: planId },
      data: { status: "PUBLISHED" }
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "timetable.published",
        entityType: "TimetablePlan",
        entityId: planId,
        metadata: { slotCount: required }
      }
    });
    return updated;
  });
}

export async function setTeacherAvailability(
  context: InstitutionContext,
  input: unknown
) {
  assertInstitutionPermission(context, "timetable:manage");
  const parsed = z.object({
    teacherUserId: z.string().min(1),
    slots: z.array(z.object({
      dayOfWeek: z.number().int().min(1).max(7),
      periodIndex: z.number().int().min(1).max(16),
      isAvailable: z.boolean()
    })).min(1).max(84).refine(
      (slots) => new Set(slots.map((slot) => `${slot.dayOfWeek}:${slot.periodIndex}`)).size === slots.length,
      "Each weekly period may appear only once."
    )
  }).safeParse(input);
  if (!parsed.success) throw new TimetableValidationError("Provide a teacher and unique weekly availability periods.");

  const teacher = await prisma.membership.findFirst({
    where: {
      institutionId: context.institutionId,
      userId: parsed.data.teacherUserId,
      role: { in: ["TEACHER", "SCHOOL_LEADER", "ADMIN", "OWNER"] }
    },
    select: { userId: true }
  });
  if (!teacher) throw new TimetableValidationError("The selected teacher is not in this institution.");

  await prisma.$transaction(async (tx) => {
    for (const slot of parsed.data.slots) {
      await tx.teacherAvailability.upsert({
        where: {
          institutionId_teacherUserId_dayOfWeek_periodIndex: {
            institutionId: context.institutionId,
            teacherUserId: teacher.userId,
            dayOfWeek: slot.dayOfWeek,
            periodIndex: slot.periodIndex
          }
        },
        create: {
          institutionId: context.institutionId,
          teacherUserId: teacher.userId,
          ...slot
        },
        update: { isAvailable: slot.isAvailable }
      });
    }
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "timetable.teacher_availability_updated",
        entityType: "TeacherAvailability",
        entityId: teacher.userId,
        metadata: { updatedPeriods: parsed.data.slots.length }
      }
    });
  });
  return { updated: parsed.data.slots.length };
}

export function assertTeacherAvailabilityScope(
  context: InstitutionContext,
  teacherUserId: string
): void {
  if (context.role === "TEACHER" && teacherUserId !== context.userId) {
    throw new Error("Forbidden: teachers may only view their own availability.");
  }
}

export async function getTeacherAvailability(
  context: InstitutionContext,
  teacherUserId: string
) {
  assertInstitutionPermission(context, "timetable:read");
  assertTeacherAvailabilityScope(context, teacherUserId);
  const teacher = await prisma.membership.findFirst({
    where: { institutionId: context.institutionId, userId: teacherUserId },
    select: { userId: true }
  });
  if (!teacher) throw new TimetableValidationError("The teacher is not in this institution.");
  return prisma.teacherAvailability.findMany({
    where: { institutionId: context.institutionId, teacherUserId },
    orderBy: [{ dayOfWeek: "asc" }, { periodIndex: "asc" }],
    select: { dayOfWeek: true, periodIndex: true, isAvailable: true }
  });
}

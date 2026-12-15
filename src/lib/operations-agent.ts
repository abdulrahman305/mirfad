import { z } from "zod";
import { assertInstitutionPermission, type InstitutionContext } from "./authorization";
import { getAttendanceReport, getGradeReport } from "./reports";
import { prisma } from "./prisma";
import { getAccessibleClassIds } from "./class-scope";

const requestSchema = z.discriminatedUnion("task", [
  z.object({
    task: z.literal("attendance_summary"),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    classGroupId: z.string().min(1).optional()
  }),
  z.object({ task: z.literal("performance_review") }),
  z.object({ task: z.literal("outstanding_tasks") }),
  z.object({ task: z.literal("timetable_check"), planId: z.string().min(1) })
]);

export type OperationsRequest = z.infer<typeof requestSchema>;
export type OperationsFinding = {
  title: string;
  detail: string;
  source: string;
  suggestedNextStep?: string;
};
export type OperationsResponse = {
  provider: "local-rules";
  summary: string;
  findings: OperationsFinding[];
  writesPerformed: false;
};

export interface OperationsProvider {
  readonly id: string;
  run(context: InstitutionContext, input: unknown): Promise<OperationsResponse>;
}

/** Keep administrative task counts inside the current user's class scope. */
export function buildDraftAssessmentScope(
  institutionId: string,
  accessibleClassIds: string[] | null
) {
  return {
    institutionId,
    status: "DRAFT" as const,
    ...(accessibleClassIds === null ? {} : { classGroupId: { in: accessibleClassIds } })
  };
}

export class OperationsAgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OperationsAgentError";
  }
}

/**
 * Deterministic provider built on institution data and rules. This provider
 * never writes records and never pretends to be a generative model.
 */
export class LocalOperationsProvider implements OperationsProvider {
  readonly id = "local-rules" as const;

  async run(context: InstitutionContext, input: unknown): Promise<OperationsResponse> {
    const parsed = requestSchema.safeParse(input);
    if (!parsed.success) throw new OperationsAgentError(parsed.error.issues[0]?.message ?? "Choose a supported task.");

    switch (parsed.data.task) {
      case "attendance_summary": {
        const report = await getAttendanceReport(context, parsed.data);
        const repeated = report.repeatedAbsences.length;
        return {
          provider: this.id,
          summary: `Attendance period ${report.range.from} to ${report.range.to}: ${report.totalRecords} records; ${report.totals.ABSENT} absences and ${report.totals.LATE} late arrivals.`,
          findings: [
            {
              title: "Attendance totals",
              detail: `${report.totals.PRESENT} present, ${report.totals.ABSENT} absent, ${report.totals.LATE} late, ${report.totals.EXCUSED} excused.`,
              source: "AttendanceRecord"
            },
            {
              title: "Repeated absences",
              detail: `${repeated} students have at least three absences in the selected period.`,
              source: "AttendanceRecord",
              suggestedNextStep: repeated ? "Review the listed cases with authorized staff before contacting families." : undefined
            }
          ],
          writesPerformed: false
        };
      }
      case "performance_review": {
        assertInstitutionPermission(context, "grades:read");
        const report = await getGradeReport(context);
        return {
          provider: this.id,
          summary: `${report.publishedGradeCount} approved grades across published assessments; ${report.studentsNeedingReview.length} students meet the staff-review indicator.`,
          findings: [
            ...report.classes.map((group) => ({
              title: `${group.className} — ${group.subject}`,
              detail: `${group.gradeCount} approved grades; average ${group.averagePercent}%.`,
              source: "Published GradeRecord"
            })),
            ...report.studentsNeedingReview.slice(0, 20).map((student) => ({
              title: `Review ${student.name}`,
              detail: `${student.publishedAssessments} published assessments; average ${student.averagePercent}%.`,
              source: "Published GradeRecord",
              suggestedNextStep: "Have an authorized educator review the student's recent work and context."
            }))
          ],
          writesPerformed: false
        };
      }
      case "outstanding_tasks": {
        assertInstitutionPermission(context, "reports:read");
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        const accessibleClassIds = await getAccessibleClassIds(context);
        const classes = await prisma.classGroup.findMany({
          where: {
            institutionId: context.institutionId,
            ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true }
        });
        const attendanceTasks = await Promise.all(classes.map(async (classGroup) => {
          const [active, recorded] = await Promise.all([
            prisma.student.count({
              where: { institutionId: context.institutionId, classGroupId: classGroup.id, status: "ACTIVE" }
            }),
            prisma.attendanceRecord.count({
              where: {
                institutionId: context.institutionId,
                date: today,
                student: { classGroupId: classGroup.id, status: "ACTIVE" }
              }
            })
          ]);
          return { classGroup, active, recorded };
        }));
        const missing = attendanceTasks.filter((item) => item.active > item.recorded);
        const draftAssessments = await prisma.assessment.count({
          where: buildDraftAssessmentScope(context.institutionId, accessibleClassIds)
        });
        const findings: OperationsFinding[] = missing.map(({ classGroup, active, recorded }) => ({
          title: `Attendance incomplete: ${classGroup.name}`,
          detail: `${active - recorded} of ${active} active students do not yet have an attendance record for ${today.toISOString().slice(0, 10)} UTC.`,
          source: "Student and AttendanceRecord",
          suggestedNextStep: "Open attendance for this class and review the roster."
        }));
        if (draftAssessments > 0) findings.push({
          title: "Assessment drafts",
          detail: `${draftAssessments} assessment drafts are not yet published.`,
          source: "Assessment",
          suggestedNextStep: "Complete grade entry and have an authorized approver review before publishing."
        });
        return {
          provider: this.id,
          summary: findings.length
            ? `${findings.length} operational item(s) need review.`
            : "No incomplete attendance or unpublished assessment drafts were found.",
          findings,
          writesPerformed: false
        };
      }
      case "timetable_check": {
        assertInstitutionPermission(context, "timetable:read");
        const plan = await prisma.timetablePlan.findFirst({
          where: { id: parsed.data.planId, institutionId: context.institutionId },
          include: { slots: { include: { classGroup: { select: { name: true } } } } }
        });
        if (!plan) throw new OperationsAgentError("Timetable plan not found.");
        const accessibleClassIds = await getAccessibleClassIds(context);
        const visibleSlots = context.role === "TEACHER"
          ? plan.slots.filter((slot) =>
              slot.teacherUserId === context.userId ||
              accessibleClassIds?.includes(slot.classGroupId)
            )
          : plan.slots;
        const unavailableRows = await prisma.teacherAvailability.findMany({
          where: {
            institutionId: context.institutionId,
            teacherUserId: { in: [...new Set(visibleSlots.map((slot) => slot.teacherUserId))] },
            isAvailable: false
          },
          select: { teacherUserId: true, dayOfWeek: true, periodIndex: true }
        });
        const unavailable = new Set(unavailableRows.map((item) =>
          `${item.teacherUserId}:${item.dayOfWeek}:${item.periodIndex}`
        ));
        const buckets = new Map<string, typeof visibleSlots>();
        const conflicts: OperationsFinding[] = [];
        for (const slot of visibleSlots) {
          if (unavailable.has(`${slot.teacherUserId}:${slot.dayOfWeek}:${slot.periodIndex}`)) {
            conflicts.push({
              title: "Teacher availability conflict",
              detail: `${slot.classGroup.name} / ${slot.subject} is placed during this teacher's unavailable period (day ${slot.dayOfWeek}, period ${slot.periodIndex}).`,
              source: "TeacherAvailability and TimetableSlot",
              suggestedNextStep: "Move the lesson to an available period."
            });
          }
          for (const key of [
            `class:${slot.classGroupId}:${slot.dayOfWeek}:${slot.periodIndex}`,
            `teacher:${slot.teacherUserId}:${slot.dayOfWeek}:${slot.periodIndex}`,
            ...(slot.roomName ? [`room:${slot.roomName.trim().toLowerCase()}:${slot.dayOfWeek}:${slot.periodIndex}`] : [])
          ]) buckets.set(key, [...(buckets.get(key) ?? []), slot]);
        }
        for (const [key, slots] of buckets) {
          if (slots.length < 2) continue;
          conflicts.push({
            title: "Timetable conflict",
            detail: `${key.split(":")[0]} collision at day ${slots[0].dayOfWeek}, period ${slots[0].periodIndex}: ${slots.map((slot) => `${slot.classGroup.name} / ${slot.subject}`).join(", ")}.`,
            source: "TimetableSlot",
            suggestedNextStep: "Move one draft lesson to a free period and regenerate or review the schedule."
          });
        }
        return {
          provider: this.id,
          summary: conflicts.length
            ? `${conflicts.length} saved conflict(s) found in ${plan.name}.`
            : `${plan.name} has no class, teacher, or room collisions in its saved lessons.`,
          findings: conflicts,
          writesPerformed: false
        };
      }
    }
  }
}

const localProvider = new LocalOperationsProvider();

export function getOperationsProvider(): OperationsProvider {
  const configured = process.env.MIRFAD_OPERATIONS_PROVIDER ?? "local";
  if (configured === "local") return localProvider;
  throw new OperationsAgentError("The configured operations AI provider is not installed. Use the local provider or configure an implemented adapter.");
}

export async function runOperationsTask(
  context: InstitutionContext,
  input: unknown
): Promise<OperationsResponse> {
  return getOperationsProvider().run(context, input);
}

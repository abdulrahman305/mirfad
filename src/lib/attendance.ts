import { z } from "zod";
import {
  assertInstitutionPermission,
  type InstitutionContext
} from "./authorization";
import { prisma } from "./prisma";
import { assertClassAccess } from "./class-scope";

const isoDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}, "Use a valid date in YYYY-MM-DD format.");

export const classAttendanceInputSchema = z.object({
  classGroupId: z.string().min(1),
  date: isoDate,
  entries: z.array(z.object({
    studentId: z.string().min(1),
    status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"])
  })).min(1).max(500).refine(
    (entries) => new Set(entries.map((entry) => entry.studentId)).size === entries.length,
    "Each student can appear only once."
  )
});

export type ClassAttendanceInput = z.infer<typeof classAttendanceInputSchema>;

export class AttendanceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttendanceValidationError";
  }
}

export async function recordClassAttendance(
  context: InstitutionContext,
  input: unknown
) {
  assertInstitutionPermission(context, "attendance:record");
  const parsed = classAttendanceInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new AttendanceValidationError(parsed.error.issues[0]?.message ?? "Invalid attendance input.");
  }

  const { classGroupId, date: dateKey, entries } = parsed.data;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const studentIds = entries.map((entry) => entry.studentId);
  await assertClassAccess(context, classGroupId);

  return prisma.$transaction(async (tx) => {
    const classGroup = await tx.classGroup.findFirst({
      where: { id: classGroupId, institutionId: context.institutionId },
      select: { id: true }
    });
    if (!classGroup) {
      throw new AttendanceValidationError("This class is not available in your institution.");
    }

    const roster = await tx.student.findMany({
      where: { institutionId: context.institutionId, classGroupId, status: "ACTIVE" },
      select: { id: true }
    });
    const rosterIds = new Set(roster.map((student) => student.id));
    if (
      entries.length !== rosterIds.size ||
      entries.some((entry) => !rosterIds.has(entry.studentId))
    ) {
      throw new AttendanceValidationError(
        "The class roster changed or the submission does not include every active student. Refresh it and try again."
      );
    }

    const previousRecords = await tx.attendanceRecord.findMany({
      where: {
        institutionId: context.institutionId,
        studentId: { in: studentIds },
        date
      },
      select: { studentId: true, status: true }
    });
    const previousByStudent = new Map(
      previousRecords.map((record) => [record.studentId, record.status])
    );
    const hasCorrections = entries.some((entry) => {
      const previousStatus = previousByStudent.get(entry.studentId);
      return previousStatus !== undefined && previousStatus !== entry.status;
    });
    if (hasCorrections) assertInstitutionPermission(context, "attendance:correct");

    let created = 0;
    let updated = 0;
    const changes: Array<{
      studentId: string;
      previousStatus: string | null;
      status: string;
    }> = [];

    for (const entry of entries) {
      const previousStatus = previousByStudent.get(entry.studentId);
      if (previousStatus === entry.status) continue;

      await tx.attendanceRecord.upsert({
        where: {
          institutionId_studentId_date: {
            institutionId: context.institutionId,
            studentId: entry.studentId,
            date
          }
        },
        create: {
          institutionId: context.institutionId,
          studentId: entry.studentId,
          date,
          status: entry.status,
          recordedById: context.userId
        },
        update: { status: entry.status, recordedById: context.userId }
      });

      if (previousStatus === undefined) created += 1;
      else updated += 1;
      changes.push({
        studentId: entry.studentId,
        previousStatus: previousStatus ?? null,
        status: entry.status
      });
    }

    if (changes.length > 0) {
      await tx.auditEvent.create({
        data: {
          institutionId: context.institutionId,
          actorUserId: context.userId,
          action: "attendance.class_bulk_recorded",
          entityType: "ClassGroup",
          entityId: classGroupId,
          metadata: { date: dateKey, created, updated, changes }
        }
      });
    }

    return {
      date: dateKey,
      classGroupId,
      created,
      updated,
      unchanged: entries.length - created - updated
    };
  }, { isolationLevel: "Serializable" });
}

export async function getClassAttendance(
  context: InstitutionContext,
  classGroupId: string,
  dateKey: string
) {
  assertInstitutionPermission(context, "attendance:read");
  const parsedDate = isoDate.safeParse(dateKey);
  if (!parsedDate.success || !classGroupId) {
    throw new AttendanceValidationError("Choose a class and a valid date.");
  }

  await assertClassAccess(context, classGroupId);
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const classGroup = await prisma.classGroup.findFirst({
    where: { id: classGroupId, institutionId: context.institutionId },
    select: { id: true }
  });
  if (!classGroup) {
    throw new AttendanceValidationError("This class is not available in your institution.");
  }

  const students = await prisma.student.findMany({
    where: {
      institutionId: context.institutionId,
      classGroupId,
      status: "ACTIVE"
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: { id: true, studentNumber: true, firstName: true, lastName: true }
  });

  const records = await prisma.attendanceRecord.findMany({
    where: {
      institutionId: context.institutionId,
      date,
      studentId: { in: students.map((student) => student.id) }
    },
    select: { studentId: true, status: true }
  });
  const statusByStudent = new Map(records.map((record) => [record.studentId, record.status]));

  return students.map((student) => ({
    ...student,
    status: statusByStudent.get(student.id) ?? null
  }));
}

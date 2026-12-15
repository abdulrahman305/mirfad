import { z } from "zod";
import { assertInstitutionPermission, type InstitutionContext } from "./authorization";
import { prisma } from "./prisma";
import { assertClassAccess, getAccessibleClassIds } from "./class-scope";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, "Use a valid YYYY-MM-DD date.");

const attendanceReportInput = z.object({
  from: dateSchema,
  to: dateSchema,
  classGroupId: z.string().min(1).optional()
});

export class ReportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportValidationError";
  }
}

export async function getAttendanceReport(context: InstitutionContext, input: unknown) {
  assertInstitutionPermission(context, "reports:read");
  const parsed = attendanceReportInput.safeParse(input);
  if (!parsed.success) throw new ReportValidationError(parsed.error.issues[0]?.message ?? "Invalid report dates.");
  const from = new Date(`${parsed.data.from}T00:00:00.000Z`);
  const to = new Date(`${parsed.data.to}T00:00:00.000Z`);
  if (from > to || to.getTime() - from.getTime() >= 90 * 24 * 60 * 60 * 1000) {
    throw new ReportValidationError("Choose a range of at most 90 days.");
  }
  const accessibleClassIds = await getAccessibleClassIds(context);
  if (parsed.data.classGroupId) {
    await assertClassAccess(context, parsed.data.classGroupId);
    const classGroup = await prisma.classGroup.findFirst({
      where: { id: parsed.data.classGroupId, institutionId: context.institutionId },
      select: { id: true }
    });
    if (!classGroup) throw new ReportValidationError("The selected class is not in this institution.");
  }

  const records = await prisma.attendanceRecord.findMany({
    where: {
      institutionId: context.institutionId,
      date: { gte: from, lte: to },
      ...(parsed.data.classGroupId
        ? { student: { classGroupId: parsed.data.classGroupId } }
        : accessibleClassIds === null ? {} : { student: { classGroupId: { in: accessibleClassIds } } })
    },
    orderBy: [{ date: "asc" }, { student: { lastName: "asc" } }],
    take: 50_001,
    select: {
      date: true,
      status: true,
      student: {
        select: {
          id: true,
          studentNumber: true,
          firstName: true,
          lastName: true,
          classGroup: { select: { name: true } }
        }
      }
    }
  });
  if (records.length > 50_000) throw new ReportValidationError("The report is too large; narrow the date range or select a class.");

  const absences = new Map<string, { studentId: string; studentNumber: string; name: string; className: string; count: number }>();
  for (const record of records) {
    if (record.status !== "ABSENT") continue;
    const current = absences.get(record.student.id) ?? {
      studentId: record.student.id,
      studentNumber: record.student.studentNumber,
      name: `${record.student.firstName} ${record.student.lastName}`,
      className: record.student.classGroup?.name ?? "",
      count: 0
    };
    current.count += 1;
    absences.set(record.student.id, current);
  }
  const totals = records.reduce((result, record) => {
    result[record.status] += 1;
    return result;
  }, { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 });

  return {
    range: { from: parsed.data.from, to: parsed.data.to },
    classGroupId: parsed.data.classGroupId ?? null,
    totalRecords: records.length,
    totals,
    repeatedAbsences: [...absences.values()].filter((student) => student.count >= 3)
      .sort((a, b) => b.count - a.count),
    records: records.map((record) => ({
      date: record.date.toISOString().slice(0, 10),
      status: record.status,
      student: record.student
    }))
  };
}

export async function getGradeReport(context: InstitutionContext) {
  assertInstitutionPermission(context, "reports:read");
  const accessibleClassIds = await getAccessibleClassIds(context);
  const records = await prisma.gradeRecord.findMany({
    where: {
      approvedAt: { not: null },
      assessment: {
        institutionId: context.institutionId,
        status: "PUBLISHED",
        ...(accessibleClassIds === null ? {} : { classGroupId: { in: accessibleClassIds } })
      }
    },
    orderBy: [{ assessment: { subject: "asc" } }],
    take: 50_001,
    select: {
      score: true,
      approvedAt: true,
      student: {
        select: { id: true, studentNumber: true, firstName: true, lastName: true }
      },
      assessment: {
        select: {
          id: true,
          title: true,
          subject: true,
          maxScore: true,
          classGroup: { select: { id: true, name: true } }
        }
      }
    }
  });
  if (records.length > 50_000) throw new ReportValidationError("The grades report is too large.");

  const groupKey = (classGroupId: string, subject: string) => `${classGroupId}\u0000${subject}`;
  const groups = new Map<string, {
    classGroupId: string;
    className: string;
    subject: string;
    totalPercent: number;
    count: number;
  }>();
  const studentScores = new Map<string, {
    studentId: string;
    studentNumber: string;
    name: string;
    totalPercent: number;
    count: number;
  }>();

  for (const record of records) {
    const percent = Number(record.score) / Number(record.assessment.maxScore) * 100;
    const key = groupKey(record.assessment.classGroup.id, record.assessment.subject);
    const group = groups.get(key) ?? {
      classGroupId: record.assessment.classGroup.id,
      className: record.assessment.classGroup.name,
      subject: record.assessment.subject,
      totalPercent: 0,
      count: 0
    };
    group.totalPercent += percent;
    group.count += 1;
    groups.set(key, group);

    const student = studentScores.get(record.student.id) ?? {
      studentId: record.student.id,
      studentNumber: record.student.studentNumber,
      name: `${record.student.firstName} ${record.student.lastName}`,
      totalPercent: 0,
      count: 0
    };
    student.totalPercent += percent;
    student.count += 1;
    studentScores.set(record.student.id, student);
  }

  return {
    publishedGradeCount: records.length,
    classes: [...groups.values()].map((group) => ({
      classGroupId: group.classGroupId,
      className: group.className,
      subject: group.subject,
      gradeCount: group.count,
      averagePercent: Math.round(group.totalPercent / group.count * 100) / 100
    })),
    studentsNeedingReview: [...studentScores.values()]
      .filter((student) => student.count >= 2 && student.totalPercent / student.count < 60)
      .map((student) => ({
        studentId: student.studentId,
        studentNumber: student.studentNumber,
        name: student.name,
        publishedAssessments: student.count,
        averagePercent: Math.round(student.totalPercent / student.count * 100) / 100,
        note: "Review this student's results with the appropriate staff; this indicator is not a diagnosis."
      }))
      .sort((a, b) => a.averagePercent - b.averagePercent)
  };
}

export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows.map((row) => row.map((value) => {
    let cell = String(value ?? "");
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(cell)) cell = `'${cell}`;
    return `"${cell.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}

import { z } from "zod";
import {
  assertInstitutionPermission,
  type InstitutionContext
} from "./authorization";
import { prisma } from "./prisma";

const classInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  gradeLevel: z.string().trim().max(50).optional(),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, "Use an academic year such as 2026-2027.")
});

const studentRowSchema = z.object({
  studentNumber: z.string().trim().min(1).max(64)
    .transform((value) => value.toLocaleUpperCase("en-US")),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100)
});

export const studentImportInputSchema = z.object({
  classGroupId: z.string().min(1).optional(),
  students: z.array(studentRowSchema).min(1).max(1000)
});

export const studentSearchInputSchema = z.object({
  query: z.string().trim().max(100).optional(),
  classGroupId: z.string().min(1).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  cursor: z.string().min(1).optional()
});

export type StudentImportInput = z.input<typeof studentImportInputSchema>;
export type StudentImportIssue = { row: number; field: string; message: string };

export class StudentWorkflowValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StudentWorkflowValidationError";
  }
}

export async function createClassGroup(
  context: InstitutionContext,
  input: unknown
) {
  assertInstitutionPermission(context, "students:manage");
  const parsed = classInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new StudentWorkflowValidationError(parsed.error.issues[0]?.message ?? "Invalid class details.");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const classGroup = await tx.classGroup.create({
        data: { ...parsed.data, institutionId: context.institutionId }
      });
      await tx.auditEvent.create({
        data: {
          institutionId: context.institutionId,
          actorUserId: context.userId,
          action: "class.created",
          entityType: "ClassGroup",
          entityId: classGroup.id
        }
      });
      return classGroup;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new StudentWorkflowValidationError(
        "A class with this name already exists for the selected academic year."
      );
    }
    throw error;
  }
}

export async function previewStudentImport(
  context: InstitutionContext,
  input: unknown
): Promise<
  | { canImport: true; rows: z.infer<typeof studentRowSchema>[]; issues: [] }
  | { canImport: false; rows: []; issues: StudentImportIssue[] }
> {
  assertInstitutionPermission(context, "students:manage");
  const parsed = studentImportInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      canImport: false,
      rows: [],
      issues: parsed.error.issues.map((issue) => ({
        row: typeof issue.path[1] === "number" ? issue.path[1] + 2 : 1,
        field: typeof issue.path.at(-1) === "string" ? String(issue.path.at(-1)) : "students",
        message: issue.message
      }))
    };
  }

  const { classGroupId, students } = parsed.data;
  const issues: StudentImportIssue[] = [];

  if (classGroupId) {
    const classGroup = await prisma.classGroup.findFirst({
      where: { id: classGroupId, institutionId: context.institutionId },
      select: { id: true }
    });
    if (!classGroup) {
      issues.push({
        row: 1,
        field: "classGroupId",
        message: "The selected class does not belong to this institution."
      });
    }
  }

  const rowByNumber = new Map<string, number>();
  for (const [index, student] of students.entries()) {
    const row = index + 2;
    const firstRow = rowByNumber.get(student.studentNumber);
    if (firstRow !== undefined) {
      issues.push({
        row,
        field: "studentNumber",
        message: `This student number is duplicated on rows ${firstRow} and ${row}.`
      });
    } else {
      rowByNumber.set(student.studentNumber, row);
    }
  }

  const existingStudents = await prisma.student.findMany({
    where: {
      institutionId: context.institutionId,
      studentNumber: { in: [...rowByNumber.keys()] }
    },
    select: { studentNumber: true }
  });
  const existingNumbers = new Set(existingStudents.map((student) => student.studentNumber));

  for (const [index, student] of students.entries()) {
    if (existingNumbers.has(student.studentNumber)) {
      issues.push({
        row: index + 2,
        field: "studentNumber",
        message: "This student number already exists in this institution."
      });
    }
  }

  if (issues.length > 0) return { canImport: false, rows: [], issues };
  return { canImport: true, rows: students, issues: [] };
}

export async function importStudents(
  context: InstitutionContext,
  input: unknown
) {
  const preview = await previewStudentImport(context, input);
  if (!preview.canImport) {
    throw new StudentWorkflowValidationError(
      preview.issues.map((issue) => `Row ${issue.row}, ${issue.field}: ${issue.message}`).join(" ")
    );
  }

  const parsed = studentImportInputSchema.parse(input);
  try {
    return await prisma.$transaction(async (tx) => {
      if (parsed.classGroupId) {
        const classGroup = await tx.classGroup.findFirst({
          where: {
            id: parsed.classGroupId,
            institutionId: context.institutionId
          },
          select: { id: true }
        });
        if (!classGroup) {
          throw new StudentWorkflowValidationError(
            "The selected class does not belong to this institution."
          );
        }
      }

      const result = await tx.student.createMany({
        data: preview.rows.map((student) => ({
          ...student,
          institutionId: context.institutionId,
          classGroupId: parsed.classGroupId
        }))
      });
      await tx.auditEvent.create({
        data: {
          institutionId: context.institutionId,
          actorUserId: context.userId,
          action: "students.bulk_imported",
          entityType: "Student",
          metadata: { count: result.count, classGroupId: parsed.classGroupId ?? null }
        }
      });
      return { imported: result.count };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new StudentWorkflowValidationError(
        "A student number was added while the import was being prepared. Preview the file again."
      );
    }
    throw error;
  }
}

export async function searchStudents(
  context: InstitutionContext,
  input: unknown
) {
  assertInstitutionPermission(context, "students:read");
  const parsed = studentSearchInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new StudentWorkflowValidationError(parsed.error.issues[0]?.message ?? "Invalid search.");
  }

  const { query, classGroupId, status, limit, cursor } = parsed.data;
  const students = await prisma.student.findMany({
    where: {
      institutionId: context.institutionId,
      ...(classGroupId ? { classGroupId } : {}),
      ...(status ? { status } : {}),
      ...(query
        ? {
            OR: [
              { studentNumber: { contains: query, mode: "insensitive" } },
              { firstName: { contains: query, mode: "insensitive" } },
              { lastName: { contains: query, mode: "insensitive" } }
            ]
          }
        : {})
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      studentNumber: true,
      firstName: true,
      lastName: true,
      status: true,
      classGroup: { select: { id: true, name: true, academicYear: true } }
    }
  });

  const hasMore = students.length > limit;
  const page = hasMore ? students.slice(0, limit) : students;
  return {
    students: page,
    nextCursor: hasMore ? page.at(-1)?.id ?? null : null
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "P2002";
}

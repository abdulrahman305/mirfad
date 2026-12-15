import { z } from "zod";
import {
  assertInstitutionPermission,
  type InstitutionContext
} from "./authorization";
import { prisma } from "./prisma";
import { assertClassAccess, getAccessibleClassIds } from "./class-scope";

const assessmentInputSchema = z.object({
  classGroupId: z.string().min(1),
  title: z.string().trim().min(1).max(120),
  subject: z.string().trim().min(1).max(80),
  maxScore: z.number().finite().positive().max(999999.99)
});
const gradeEntriesSchema = z.object({
  entries: z.array(z.object({
    studentId: z.string().min(1),
    score: z.number().finite().min(0).max(999999.99)
  })).min(1).max(500).refine(
    (entries) => new Set(entries.map((entry) => entry.studentId)).size === entries.length,
    "Each student may appear once."
  ),
  confirmCorrections: z.literal(true).optional()
});

export class GradeWorkflowValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GradeWorkflowValidationError";
  }
}

export async function createAssessment(context: InstitutionContext, input: unknown) {
  assertInstitutionPermission(context, "grades:enter");
  const parsed = assessmentInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new GradeWorkflowValidationError(parsed.error.issues[0]?.message ?? "Invalid assessment.");
  }
  await assertClassAccess(context, parsed.data.classGroupId);
  const classGroup = await prisma.classGroup.findFirst({
    where: { id: parsed.data.classGroupId, institutionId: context.institutionId },
    select: { id: true }
  });
  if (!classGroup) {
    throw new GradeWorkflowValidationError("The selected class is not in this institution.");
  }

  return prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.create({
      data: {
        ...parsed.data,
        institutionId: context.institutionId,
        createdById: context.userId
      }
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "assessment.created",
        entityType: "Assessment",
        entityId: assessment.id
      }
    });
    return {
      ...assessment,
      maxScore: Number(assessment.maxScore)
    };
  });
}

export async function listAssessments(context: InstitutionContext) {
  assertInstitutionPermission(context, "grades:read");
  const accessibleClassIds = await getAccessibleClassIds(context);
  const assessments = await prisma.assessment.findMany({
    where: {
      institutionId: context.institutionId,
      ...(accessibleClassIds === null ? {} : { classGroupId: { in: accessibleClassIds } })
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      subject: true,
      maxScore: true,
      status: true,
      createdAt: true,
      classGroup: { select: { id: true, name: true, academicYear: true } },
      _count: { select: { grades: true } }
    }
  });
  return assessments.map((assessment) => ({
    ...assessment,
    maxScore: Number(assessment.maxScore)
  }));
}

export async function getAssessmentGrades(
  context: InstitutionContext,
  assessmentId: string
) {
  assertInstitutionPermission(context, "grades:read");
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, institutionId: context.institutionId },
    select: {
      id: true,
      title: true,
      subject: true,
      maxScore: true,
      status: true,
      classGroupId: true
    }
  });
  if (!assessment) throw new GradeWorkflowValidationError("Assessment not found.");
  await assertClassAccess(context, assessment.classGroupId);

  const students = await prisma.student.findMany({
    where: {
      institutionId: context.institutionId,
      classGroupId: assessment.classGroupId,
      status: "ACTIVE"
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: {
      id: true,
      studentNumber: true,
      firstName: true,
      lastName: true,
      gradeRecords: {
        where: { assessmentId },
        select: { id: true, score: true, approvedAt: true }
      }
    }
  });

  return {
    assessment: { ...assessment, maxScore: Number(assessment.maxScore) },
    students: students.map(({ gradeRecords, ...student }) => ({
      ...student,
      grade: gradeRecords[0]
        ? {
            id: gradeRecords[0].id,
            score: Number(gradeRecords[0].score),
            approved: gradeRecords[0].approvedAt !== null
          }
        : null
    }))
  };
}

export async function enterAssessmentGrades(
  context: InstitutionContext,
  assessmentId: string,
  input: unknown
) {
  assertInstitutionPermission(context, "grades:enter");
  const parsed = gradeEntriesSchema.safeParse(input);
  if (!parsed.success) {
    throw new GradeWorkflowValidationError(parsed.error.issues[0]?.message ?? "Invalid grade entries.");
  }

  return prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.findFirst({
      where: { id: assessmentId, institutionId: context.institutionId },
      select: { id: true, classGroupId: true, maxScore: true, status: true }
    });
    if (!assessment) throw new GradeWorkflowValidationError("Assessment not found.");
    if (context.role === "TEACHER") {
      const assignment = await tx.classTeacherAssignment.findFirst({
        where: {
          institutionId: context.institutionId,
          classGroupId: assessment.classGroupId,
          teacherUserId: context.userId
        },
        select: { id: true }
      });
      if (!assignment) throw new Error("Forbidden: this class is not assigned to the current teacher.");
    }

    const maxScore = Number(assessment.maxScore);
    if (parsed.data.entries.some((entry) => entry.score > maxScore)) {
      throw new GradeWorkflowValidationError("A score exceeds the assessment maximum.");
    }

    const ids = parsed.data.entries.map((entry) => entry.studentId);
    const students = await tx.student.findMany({
      where: {
        id: { in: ids },
        institutionId: context.institutionId,
        classGroupId: assessment.classGroupId,
        status: "ACTIVE"
      },
      select: { id: true }
    });
    if (students.length !== ids.length) {
      throw new GradeWorkflowValidationError("One or more students do not belong to this assessment class.");
    }

    const existing = await tx.gradeRecord.findMany({
      where: { assessmentId, studentId: { in: ids } },
      select: { id: true, studentId: true, score: true, approvedAt: true }
    });
    const byStudent = new Map(existing.map((grade) => [grade.studentId, grade]));
    const changesExisting = parsed.data.entries.some((entry) => {
      const old = byStudent.get(entry.studentId);
      return old && Number(old.score) !== entry.score;
    });
    const addsToPublished = assessment.status === "PUBLISHED" && parsed.data.entries.some((entry) => !byStudent.has(entry.studentId));
    if (changesExisting || addsToPublished) {
      if (!parsed.data.confirmCorrections) {
        throw new GradeWorkflowValidationError("Confirm grade corrections before saving.");
      }
      assertInstitutionPermission(context, "grades:approve");
    }

    let created = 0;
    let updated = 0;
    const changes: Array<{ studentId: string; from: number | null; to: number }> = [];
    for (const entry of parsed.data.entries) {
      const old = byStudent.get(entry.studentId);
      if (old && Number(old.score) === entry.score) continue;
      await tx.gradeRecord.upsert({
        where: { assessmentId_studentId: { assessmentId, studentId: entry.studentId } },
        create: {
          assessmentId,
          studentId: entry.studentId,
          score: entry.score,
          enteredById: context.userId
        },
        update: {
          score: entry.score,
          enteredById: context.userId,
          approvedAt: null,
          approvedById: null
        }
      });
      if (old) updated += 1;
      else created += 1;
      changes.push({
        studentId: entry.studentId,
        from: old ? Number(old.score) : null,
        to: entry.score
      });
    }

    if (changes.length > 0) {
      if (assessment.status === "PUBLISHED") {
        await tx.assessment.update({
          where: { id: assessmentId },
          data: { status: "DRAFT", publishedAt: null }
        });
      }
      await tx.auditEvent.create({
        data: {
          institutionId: context.institutionId,
          actorUserId: context.userId,
          action: assessment.status === "PUBLISHED" ? "grades.correction_started" : "grades.bulk_entered",
          entityType: "Assessment",
          entityId: assessmentId,
          metadata: { created, updated, changes }
        }
      });
    }
    return { created, updated, unchanged: parsed.data.entries.length - created - updated };
  }, { isolationLevel: "Serializable" });
}

export async function approveAssessmentGrades(
  context: InstitutionContext,
  assessmentId: string,
  confirm: unknown
) {
  assertInstitutionPermission(context, "grades:approve");
  if (confirm !== true) {
    throw new GradeWorkflowValidationError("Explicit confirmation is required to approve grades.");
  }

  return prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.findFirst({
      where: { id: assessmentId, institutionId: context.institutionId },
      select: { id: true, classGroupId: true }
    });
    if (!assessment) throw new GradeWorkflowValidationError("Assessment not found.");

    const [activeStudentCount, recordedStudentCount] = await Promise.all([
      tx.student.count({
        where: {
          institutionId: context.institutionId,
          classGroupId: assessment.classGroupId,
          status: "ACTIVE"
        }
      }),
      tx.gradeRecord.count({
        where: {
          assessmentId,
          student: {
            institutionId: context.institutionId,
            classGroupId: assessment.classGroupId,
            status: "ACTIVE"
          }
        }
      })
    ]);
    if (activeStudentCount === 0 || recordedStudentCount !== activeStudentCount) {
      throw new GradeWorkflowValidationError("Enter a grade for every active student before approving and publishing.");
    }

    const grades = await tx.gradeRecord.findMany({
      where: {
        assessmentId,
        approvedAt: null,
        student: { institutionId: context.institutionId, classGroupId: assessment.classGroupId, status: "ACTIVE" }
      },
      select: { id: true }
    });
    if (grades.length === 0) {
      throw new GradeWorkflowValidationError("There are no unapproved grades to approve.");
    }
    const now = new Date();
    const result = await tx.gradeRecord.updateMany({
      where: { id: { in: grades.map((grade) => grade.id) }, approvedAt: null },
      data: { approvedAt: now, approvedById: context.userId }
    });
    await tx.assessment.update({
      where: { id: assessmentId },
      data: { status: "PUBLISHED", publishedAt: now }
    });
    await tx.auditEvent.create({
      data: {
        institutionId: context.institutionId,
        actorUserId: context.userId,
        action: "grades.approved",
        entityType: "Assessment",
        entityId: assessmentId,
        metadata: { count: result.count }
      }
    });
    return { approved: result.count, publishedAt: now.toISOString() };
  }, { isolationLevel: "Serializable" });
}

import {
  type InstitutionContext
} from "./authorization";
import { prisma } from "./prisma";

/**
 * A null scope means a non-teacher institution role can see all classes.
 * Teachers receive only explicitly assigned classes; an empty list denies all.
 */
export async function getAccessibleClassIds(
  context: InstitutionContext
): Promise<string[] | null> {
  if (context.role !== "TEACHER") return null;
  const assignments = await prisma.classTeacherAssignment.findMany({
    where: { institutionId: context.institutionId, teacherUserId: context.userId },
    select: { classGroupId: true }
  });
  return [...new Set(assignments.map((assignment) => assignment.classGroupId))];
}

export async function assertClassAccess(
  context: InstitutionContext,
  classGroupId: string
): Promise<void> {
  if (context.role !== "TEACHER") return;
  const assignment = await prisma.classTeacherAssignment.findFirst({
    where: {
      institutionId: context.institutionId,
      classGroupId,
      teacherUserId: context.userId
    },
    select: { id: true }
  });
  if (!assignment) {
    throw new Error("Forbidden: this class is not assigned to the current teacher.");
  }
}

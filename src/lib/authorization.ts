/**
 * Server-side authorization primitives.
 *
 * Build this context from the authenticated server session and the user's
 * institution membership. Never construct it from request body, query, or
 * browser state. Each protected operation must call
 * `assertInstitutionPermission` before accessing tenant data.
 */

export const membershipRoles = [
  "OWNER",
  "ADMIN",
  "SCHOOL_LEADER",
  "TEACHER",
  "STAFF",
  "PARENT",
  "STUDENT"
] as const;

export type MembershipRole = (typeof membershipRoles)[number];

export const institutionPermissions = [
  "institution:manage",
  "students:read",
  "students:manage",
  "attendance:read",
  "attendance:record",
  "attendance:correct",
  "timetable:read",
  "timetable:manage",
  "grades:read",
  "grades:enter",
  "grades:approve",
  "communications:draft",
  "communications:send",
  "reports:read",
  "reports:export",
  "audit:read"
] as const;

export type InstitutionPermission = (typeof institutionPermissions)[number];

export type InstitutionContext = {
  userId: string;
  institutionId: string;
  role: MembershipRole;
};

const allPermissions: ReadonlySet<InstitutionPermission> = new Set(institutionPermissions);

const rolePermissions: Record<MembershipRole, ReadonlySet<InstitutionPermission>> = {
  OWNER: allPermissions,
  ADMIN: allPermissions,
  SCHOOL_LEADER: new Set([
    "students:read",
    "students:manage",
    "attendance:read",
    "attendance:record",
    "attendance:correct",
    "timetable:read",
    "timetable:manage",
    "grades:read",
    "grades:enter",
    "grades:approve",
    "communications:draft",
    "communications:send",
    "reports:read",
    "reports:export",
    "audit:read"
  ]),
  TEACHER: new Set([
    "students:read",
    "attendance:read",
    "attendance:record",
    "timetable:read",
    "grades:read",
    "grades:enter",
    "communications:draft",
    "reports:read"
  ]),
  STAFF: new Set([
    "students:read",
    "attendance:read",
    "attendance:record",
    "timetable:read",
    "communications:draft",
    "reports:read"
  ]),
  PARENT: new Set(),
  STUDENT: new Set()
};

export function assertInstitutionContext(
  context: InstitutionContext | null | undefined
): asserts context is InstitutionContext {
  if (
    !context?.userId ||
    !context.institutionId ||
    !membershipRoles.includes(context.role)
  ) {
    throw new Error("Forbidden: an authenticated institution context is required.");
  }
}

export function hasInstitutionPermission(
  role: MembershipRole,
  permission: InstitutionPermission
): boolean {
  return rolePermissions[role].has(permission);
}

export function assertInstitutionPermission(
  context: InstitutionContext | null | undefined,
  permission: InstitutionPermission
): asserts context is InstitutionContext {
  assertInstitutionContext(context);

  if (!hasInstitutionPermission(context.role, permission)) {
    throw new Error("Forbidden: the user's institution role does not allow this action.");
  }
}

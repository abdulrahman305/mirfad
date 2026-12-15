/**
 * Authorization primitives.
 *
 * All protected server operations must resolve the authenticated user's
 * institution membership and required permission on the server. Never trust
 * tenant IDs or roles supplied by the browser.
 */

export type InstitutionContext = {
  userId: string;
  institutionId: string;
  role: "OWNER" | "ADMIN" | "SCHOOL_LEADER" | "TEACHER" | "STAFF" | "PARENT" | "STUDENT";
};

export function assertInstitutionContext(
  context: InstitutionContext | null | undefined
): asserts context is InstitutionContext {
  if (!context?.userId || !context.institutionId || !context.role) {
    throw new Error("Forbidden: an authenticated institution context is required.");
  }
}

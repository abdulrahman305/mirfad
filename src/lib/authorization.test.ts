import { describe, expect, it } from "vitest";
import {
  assertInstitutionContext,
  assertInstitutionPermission,
  hasInstitutionPermission,
  membershipRoles,
  type InstitutionContext
} from "./authorization";

describe("institution role permissions", () => {
  it("limits institution administration to owners and admins", () => {
    for (const role of membershipRoles) {
      expect(hasInstitutionPermission(role, "institution:manage")).toBe(
        role === "OWNER" || role === "ADMIN"
      );
    }
  });

  it("allows teachers to record attendance and enter but not approve grades", () => {
    expect(hasInstitutionPermission("TEACHER", "attendance:record")).toBe(true);
    expect(hasInstitutionPermission("TEACHER", "grades:enter")).toBe(true);
    expect(hasInstitutionPermission("TEACHER", "grades:approve")).toBe(false);
  });

  it("keeps grade reports separate from general operational report access", () => {
    expect(hasInstitutionPermission("STAFF", "reports:read")).toBe(true);
    expect(hasInstitutionPermission("STAFF", "grades:read")).toBe(false);
    expect(hasInstitutionPermission("TEACHER", "grades:read")).toBe(true);
  });

  it("denies parent and student operational access", () => {
    for (const role of ["PARENT", "STUDENT"] as const) {
      expect(hasInstitutionPermission(role, "students:read")).toBe(false);
      expect(hasInstitutionPermission(role, "reports:read")).toBe(false);
    }
  });

  it("rejects a missing institution context", () => {
    expect(() => assertInstitutionContext(null)).toThrow(/Forbidden/);
  });

  it("rejects permissions the context role does not hold", () => {
    const context: InstitutionContext = {
      userId: "user-1",
      institutionId: "school-1",
      role: "TEACHER"
    };
    expect(() => assertInstitutionPermission(context, "grades:approve")).toThrow(/Forbidden/);
  });

  it("accepts permissions assigned to the role", () => {
    const context: InstitutionContext = {
      userId: "user-1",
      institutionId: "school-1",
      role: "TEACHER"
    };
    expect(() => assertInstitutionPermission(context, "attendance:record")).not.toThrow();
  });
});

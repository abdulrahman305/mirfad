import { describe, expect, it } from "vitest";
import type { InstitutionContext } from "./authorization";
import { assertTeacherAvailabilityScope } from "./timetable";

describe("teacher availability privacy", () => {
  it("allows teachers to view their own availability", () => {
    const context: InstitutionContext = {
      userId: "teacher-1",
      institutionId: "school-1",
      role: "TEACHER"
    };
    expect(() => assertTeacherAvailabilityScope(context, "teacher-1")).not.toThrow();
  });

  it("prevents teachers from viewing another teacher's availability", () => {
    const context: InstitutionContext = {
      userId: "teacher-1",
      institutionId: "school-1",
      role: "TEACHER"
    };
    expect(() => assertTeacherAvailabilityScope(context, "teacher-2")).toThrow(/Forbidden/);
  });

  it("allows authorized institution staff to review teacher availability", () => {
    const context: InstitutionContext = {
      userId: "admin-1",
      institutionId: "school-1",
      role: "ADMIN"
    };
    expect(() => assertTeacherAvailabilityScope(context, "teacher-2")).not.toThrow();
  });
});

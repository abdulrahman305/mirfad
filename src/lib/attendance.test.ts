import { describe, expect, it } from "vitest";
import { classAttendanceInputSchema } from "./attendance";

const validInput = {
  classGroupId: "class-1",
  date: "2026-12-15",
  entries: [
    { studentId: "student-1", status: "PRESENT" },
    { studentId: "student-2", status: "ABSENT" }
  ]
};

describe("class attendance validation", () => {
  it("accepts a valid full-class attendance submission", () => {
    expect(classAttendanceInputSchema.safeParse(validInput).success).toBe(true);
  });

  it("rejects invalid calendar dates", () => {
    expect(classAttendanceInputSchema.safeParse({
      ...validInput,
      date: "2026-02-30"
    }).success).toBe(false);
  });

  it("rejects duplicate student entries", () => {
    expect(classAttendanceInputSchema.safeParse({
      ...validInput,
      entries: [validInput.entries[0], validInput.entries[0]]
    }).success).toBe(false);
  });

  it("rejects unsupported attendance statuses", () => {
    expect(classAttendanceInputSchema.safeParse({
      ...validInput,
      entries: [{ studentId: "student-1", status: "UNKNOWN" }]
    }).success).toBe(false);
  });

  it("caps bulk submissions at 500 students", () => {
    const entries = Array.from({ length: 501 }, (_, index) => ({
      studentId: `student-${index}`,
      status: "PRESENT"
    }));
    expect(classAttendanceInputSchema.safeParse({ ...validInput, entries }).success).toBe(false);
  });
});

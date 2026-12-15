import { describe, expect, it } from "vitest";
import { studentImportInputSchema, studentSearchInputSchema } from "./students";

describe("student workflow input validation", () => {
  it("normalizes student numbers and trims names", () => {
    const result = studentImportInputSchema.parse({
      students: [{ studentNumber: " s-001 ", firstName: " Lina ", lastName: " Hassan " }]
    });

    expect(result.students[0]).toEqual({
      studentNumber: "S-001",
      firstName: "Lina",
      lastName: "Hassan"
    });
  });

  it("rejects imports with no rows", () => {
    expect(studentImportInputSchema.safeParse({ students: [] }).success).toBe(false);
  });

  it("caps imports at 1,000 students", () => {
    const students = Array.from({ length: 1001 }, (_, index) => ({
      studentNumber: `S-${index}`,
      firstName: "First",
      lastName: "Last"
    }));
    expect(studentImportInputSchema.safeParse({ students }).success).toBe(false);
  });

  it("bounds and defaults paginated search requests", () => {
    expect(studentSearchInputSchema.parse({}).limit).toBe(50);
    expect(studentSearchInputSchema.safeParse({ limit: 101 }).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { parseStudentCsv } from "./student-csv";

describe("student CSV parsing", () => {
  it("parses quoted fields containing delimiters", () => {
    expect(parseStudentCsv(
      'studentNumber,firstName,lastName\nS-1,"Lina, Jr",Hassan'
    )).toEqual([{ studentNumber: "S-1", firstName: "Lina, Jr", lastName: "Hassan" }]);
  });

  it("accepts Arabic headers and tab-separated values", () => {
    expect(parseStudentCsv(
      "رقم الطالب\tالاسم الأول\tاسم العائلة\nS-2\tسارة\tعلي"
    )).toEqual([{ studentNumber: "S-2", firstName: "سارة", lastName: "علي" }]);
  });

  it("rejects missing required columns", () => {
    expect(() => parseStudentCsv("studentNumber,firstName\nS-1,Lina")).toThrow(/missing a required/);
  });

  it("rejects unclosed quoted fields", () => {
    expect(() => parseStudentCsv(
      'studentNumber,firstName,lastName\nS-1,"Lina,Hassan'
    )).toThrow(/unclosed quoted field/);
  });
});

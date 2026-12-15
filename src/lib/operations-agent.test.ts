import { describe, expect, it } from "vitest";
import { buildDraftAssessmentScope } from "./operations-agent";

describe("operations assistant assessment scope", () => {
  it("limits teachers to draft assessments for assigned classes", () => {
    expect(buildDraftAssessmentScope("school-1", ["class-1", "class-2"])).toEqual({
      institutionId: "school-1",
      status: "DRAFT",
      classGroupId: { in: ["class-1", "class-2"] }
    });
  });

  it("returns no teacher drafts when the teacher has no assigned classes", () => {
    expect(buildDraftAssessmentScope("school-1", [])).toEqual({
      institutionId: "school-1",
      status: "DRAFT",
      classGroupId: { in: [] }
    });
  });

  it("keeps institution administrators scoped to their institution", () => {
    expect(buildDraftAssessmentScope("school-1", null)).toEqual({
      institutionId: "school-1",
      status: "DRAFT"
    });
  });
});

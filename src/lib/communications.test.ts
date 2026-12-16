import { describe, expect, it } from "vitest";
import type { InstitutionContext } from "./authorization";
import { buildMessageDraftScope } from "./communications";

describe("communication draft visibility", () => {
  it("limits teachers to drafts they created", () => {
    const context: InstitutionContext = {
      userId: "teacher-1",
      institutionId: "school-1",
      role: "TEACHER"
    };
    expect(buildMessageDraftScope(context)).toEqual({
      institutionId: "school-1",
      createdById: "teacher-1"
    });
  });

  it("limits staff to drafts they created", () => {
    const context: InstitutionContext = {
      userId: "staff-1",
      institutionId: "school-1",
      role: "STAFF"
    };
    expect(buildMessageDraftScope(context)).toEqual({
      institutionId: "school-1",
      createdById: "staff-1"
    });
  });

  it("allows authorized senders to review drafts across the institution", () => {
    const context: InstitutionContext = {
      userId: "leader-1",
      institutionId: "school-1",
      role: "SCHOOL_LEADER"
    };
    expect(buildMessageDraftScope(context)).toEqual({
      institutionId: "school-1"
    });
  });
});

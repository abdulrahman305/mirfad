import { describe, expect, it } from "vitest";
import { generateTimetable } from "./timetable-engine";

describe("timetable generation", () => {
  it("schedules lessons without class, teacher, or room collisions", () => {
    const result = generateTimetable({
      daysPerWeek: 2,
      periodsPerDay: 2,
      requirements: [
        { classGroupId: "c1", teacherUserId: "t1", subject: "Math", periodsPerWeek: 2, roomName: "R1" },
        { classGroupId: "c2", teacherUserId: "t1", subject: "Science", periodsPerWeek: 1, roomName: "R2" },
        { classGroupId: "c1", teacherUserId: "t2", subject: "Arabic", periodsPerWeek: 1, roomName: "R2" }
      ]
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toHaveLength(4);
    expect(result.slots[0]).not.toHaveProperty("periodsPerWeek");
    const classPeriods = result.slots.map((slot) => `${slot.classGroupId}:${slot.dayOfWeek}:${slot.periodIndex}`);
    const teacherPeriods = result.slots.map((slot) => `${slot.teacherUserId}:${slot.dayOfWeek}:${slot.periodIndex}`);
    const roomPeriods = result.slots.map((slot) => `${slot.roomName}:${slot.dayOfWeek}:${slot.periodIndex}`);
    expect(new Set(classPeriods).size).toBe(classPeriods.length);
    expect(new Set(teacherPeriods).size).toBe(teacherPeriods.length);
    expect(new Set(roomPeriods).size).toBe(roomPeriods.length);
  });

  it("respects teacher availability and existing occupied periods", () => {
    const result = generateTimetable({
      daysPerWeek: 1,
      periodsPerDay: 3,
      requirements: [
        { classGroupId: "c1", teacherUserId: "t1", subject: "Math", periodsPerWeek: 2 }
      ],
      unavailable: [{ teacherUserId: "t1", dayOfWeek: 1, periodIndex: 1 }],
      existing: [{
        classGroupId: "c2",
        teacherUserId: "t2",
        dayOfWeek: 1,
        periodIndex: 2
      }]
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots.map((slot) => slot.periodIndex).sort()).toEqual([2, 3]);
  });

  it("explains class capacity and teacher availability failures", () => {
    const classFailure = generateTimetable({
      daysPerWeek: 1,
      periodsPerDay: 1,
      requirements: [
        { classGroupId: "c1", teacherUserId: "t1", subject: "Math", periodsPerWeek: 2 }
      ]
    });
    expect(classFailure.ok).toBe(false);
    if (!classFailure.ok) expect(classFailure.reasons[0]).toContain("Class c1");

    const teacherFailure = generateTimetable({
      daysPerWeek: 1,
      periodsPerDay: 2,
      requirements: [
        { classGroupId: "c1", teacherUserId: "t1", subject: "Math", periodsPerWeek: 2 }
      ],
      unavailable: [
        { teacherUserId: "t1", dayOfWeek: 1, periodIndex: 1 },
        { teacherUserId: "t1", dayOfWeek: 1, periodIndex: 2 }
      ]
    });
    expect(teacherFailure.ok).toBe(false);
    if (!teacherFailure.ok) expect(teacherFailure.reasons[0]).toContain("Teacher t1");
  });
});

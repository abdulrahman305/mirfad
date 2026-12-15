export type TimetableRequirementInput = {
  classGroupId: string;
  teacherUserId: string;
  subject: string;
  periodsPerWeek: number;
  roomName?: string | null;
};

export type TimetablePosition = { dayOfWeek: number; periodIndex: number };
export type ScheduledLesson = Omit<TimetableRequirementInput, "periodsPerWeek"> & TimetablePosition;
export type TimetableConflict = {
  classGroupId: string;
  teacherUserId: string;
  dayOfWeek: number;
  periodIndex: number;
  roomName?: string | null;
};

export type TimetableGenerationResult =
  | { ok: true; slots: ScheduledLesson[]; exploredNodes: number }
  | { ok: false; reasons: string[]; exploredNodes: number };

type Lesson = Omit<ScheduledLesson, "dayOfWeek" | "periodIndex"> & { sourceIndex: number };

const positionKey = (day: number, period: number) => `${day}:${period}`;
const normalizedRoom = (room?: string | null) => room?.trim().toLocaleLowerCase("en-US") || "";

export function generateTimetable(input: {
  requirements: TimetableRequirementInput[];
  daysPerWeek: number;
  periodsPerDay: number;
  unavailable?: Array<{ teacherUserId: string; dayOfWeek: number; periodIndex: number }>;
  existing?: TimetableConflict[];
  nodeLimit?: number;
}): TimetableGenerationResult {
  const { requirements, daysPerWeek, periodsPerDay } = input;
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7 ||
      !Number.isInteger(periodsPerDay) || periodsPerDay < 1 || periodsPerDay > 16) {
    return { ok: false, reasons: ["The timetable grid must have 1–7 days and 1–16 periods per day."], exploredNodes: 0 };
  }

  const slotsPerWeek = daysPerWeek * periodsPerDay;
  const reasons: string[] = [];
  const perClass = new Map<string, number>();
  const perTeacher = new Map<string, number>();
  const lessons: Lesson[] = [];
  for (const requirement of requirements) {
    if (!requirement.classGroupId || !requirement.teacherUserId ||
        !requirement.subject.trim() || !Number.isInteger(requirement.periodsPerWeek) ||
        requirement.periodsPerWeek < 1 || requirement.periodsPerWeek > 500) {
      return { ok: false, reasons: ["Every requirement needs a class, teacher, subject, and valid weekly period count."], exploredNodes: 0 };
    }
    perClass.set(requirement.classGroupId, (perClass.get(requirement.classGroupId) ?? 0) + requirement.periodsPerWeek);
    perTeacher.set(requirement.teacherUserId, (perTeacher.get(requirement.teacherUserId) ?? 0) + requirement.periodsPerWeek);
    const { periodsPerWeek, ...lesson } = requirement;
    for (let occurrence = 0; occurrence < periodsPerWeek; occurrence += 1) {
      lessons.push({ ...lesson, sourceIndex: lessons.length });
    }
  }

  for (const [classGroupId, demand] of perClass) {
    if (demand > slotsPerWeek) reasons.push(`Class ${classGroupId} requires ${demand} periods but only ${slotsPerWeek} exist.`);
  }
  if (reasons.length) return { ok: false, reasons, exploredNodes: 0 };
  if (lessons.length > 500) {
    return { ok: false, reasons: ["This plan exceeds the 500-lesson generation limit. Split it into smaller plans."], exploredNodes: 0 };
  }

  const unavailable = new Set((input.unavailable ?? []).map((item) =>
    `${item.teacherUserId}:${positionKey(item.dayOfWeek, item.periodIndex)}`
  ));
  const occupiedClasses = new Set<string>();
  const occupiedTeachers = new Set<string>();
  const occupiedRooms = new Set<string>();
  for (const slot of input.existing ?? []) {
    occupiedClasses.add(`${slot.classGroupId}:${positionKey(slot.dayOfWeek, slot.periodIndex)}`);
    occupiedTeachers.add(`${slot.teacherUserId}:${positionKey(slot.dayOfWeek, slot.periodIndex)}`);
    const room = normalizedRoom(slot.roomName);
    if (room) occupiedRooms.add(`${room}:${positionKey(slot.dayOfWeek, slot.periodIndex)}`);
  }

  const scheduled = new Map<number, TimetablePosition>();
  const assigned = new Set<number>();
  const nodeLimit = input.nodeLimit ?? 100_000;
  let exploredNodes = 0;

  function candidates(lesson: Lesson): TimetablePosition[] {
    const room = normalizedRoom(lesson.roomName);
    const options: TimetablePosition[] = [];
    for (let day = 1; day <= daysPerWeek; day += 1) {
      for (let period = 1; period <= periodsPerDay; period += 1) {
        const position = positionKey(day, period);
        if (unavailable.has(`${lesson.teacherUserId}:${position}`) ||
            occupiedClasses.has(`${lesson.classGroupId}:${position}`) ||
            occupiedTeachers.has(`${lesson.teacherUserId}:${position}`) ||
            (room && occupiedRooms.has(`${room}:${position}`))) continue;
        options.push({ dayOfWeek: day, periodIndex: period });
      }
    }
    return options;
  }

  function search(): boolean {
    if (assigned.size === lessons.length) return true;
    if (exploredNodes >= nodeLimit) return false;

    let selected: Lesson | undefined;
    let options: TimetablePosition[] = [];
    for (const lesson of lessons) {
      if (assigned.has(lesson.sourceIndex)) continue;
      const current = candidates(lesson);
      if (!selected || current.length < options.length ||
          (current.length === options.length && lesson.sourceIndex < selected.sourceIndex)) {
        selected = lesson;
        options = current;
      }
      if (current.length === 0) return false;
    }
    if (!selected) return true;

    assigned.add(selected.sourceIndex);
    const room = normalizedRoom(selected.roomName);
    for (const slot of options) {
      exploredNodes += 1;
      const position = positionKey(slot.dayOfWeek, slot.periodIndex);
      const classKey = `${selected.classGroupId}:${position}`;
      const teacherKey = `${selected.teacherUserId}:${position}`;
      occupiedClasses.add(classKey);
      occupiedTeachers.add(teacherKey);
      if (room) occupiedRooms.add(`${room}:${position}`);
      scheduled.set(selected.sourceIndex, slot);
      if (search()) return true;
      scheduled.delete(selected.sourceIndex);
      occupiedClasses.delete(classKey);
      occupiedTeachers.delete(teacherKey);
      if (room) occupiedRooms.delete(`${room}:${position}`);
      if (exploredNodes >= nodeLimit) break;
    }
    assigned.delete(selected.sourceIndex);
    return false;
  }

  const ok = search();
  if (!ok) {
    const teacherPeriods = new Map<string, number>();
    for (const [teacherUserId, demand] of perTeacher) {
      const available = daysPerWeek * periodsPerDay -
        (input.unavailable ?? []).filter((slot) => slot.teacherUserId === teacherUserId).length;
      teacherPeriods.set(teacherUserId, available);
      if (demand > available) {
        reasons.push(`Teacher ${teacherUserId} requires ${demand} periods but has only ${available} available.`);
      }
    }
    if (!reasons.length) {
      reasons.push(exploredNodes >= nodeLimit
        ? "The search limit was reached before a valid schedule was found. Reduce constraints or split the plan."
        : "No conflict-free schedule satisfies the class, teacher, room, and availability constraints.");
    }
    return { ok: false, reasons, exploredNodes };
  }

  return {
    ok: true,
    exploredNodes,
    slots: lessons.map((lesson) => ({
      classGroupId: lesson.classGroupId,
      teacherUserId: lesson.teacherUserId,
      subject: lesson.subject,
      roomName: lesson.roomName ?? null,
      ...scheduled.get(lesson.sourceIndex)!
    }))
  };
}

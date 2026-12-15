"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type ClassOption = { id: string; name: string; academicYear: string };
type TeacherOption = { userId: string; name: string; email?: string };
type SlotOption = {
  id: string;
  classGroupId: string;
  teacherUserId: string;
  subject: string;
  dayOfWeek: number;
  periodIndex: number;
  classGroup: { name: string };
};
type PlanDetail = {
  id: string;
  name: string;
  academicYear: string;
  daysPerWeek: number;
  periodsPerDay: number;
  status: "DRAFT" | "PUBLISHED";
  slots: SlotOption[];
};
type PlanOption = {
  id: string;
  name: string;
  academicYear: string;
  daysPerWeek: number;
  periodsPerDay: number;
  status: "DRAFT" | "PUBLISHED";
  _count: { requirements: number; slots: number };
};
type RequirementDraft = {
  classGroupId: string;
  teacherUserId: string;
  subject: string;
  periodsPerWeek: number;
  roomName: string;
};

export function TimetableWorkspace({
  institutionId,
  classes,
  teachers,
  initialPlans,
  canManage
}: {
  institutionId: string;
  classes: ClassOption[];
  teachers: TeacherOption[];
  initialPlans: PlanOption[];
  canManage: boolean;
}) {
  const [plans, setPlans] = useState(initialPlans);
  const [planId, setPlanId] = useState(initialPlans[0]?.id ?? "");
  const [plan, setPlan] = useState<PlanDetail | null>(null);
  const [requirements, setRequirements] = useState<RequirementDraft[]>([{
    classGroupId: classes[0]?.id ?? "",
    teacherUserId: teachers[0]?.userId ?? "",
    subject: "",
    periodsPerWeek: 1,
    roomName: ""
  }]);
  const [teacherUserId, setTeacherUserId] = useState(teachers[0]?.userId ?? "");
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refreshPlans(selectId?: string) {
    const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables`);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الجداول.");
    setPlans(result.plans);
    const nextId = selectId ?? planId;
    if (nextId) {
      setPlanId(nextId);
      await loadPlan(nextId);
    }
  }

  const loadPlan = useCallback(async (id: string) => {
    const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables/${encodeURIComponent(id)}`);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الجدول.");
    setPlan(result.plan as PlanDetail);
  }, [institutionId]);

  useEffect(() => {
    if (planId) void loadPlan(planId);
  }, [planId, loadPlan]);

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          academicYear: form.get("academicYear"),
          daysPerWeek: Number(form.get("daysPerWeek")),
          periodsPerDay: Number(form.get("periodsPerDay")),
          requirements: requirements.map((item) => ({
            ...item,
            periodsPerWeek: Number(item.periodsPerWeek),
            roomName: item.roomName || undefined
          }))
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء خطة الجدول.");
      await refreshPlans(result.plan.id);
      setMessage("تم إنشاء الخطة. أنشئ الجدول لمراجعة التعارضات.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء الخطة.");
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    if (!planId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables/${encodeURIComponent(planId)}/generate`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء الجدول.");
      if (!result.ok) {
        setError((result.reasons ?? ["تعذر إيجاد جدول متوافق."]).join(" "));
        return;
      }
      await refreshPlans(planId);
      setMessage(`تم إنشاء ${result.slots.length} حصة دون تعارض. راجع الجدول قبل النشر.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء الجدول.");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!planId || !window.confirm("سيتم نشر الجدول لجميع مستخدمي المؤسسة. هل تؤكد؟")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables/${encodeURIComponent(planId)}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر نشر الجدول.");
      await refreshPlans(planId);
      setMessage("تم نشر الجدول.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر نشر الجدول.");
    } finally {
      setBusy(false);
    }
  }

  async function moveSlot(slotId: string, dayOfWeek: number, periodIndex: number) {
    if (!planId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/timetables/${encodeURIComponent(planId)}/slots/${encodeURIComponent(slotId)}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayOfWeek, periodIndex })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "يتعارض الموعد المختار.");
      await loadPlan(planId);
      setMessage("تم تعديل الحصة دون تعارض.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تعديل الحصة.");
    } finally {
      setBusy(false);
    }
  }

  function updateRequirement(index: number, key: keyof RequirementDraft, value: string | number) {
    setRequirements((current) => current.map((item, row) =>
      row === index ? { ...item, [key]: value } : item
    ));
  }

  async function saveAvailability() {
    if (!teacherUserId) return;
    setBusy(true);
    setError("");
    try {
      const slots = Array.from({ length: 35 }, (_, index) => {
        const dayOfWeek = Math.floor(index / 7) + 1;
        const periodIndex = index % 7 + 1;
        return { dayOfWeek, periodIndex, isAvailable: !blocked.has(`${dayOfWeek}:${periodIndex}`) };
      });
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/teacher-availability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherUserId, slots })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ التوفر.");
      setMessage("تم حفظ أوقات المعلمين المتاحة.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ التوفر.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6">
      {canManage && (
        <>
          <form onSubmit={createPlan} className="rounded-2xl border border-[var(--border)] bg-white p-5">
            <h2 className="text-lg font-bold">إنشاء خطة جديدة</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold">اسم الخطة<input name="name" required maxLength={100} className="rounded-xl border border-[var(--border)] px-3 py-2.5" /></label>
              <label className="grid gap-2 text-sm font-semibold">العام الدراسي<input name="academicYear" required pattern="\d{4}-\d{4}" defaultValue={`${new Date().getFullYear()}-${new Date().getFullYear() + 1}`} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" /></label>
              <label className="grid gap-2 text-sm font-semibold">أيام الدراسة بالأسبوع<input name="daysPerWeek" type="number" min="1" max="7" defaultValue="5" className="rounded-xl border border-[var(--border)] px-3 py-2.5" /></label>
              <label className="grid gap-2 text-sm font-semibold">الحصص يومياً<input name="periodsPerDay" type="number" min="1" max="12" defaultValue="7" className="rounded-xl border border-[var(--border)] px-3 py-2.5" /></label>
            </div>
            <div className="mt-5 flex items-center justify-between gap-3"><h3 className="font-bold">المواد والحصص المطلوبة</h3><button type="button" onClick={() => setRequirements((current) => [...current, { classGroupId: classes[0]?.id ?? "", teacherUserId: teachers[0]?.userId ?? "", subject: "", periodsPerWeek: 1, roomName: "" }])} className="rounded-lg border px-3 py-2 text-sm">إضافة مادة</button></div>
            {requirements.map((item, index) => (
              <div key={index} className="mt-3 grid gap-2 rounded-xl bg-[var(--background)] p-3 sm:grid-cols-2 lg:grid-cols-5">
                <select required value={item.classGroupId} onChange={(event) => updateRequirement(index, "classGroupId", event.target.value)} className="rounded-lg border px-3 py-2">{classes.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select>
                <select required value={item.teacherUserId} onChange={(event) => updateRequirement(index, "teacherUserId", event.target.value)} className="rounded-lg border px-3 py-2">{teachers.map((option) => <option key={option.userId} value={option.userId}>{option.name || option.email}</option>)}</select>
                <input required maxLength={80} placeholder="المادة" value={item.subject} onChange={(event) => updateRequirement(index, "subject", event.target.value)} className="rounded-lg border px-3 py-2" />
                <input required type="number" min="1" max="84" value={item.periodsPerWeek} onChange={(event) => updateRequirement(index, "periodsPerWeek", Number(event.target.value))} className="rounded-lg border px-3 py-2" aria-label="عدد الحصص الأسبوعية" />
                <div className="flex gap-2"><input maxLength={80} placeholder="الغرفة (اختياري)" value={item.roomName} onChange={(event) => updateRequirement(index, "roomName", event.target.value)} className="min-w-0 flex-1 rounded-lg border px-3 py-2" /><button type="button" aria-label="إزالة المادة" onClick={() => setRequirements((current) => current.filter((_, row) => row !== index))} disabled={requirements.length < 2} className="rounded-lg border px-3 disabled:opacity-40">×</button></div>
              </div>
            ))}
            <button disabled={busy || classes.length === 0 || teachers.length === 0} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">حفظ متطلبات الخطة</button>
          </form>

          {teachers.length > 0 && (
            <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
              <h2 className="text-lg font-bold">توافر المعلمين</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">حدد الأوقات التي لا يستطيع المعلم التدريس فيها. الأوقات غير المحددة متاحة افتراضياً.</p>
              <select value={teacherUserId} onChange={(event) => { setTeacherUserId(event.target.value); setBlocked(new Set()); }} className="mt-4 w-full max-w-md rounded-xl border px-3 py-2.5">{teachers.map((option) => <option key={option.userId} value={option.userId}>{option.name || option.email}</option>)}</select>
              <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-7">
                {Array.from({ length: 35 }, (_, index) => {
                  const day = Math.floor(index / 7) + 1;
                  const period = index % 7 + 1;
                  const key = `${day}:${period}`;
                  return <label key={key} className="grid justify-items-center rounded-lg border p-2 text-xs"><span>ي{day} ح{period}</span><input type="checkbox" checked={blocked.has(key)} onChange={(event) => setBlocked((current) => { const next = new Set(current); if (event.target.checked) next.add(key); else next.delete(key); return next; })} aria-label={`غير متاح، اليوم ${day}، الحصة ${period}`} /></label>;
                })}
              </div>
              <button type="button" disabled={busy} onClick={() => void saveAvailability()} className="mt-4 rounded-xl border border-[var(--brand)] px-4 py-2.5 font-semibold text-[var(--brand)]">حفظ التوافر</button>
            </section>
          )}
        </>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">الجداول</h2>
        {plans.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد خطط جداول.</p> : <>
          <select value={planId} onChange={async (event) => { const id = event.target.value; setPlanId(id); setError(""); try { await loadPlan(id); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر تحميل الجدول."); } }} className="mt-4 w-full max-w-2xl rounded-xl border px-3 py-2.5">
            {plans.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear} ({item.status === "PUBLISHED" ? "منشور" : "مسودة"})</option>)}
          </select>
          {plan && canManage && plan.status === "DRAFT" && <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void generate()} className="rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white">إنشاء أو إعادة إنشاء الجدول</button>{(plan.slots?.length ?? 0) > 0 && <button type="button" disabled={busy} onClick={() => void publish()} className="rounded-xl border border-[var(--brand)] px-4 py-2.5 font-semibold text-[var(--brand)]">مراجعة ونشر الجدول</button>}</div>}
          {plan && (plan.slots?.length ?? 0) > 0 && <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[650px] text-right text-sm"><thead><tr className="border-b"><th className="p-2">الفصل</th><th className="p-2">المادة</th><th className="p-2">المعلم</th><th className="p-2">اليوم</th><th className="p-2">الحصة</th><th className="p-2">تعديل</th></tr></thead><tbody>{plan.slots.map((slot) => <tr key={slot.id} className="border-b border-[var(--border)]"><td className="p-2">{slot.classGroup.name}</td><td className="p-2">{slot.subject}</td><td className="p-2">{teachers.find((teacher) => teacher.userId === slot.teacherUserId)?.name || "معلم"}</td><td className="p-2">{slot.dayOfWeek}</td><td className="p-2">{slot.periodIndex}</td><td className="p-2">{canManage && plan.status === "DRAFT" ? <div className="flex gap-1"><select id={`day-${slot.id}`} defaultValue={slot.dayOfWeek} className="rounded border px-1 py-1">{Array.from({ length: plan.daysPerWeek }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select><select id={`period-${slot.id}`} defaultValue={slot.periodIndex} className="rounded border px-1 py-1">{Array.from({ length: plan.periodsPerDay }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select><button type="button" onClick={() => { const day = Number((document.getElementById(`day-${slot.id}`) as HTMLSelectElement).value); const period = Number((document.getElementById(`period-${slot.id}`) as HTMLSelectElement).value); void moveSlot(slot.id, day, period); }} className="rounded border px-2">حفظ</button></div> : "—"}</td></tr>)}</tbody></table></div>}
        </>}
      </section>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </div>
  );
}

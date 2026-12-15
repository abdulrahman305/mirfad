"use client";

import { useState } from "react";

type PlanOption = { id: string; name: string; academicYear: string };
type Finding = { title: string; detail: string; source: string; suggestedNextStep?: string };
type Result = { provider: string; summary: string; findings: Finding[]; writesPerformed: false };

export function OperationsAssistant({
  institutionId,
  plans
}: {
  institutionId: string;
  plans: PlanOption[];
}) {
  const [task, setTask] = useState("outstanding_tasks");
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError("");
    setResult(null);
    const body = task === "attendance_summary"
      ? { task, from, to }
      : task === "timetable_check"
        ? { task, planId }
        : { task };
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/ai/operations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "تعذر تحليل المهمة.");
      setResult(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحليل المهمة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">اختر مهمة تشغيلية</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">المساعد الحالي يعتمد على قواعد وبيانات المؤسسة الفعلية. لا يجري تغييرات ولا يستدعي نموذجاً خارجياً.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold">المهمة
            <select value={task} onChange={(event) => setTask(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5">
              <option value="outstanding_tasks">المهام الإدارية المتبقية</option>
              <option value="attendance_summary">ملخص الحضور</option>
              <option value="performance_review">مراجعة الأداء الأكاديمي</option>
              {plans.length > 0 && <option value="timetable_check">فحص تعارض جدول</option>}
            </select>
          </label>
          {task === "attendance_summary" && <>
            <label className="grid gap-2 text-sm font-semibold">من تاريخ<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" /></label>
            <label className="grid gap-2 text-sm font-semibold">إلى تاريخ<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" /></label>
          </>}
          {task === "timetable_check" && <label className="grid gap-2 text-sm font-semibold">الخطة
            <select value={planId} onChange={(event) => setPlanId(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5">{plans.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}</select>
          </label>}
        </div>
        <button type="button" disabled={busy || (task === "timetable_check" && !planId)} onClick={() => void run()} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "جارٍ التحليل…" : "تحليل المهمة"}</button>
      </section>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {result && <section className="rounded-2xl border border-[var(--border)] bg-white p-5"><p className="text-xs text-[var(--muted)]">المعالج: {result.provider} • لم تُجرَ أي تغييرات</p><h2 className="mt-2 text-xl font-bold">{result.summary}</h2>{result.findings.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد نتائج إضافية.</p> : <div className="mt-4 grid gap-3">{result.findings.map((finding, index) => <article key={index} className="rounded-xl bg-[var(--background)] p-4"><h3 className="font-bold">{finding.title}</h3><p className="mt-1 leading-7">{finding.detail}</p><p className="mt-2 text-xs text-[var(--muted)]">المصدر: {finding.source}</p>{finding.suggestedNextStep && <p className="mt-2 text-sm text-[var(--brand-dark)]">الخطوة المقترحة: {finding.suggestedNextStep}</p>}</article>)}</div>}</section>}
    </div>
  );
}

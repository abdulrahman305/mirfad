"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type ClassOption = { id: string; name: string; academicYear: string };
type AssessmentOption = {
  id: string;
  title: string;
  subject: string;
  maxScore: number;
  status: string;
  _count: { grades: number };
  classGroup: ClassOption;
};
type GradeStudent = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  grade: { id: string; score: number; approved: boolean } | null;
  originalScore: number | null;
};

export function GradeWorkspace({
  institutionId,
  classes,
  assessments: initialAssessments,
  canEnter,
  canApprove
}: {
  institutionId: string;
  classes: ClassOption[];
  assessments: AssessmentOption[];
  canEnter: boolean;
  canApprove: boolean;
}) {
  const [assessments, setAssessments] = useState(initialAssessments);
  const [assessmentId, setAssessmentId] = useState(initialAssessments[0]?.id ?? "");
  const [students, setStudents] = useState<GradeStudent[]>([]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [classGroupId, setClassGroupId] = useState(classes[0]?.id ?? "");
  const [maxScore, setMaxScore] = useState("100");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selected = assessments.find((assessment) => assessment.id === assessmentId);

  const loadGrades = useCallback(async (id: string) => {
    if (!id) {
      setStudents([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments/${encodeURIComponent(id)}/grades`
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الدرجات.");
      setStudents(result.students.map((student: GradeStudent) => ({
        ...student,
        originalScore: student.grade?.score ?? null
      })));
    } catch (cause) {
      setStudents([]);
      setError(cause instanceof Error ? cause.message : "تعذر تحميل الدرجات.");
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => {
    void loadGrades(assessmentId);
  }, [assessmentId, loadGrades]);

  async function createAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classGroupId, title, subject, maxScore: Number(maxScore) })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء التقييم.");
      const refreshed = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments`);
      const data = await refreshed.json().catch(() => ({}));
      if (refreshed.ok) {
        setAssessments(data.assessments);
        setAssessmentId(result.assessment.id);
      }
      setTitle("");
      setSubject("");
      setMessage("تم إنشاء التقييم.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء التقييم.");
    } finally {
      setBusy(false);
    }
  }

  function setGrade(studentId: string, value: string) {
    setStudents((current) => current.map((student) => {
      if (student.id !== studentId) return student;
      return {
        ...student,
        grade: value === "" ? null : {
          id: student.grade?.id ?? "",
          score: Number(value),
          approved: student.grade?.approved ?? false
        }
      };
    }));
  }

  async function saveGrades() {
    if (!selected) return;
    const entries = students.filter((student) => student.grade !== null)
      .map((student) => ({ studentId: student.id, score: student.grade!.score }));
    if (entries.length === 0) {
      setError("أدخل درجة طالب واحد على الأقل.");
      return;
    }
    const corrections = students.some((student) =>
      student.grade && student.originalScore !== null && student.grade.score !== student.originalScore
    ) || (selected.status === "PUBLISHED" && students.some((student) =>
      student.grade !== null && student.originalScore === null
    ));
    const confirmCorrections = corrections
      ? window.confirm("سيتم تعديل درجات قائمة. يلزم اعتماد مخول وتأكيدك. هل تريد المتابعة؟")
      : false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments/${encodeURIComponent(selected.id)}/grades`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entries,
            ...(confirmCorrections ? { confirmCorrections: true } : {})
          })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ الدرجات.");
      setMessage(`تم الحفظ: ${result.created} جديد، ${result.updated} تصحيح، ${result.unchanged} دون تغيير.`);
      await loadGrades(selected.id);
      const refreshed = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments`);
      const data = await refreshed.json().catch(() => ({}));
      if (refreshed.ok) setAssessments(data.assessments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ الدرجات.");
    } finally {
      setBusy(false);
    }
  }

  async function approveGrades() {
    if (!selected || !window.confirm("سيتم اعتماد درجات جميع الطلاب المسجلين ونشر نتائج التقييم. هل تؤكد؟")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments/${encodeURIComponent(selected.id)}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: true })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر اعتماد الدرجات.");
      setMessage(`تم اعتماد ${result.approved} درجة ونشر النتائج.`);
      await loadGrades(selected.id);
      const refreshed = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/assessments`);
      const data = await refreshed.json().catch(() => ({}));
      if (refreshed.ok) setAssessments(data.assessments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر اعتماد الدرجات.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6">
      {canEnter && (
        <form onSubmit={createAssessment} className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <h2 className="text-lg font-bold">إنشاء تقييم</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold">عنوان التقييم
              <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5" />
            </label>
            <label className="grid gap-2 text-sm font-semibold">المادة
              <input required maxLength={80} value={subject} onChange={(event) => setSubject(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5" />
            </label>
            <label className="grid gap-2 text-sm font-semibold">الفصل
              <select required value={classGroupId} onChange={(event) => setClassGroupId(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5">
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">الدرجة القصوى
              <input type="number" required min="0.01" max="999999.99" step="0.01" value={maxScore} onChange={(event) => setMaxScore(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" />
            </label>
          </div>
          <button disabled={busy || classes.length === 0} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">إنشاء التقييم</button>
        </form>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">التقييمات والدرجات</h2>
        {assessments.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">لا توجد تقييمات بعد.</p>
        ) : (
          <>
            <label className="mt-4 grid max-w-2xl gap-2 text-sm font-semibold">التقييم
              <select value={assessmentId} onChange={(event) => setAssessmentId(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2.5">
                {assessments.map((assessment) => <option key={assessment.id} value={assessment.id}>{assessment.classGroup.name} — {assessment.subject}: {assessment.title}</option>)}
              </select>
            </label>
            {selected && <p className="mt-3 text-sm text-[var(--muted)]">الدرجة القصوى: {selected.maxScore} • {selected._count.grades} درجات مسجلة • {selected.status === "PUBLISHED" ? "منشور" : "مسودة"}</p>}
            {loading ? <p role="status" className="py-8 text-center text-[var(--muted)]">جارٍ تحميل قائمة الطلاب…</p> : (
              <div className="mt-4 grid gap-2">
                {students.map((student) => (
                  <div key={student.id} className="grid items-center gap-3 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-[1fr_150px_110px]">
                    <div><p className="font-semibold">{student.firstName} {student.lastName}</p><p className="text-xs text-[var(--muted)]" dir="ltr">{student.studentNumber}</p></div>
                    <input aria-label={`درجة ${student.firstName} ${student.lastName}`} type="number" min="0" max={selected?.maxScore} step="0.01" value={student.grade?.score ?? ""} disabled={!canEnter || (!!student.grade?.id && !canApprove) || (selected?.status === "PUBLISHED" && !canApprove)} onChange={(event) => setGrade(student.id, event.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 disabled:bg-[var(--background)]" dir="ltr" />
                    <span className="text-xs text-[var(--muted)]">{student.grade?.approved ? "معتمدة" : student.grade ? "مسجلة" : "دون درجة"}</span>
                  </div>
                ))}
              </div>
            )}
            {canEnter && students.length > 0 && <button type="button" disabled={busy || loading} onClick={() => void saveGrades()} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "جارٍ الحفظ…" : "حفظ الدرجات"}</button>}
            {canApprove && selected?.status !== "PUBLISHED" && <button type="button" disabled={busy || loading} onClick={() => void approveGrades()} className="mt-4 ms-3 rounded-xl border border-[var(--brand)] px-4 py-2.5 font-semibold text-[var(--brand)] disabled:opacity-60">اعتماد ونشر النتائج</button>}
          </>
        )}
      </section>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </div>
  );
}

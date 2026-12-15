"use client";

import { useCallback, useEffect, useState } from "react";

type ClassOption = { id: string; name: string; academicYear: string };
type Status = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | null;
type AttendanceRow = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  status: Status;
  originalStatus: Status;
};

const statusLabels: Record<Exclude<Status, null>, string> = {
  PRESENT: "حاضر",
  ABSENT: "غائب",
  LATE: "متأخر",
  EXCUSED: "بعذر"
};

export function AttendanceRecorder({
  institutionId,
  classes,
  canRecord,
  canCorrect,
  initialClassId = ""
}: {
  institutionId: string;
  classes: ClassOption[];
  canRecord: boolean;
  canCorrect: boolean;
  initialClassId?: string;
}) {
  const [classGroupId, setClassGroupId] = useState(initialClassId);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAttendance = useCallback(async (signal?: AbortSignal) => {
    if (!classGroupId || !date) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const url = new URL(
        `/api/institutions/${encodeURIComponent(institutionId)}/classes/${encodeURIComponent(classGroupId)}/attendance`,
        window.location.origin
      );
      url.searchParams.set("date", date);
      const response = await fetch(url, { signal });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر تحميل سجل الحضور.");
      setRows(result.attendance.map((row: Omit<AttendanceRow, "originalStatus">) => ({
        ...row,
        originalStatus: row.status
      })));
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "تعذر تحميل سجل الحضور.");
      setRows([]);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [classGroupId, date, institutionId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAttendance(controller.signal);
    return () => controller.abort();
  }, [loadAttendance]);

  function updateStatus(studentId: string, status: Status) {
    setRows((current) => current.map((row) =>
      row.id === studentId ? { ...row, status } : row
    ));
  }

  function markUnrecordedPresent() {
    setRows((current) => current.map((row) =>
      row.status === null ? { ...row, status: "PRESENT" } : row
    ));
  }

  async function saveAttendance() {
    if (!classGroupId || rows.length === 0 || rows.some((row) => row.status === null)) {
      setError("حدد حالة لكل طالب قبل الحفظ.");
      return;
    }
    const changesExisting = rows.some((row) =>
      row.originalStatus !== null && row.status !== row.originalStatus
    );
    if (changesExisting && !window.confirm("ستُحدّث سجلات حضور موجودة. هل تريد متابعة التصحيح؟")) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/institutions/${encodeURIComponent(institutionId)}/classes/${encodeURIComponent(classGroupId)}/attendance`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date,
            entries: rows.map((row) => ({ studentId: row.id, status: row.status }))
          })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ الحضور.");
      setMessage(`تم الحفظ: ${result.created} جديد، ${result.updated} تصحيح، ${result.unchanged} دون تغيير.`);
      await loadAttendance();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ الحضور.");
    } finally {
      setSaving(false);
    }
  }

  const totals = rows.reduce(
    (counts, row) => {
      counts[row.status ?? "UNRECORDED"] += 1;
      return counts;
    },
    { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0, UNRECORDED: 0 } as Record<string, number>
  );

  return (
    <section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
        <label className="grid gap-2 text-sm font-semibold">
          الفصل
          <select value={classGroupId} onChange={(event) => setClassGroupId(event.target.value)} className="rounded-xl border border-[var(--border)] px-4 py-3">
            <option value="">اختر الفصل</option>
            {classes.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          التاريخ (UTC)
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="rounded-xl border border-[var(--border)] px-4 py-3" dir="ltr" />
        </label>
      </div>

      {!canRecord && <p className="mt-4 rounded-xl bg-[var(--background)] p-3 text-sm text-[var(--muted)]">لديك صلاحية العرض فقط.</p>}
      {canRecord && !canCorrect && <p className="mt-4 rounded-xl bg-[var(--background)] p-3 text-sm text-[var(--muted)]">يمكنك تسجيل الحالات الجديدة. تصحيح السجلات يتطلب صلاحية إضافية.</p>}

      {classGroupId && (
        <>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <Summary label="حاضر" count={totals.PRESENT} />
            <Summary label="غائب" count={totals.ABSENT} />
            <Summary label="متأخر" count={totals.LATE} />
            <Summary label="بعذر" count={totals.EXCUSED} />
            <Summary label="دون تسجيل" count={totals.UNRECORDED} />
          </div>

          {canRecord && rows.some((row) => row.status === null) && (
            <button type="button" onClick={markUnrecordedPresent} className="mt-4 rounded-xl border border-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand)]">
              تحديد غير المسجلين حاضرين
            </button>
          )}

          {loading ? (
            <p role="status" className="py-10 text-center text-[var(--muted)]">جارٍ تحميل السجل…</p>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-[var(--muted)]">لا يوجد طلاب نشطون في هذا الفصل.</p>
          ) : (
            <div className="mt-4 grid gap-2">
              {rows.map((row) => (
                <div key={row.id} className="grid gap-3 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-[1fr_200px] sm:items-center">
                  <div>
                    <p className="font-semibold">{row.firstName} {row.lastName}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]" dir="ltr">{row.studentNumber}</p>
                  </div>
                  <select
                    aria-label={`حالة حضور ${row.firstName} ${row.lastName}`}
                    value={row.status ?? ""}
                    disabled={!canRecord || (!canCorrect && row.originalStatus !== null)}
                    onChange={(event) => updateStatus(row.id, (event.target.value || null) as Status)}
                    className="rounded-xl border border-[var(--border)] px-3 py-2.5 disabled:bg-[var(--background)]"
                  >
                    <option value="">لم يسجل</option>
                    <option value="PRESENT">حاضر</option>
                    <option value="ABSENT">غائب</option>
                    <option value="LATE">متأخر</option>
                    <option value="EXCUSED">بعذر</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {canRecord && rows.length > 0 && (
            <button
              type="button"
              disabled={saving || loading || totals.UNRECORDED > 0}
              onClick={() => void saveAttendance()}
              className="mt-5 rounded-xl bg-[var(--brand)] px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "جارٍ الحفظ…" : "حفظ سجل الفصل"}
            </button>
          )}
        </>
      )}

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </section>
  );
}

function Summary({ label, count }: { label: string; count: number }) {
  return <span className="rounded-full bg-[var(--background)] px-3 py-1.5"><strong>{count}</strong> {label}</span>;
}

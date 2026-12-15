"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ClassOption = { id: string; name: string; academicYear: string };
type StudentOption = {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  status: "ACTIVE" | "INACTIVE";
  classGroup: { id: string; name: string; academicYear: string } | null;
};

export function StudentList({
  institutionId,
  students,
  classes,
  canManage,
  nextCursor,
  query,
  classGroupId
}: {
  institutionId: string;
  students: StudentOption[];
  classes: ClassOption[];
  canManage: boolean;
  nextCursor: string | null;
  query: string;
  classGroupId: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [classAssignment, setClassAssignment] = useState("__keep__");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function createStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    setError("");
    setMessage("");
    void fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        classGroupId: values.classGroupId || undefined
      })
    }).then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إضافة الطالب.");
      form.reset();
      setMessage("تم إنشاء سجل الطالب.");
      router.refresh();
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "تعذر إضافة الطالب.");
    }).finally(() => setBusy(false));
  }

  async function updateSelected() {
    if (selected.size === 0 || (!status && classAssignment === "__keep__")) {
      setError("حدد الطلاب واختر تغييراً واحداً على الأقل.");
      return;
    }
    if (!window.confirm(`سيتم تحديث ${selected.size} سجلاً. راجع اختيارك قبل المتابعة.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/students/bulk-update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: [...selected],
          ...(classAssignment !== "__keep__" ? { classGroupId: classAssignment === "__unassigned__" ? null : classAssignment } : {}),
          ...(status ? { status } : {}),
          confirm: true
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر تحديث الطلاب.");
      setMessage(`تم تحديث ${result.updated} سجلاً.`);
      setSelected(new Set());
      setStatus("");
      setClassAssignment("__keep__");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحديث الطلاب.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <div className="grid gap-5">
      {canManage && <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">تسجيل طالب</h2>
        <form onSubmit={createStudent} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="grid gap-2 text-sm font-semibold">رقم الطالب<input name="studentNumber" required maxLength={64} className="rounded-xl border px-3 py-2.5" dir="ltr" /></label>
          <label className="grid gap-2 text-sm font-semibold">الاسم الأول<input name="firstName" required maxLength={100} className="rounded-xl border px-3 py-2.5" /></label>
          <label className="grid gap-2 text-sm font-semibold">اسم العائلة<input name="lastName" required maxLength={100} className="rounded-xl border px-3 py-2.5" /></label>
          <label className="grid gap-2 text-sm font-semibold">الفصل (اختياري)<select name="classGroupId" defaultValue="" className="rounded-xl border px-3 py-2.5"><option value="">دون إسناد</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <button disabled={busy} className="self-end rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">إضافة الطالب</button>
        </form>
      </section>}

      <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
        {canManage && <div className="grid gap-3 border-b border-[var(--border)] p-4 sm:grid-cols-[1fr_220px_180px_auto]">
          <p className="self-center text-sm font-semibold">المحدد: {selected.size}</p>
          <select value={classAssignment} onChange={(event) => setClassAssignment(event.target.value)} className="rounded-xl border px-3 py-2.5"><option value="__keep__">إبقاء الفصول كما هي</option><option value="__unassigned__">إلغاء إسناد الفصل</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}</select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border px-3 py-2.5"><option value="">إبقاء الحالة</option><option value="ACTIVE">نشط</option><option value="INACTIVE">غير نشط</option></select>
          <button type="button" disabled={busy || selected.size === 0} onClick={() => void updateSelected()} className="rounded-xl border border-[var(--brand)] px-3 py-2.5 font-semibold text-[var(--brand)] disabled:opacity-50">تحديث المحدد</button>
        </div>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-right text-sm">
            <thead className="bg-[var(--background)] text-[var(--muted)]"><tr>{canManage && <th className="p-4">تحديد</th>}<th className="p-4">رقم الطالب</th><th className="p-4">الاسم</th><th className="p-4">الفصل</th><th className="p-4">الحالة</th><th className="p-4">السجل</th></tr></thead>
            <tbody>{students.map((student) => <tr key={student.id} className="border-t border-[var(--border)]">{canManage && <td className="p-4"><input type="checkbox" checked={selected.has(student.id)} onChange={(event) => toggle(student.id, event.target.checked)} aria-label={`تحديد ${student.firstName} ${student.lastName}`} /></td>}<td className="p-4 font-medium" dir="ltr">{student.studentNumber}</td><td className="p-4">{student.firstName} {student.lastName}</td><td className="p-4">{student.classGroup?.name ?? "غير مسند"}</td><td className="p-4">{student.status === "ACTIVE" ? "نشط" : "غير نشط"}</td><td className="p-4"><a className="font-semibold text-[var(--brand)] underline" href={`/workspace/students/${encodeURIComponent(student.id)}?institutionId=${encodeURIComponent(institutionId)}`}>فتح الملف</a></td></tr>)}</tbody>
          </table>
        </div>
        {students.length === 0 && <p className="p-8 text-center text-[var(--muted)]">لا توجد سجلات تطابق البحث.</p>}
        {nextCursor && <a href={`?institutionId=${encodeURIComponent(institutionId)}&q=${encodeURIComponent(query)}&classGroupId=${encodeURIComponent(classGroupId)}&cursor=${encodeURIComponent(nextCursor)}`} className="block border-t border-[var(--border)] p-4 text-center font-semibold text-[var(--brand)]">عرض الصفحة التالية</a>}
      </section>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </div>
  );
}

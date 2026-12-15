"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ClassOption = { id: string; name: string; academicYear: string };
type ImportPreview = {
  canImport: boolean;
  count: number;
  issues: Array<{ row: number; field: string; message: string }>;
  sample: Array<{ studentNumber: string; firstName: string; lastName: string }>;
};

export function StudentActions({
  institutionId,
  classes,
  canManage
}: {
  institutionId: string;
  classes: ClassOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState("");
  const [xlsxBase64, setXlsxBase64] = useState("");
  const [fileName, setFileName] = useState("");
  const [classGroupId, setClassGroupId] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/classes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء الفصل.");
      setMessage("تم إنشاء الفصل.");
      form.reset();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء الفصل.");
    } finally {
      setBusy(false);
    }
  }

  async function readFile(file?: File) {
    setError("");
    setMessage("");
    setPreview(null);
    if (!file) {
      setCsv("");
      setXlsxBase64("");
      setFileName("");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setCsv("");
      setXlsxBase64("");
      setFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setError("يجب ألا يتجاوز حجم الملف مقدار 2 ميغابايت.");
      return;
    }
    try {
      if (file.name.toLocaleLowerCase("en-US").endsWith(".xlsx")) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        }
        setXlsxBase64(btoa(binary));
        setCsv("");
      } else {
        setCsv(await file.text());
        setXlsxBase64("");
      }
      setFileName(file.name);
    } catch {
      setCsv("");
      setXlsxBase64("");
      setError("تعذر قراءة الملف.");
    }
  }

  async function requestPreview() {
    if (!csv && !xlsxBase64) {
      setError("اختر ملف CSV أو Excel أولاً.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/students/import/preview`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...(xlsxBase64 ? { xlsxBase64 } : { csv }), classGroupId: classGroupId || undefined })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذرت معاينة الملف.");
      setPreview(result as ImportPreview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذرت معاينة الملف.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if ((!csv && !xlsxBase64) || !preview?.canImport) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/students/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...(xlsxBase64 ? { xlsxBase64 } : { csv }), classGroupId: classGroupId || undefined, confirm: true })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر استيراد الطلاب.");
      setMessage(`تم استيراد ${result.imported} طالباً.`);
      setPreview(null);
      setCsv("");
      setXlsxBase64("");
      setFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر استيراد الطلاب.");
    } finally {
      setBusy(false);
    }
  }

  if (!canManage) return null;

  return (
    <section className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={createClass} className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">إنشاء فصل</h2>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-2 text-sm font-semibold">
            اسم الفصل
            <input name="name" required maxLength={100} className="rounded-xl border border-[var(--border)] px-3 py-2.5" />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            المرحلة الدراسية (اختياري)
            <input name="gradeLevel" maxLength={50} className="rounded-xl border border-[var(--border)] px-3 py-2.5" />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            العام الدراسي
            <input name="academicYear" required pattern="\d{4}-\d{4}" defaultValue={`${new Date().getFullYear()}-${new Date().getFullYear() + 1}`} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" />
          </label>
          <button disabled={busy} className="rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">
            إنشاء الفصل
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">استيراد الطلاب من CSV أو Excel</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          الأعمدة المطلوبة: رقم الطالب، الاسم الأول، اسم العائلة. يدعم CSV وملفات Excel ‏(.xlsx) ويقرأ الورقة الأولى فقط. راجع المعاينة والتكرارات قبل التأكيد.
        </p>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-2 text-sm font-semibold">
            ملف CSV
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void readFile(event.currentTarget.files?.[0])} className="rounded-xl border border-[var(--border)] p-3 text-sm" />
          </label>
          {fileName && <p className="text-sm text-[var(--muted)]">{fileName}</p>}
          <label className="grid gap-2 text-sm font-semibold">
            إسناد إلى فصل (اختياري)
            <select value={classGroupId} onChange={(event) => { setClassGroupId(event.target.value); setPreview(null); }} className="rounded-xl border border-[var(--border)] px-3 py-2.5">
              <option value="">دون إسناد</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => void requestPreview()} disabled={busy || !csv} className="rounded-xl border border-[var(--brand)] px-4 py-2.5 font-semibold text-[var(--brand)] disabled:opacity-60">
            معاينة والتحقق
          </button>
        </div>

        {preview && (
          <div className="mt-4 rounded-xl bg-[var(--background)] p-4">
            <p className="font-semibold">
              {preview.canImport ? `الملف صالح ويحتوي على ${preview.count} طالباً.` : `تعذر الاستيراد: ${preview.issues.length} مشكلة.`}
            </p>
            {preview.sample.length > 0 && (
              <div className="mt-3 max-h-52 overflow-auto">
                <table className="w-full text-right text-sm">
                  <thead><tr><th className="p-2">رقم الطالب</th><th className="p-2">الاسم</th></tr></thead>
                  <tbody>
                    {preview.sample.map((student) => (
                      <tr key={student.studentNumber} className="border-t border-[var(--border)]">
                        <td className="p-2" dir="ltr">{student.studentNumber}</td>
                        <td className="p-2">{student.firstName} {student.lastName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.count > preview.sample.length && <p className="mt-2 text-xs text-[var(--muted)]">تظهر أول 20 نتيجة فقط في المعاينة.</p>}
              </div>
            )}
            {preview.issues.length > 0 && (
              <ul className="mt-3 grid gap-1 text-sm text-red-700">
                {preview.issues.map((issue, index) => <li key={index}>السطر {issue.row} — {issue.field}: {issue.message}</li>)}
              </ul>
            )}
            {preview.canImport && (
              <button type="button" onClick={() => void confirmImport()} disabled={busy} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">
                تأكيد استيراد {preview.count} طالباً
              </button>
            )}
          </div>
        )}

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-3 rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
      </div>
    </section>
  );
}

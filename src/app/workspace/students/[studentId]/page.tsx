import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { getStudentProfile } from "@/lib/students";

export const metadata: Metadata = {
  title: "ملف الطالب | مِرفاد",
  robots: { index: false, follow: false }
};

const attendanceLabels: Record<string, string> = {
  PRESENT: "حاضر",
  ABSENT: "غائب",
  LATE: "متأخر",
  EXCUSED: "بعذر"
};

const actionLabels: Record<string, string> = {
  "student.created": "إنشاء سجل الطالب",
  "students.bulk_imported": "استيراد مجموعة طلاب",
  "students.bulk_updated": "تحديث بيانات الطالب"
};

export default async function StudentProfilePage({
  params,
  searchParams
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const [{ studentId }, query] = await Promise.all([params, searchParams]);
  if (!query.institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(query.institutionId);
  if (!context) redirect("/login");

  let student;
  try {
    student = await getStudentProfile(context, studentId);
  } catch (error) {
    if (error instanceof Error && error.name === "StudentWorkflowValidationError") notFound();
    throw error;
  }
  const gradeRecords = "gradeRecords" in student ? student.gradeRecords ?? [] : null;

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7">
          <a href={`/workspace/students?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← سجلات الطلاب</a>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div><h1 className="text-3xl font-bold">{student.firstName} {student.lastName}</h1><p className="mt-2 text-[var(--muted)]" dir="ltr">{student.studentNumber}</p></div>
            <span className="rounded-full bg-[var(--background)] px-3 py-2 text-sm">{student.status === "ACTIVE" ? "طالب نشط" : "غير نشط"}</span>
          </div>
        </header>
        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-[var(--border)] bg-white p-5"><p className="text-sm text-[var(--muted)]">الفصل</p><p className="mt-2 font-bold">{student.classGroup?.name ?? "غير مسند"}</p><p className="mt-1 text-xs text-[var(--muted)]">{student.classGroup?.academicYear}</p></article>
          <article className="rounded-2xl border border-[var(--border)] bg-white p-5"><p className="text-sm text-[var(--muted)]">تاريخ التسجيل</p><p className="mt-2 font-bold">{student.createdAt.toLocaleDateString("ar")}</p></article>
          <article className="rounded-2xl border border-[var(--border)] bg-white p-5"><p className="text-sm text-[var(--muted)]">آخر تحديث</p><p className="mt-2 font-bold">{student.updatedAt.toLocaleDateString("ar")}</p></article>
        </section>
        <section className="mt-5 rounded-2xl border border-[var(--border)] bg-white p-5">
          <h2 className="text-xl font-bold">سجل الحضور الأخير</h2>
          {student.attendance.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد سجلات حضور.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr className="border-b"><th className="p-2">التاريخ</th><th className="p-2">الحالة</th></tr></thead><tbody>{student.attendance.map((record) => <tr key={record.date} className="border-b border-[var(--border)]"><td className="p-2" dir="ltr">{record.date}</td><td className="p-2">{attendanceLabels[record.status]}</td></tr>)}</tbody></table></div>}
        </section>
        {gradeRecords !== null && (
          <section className="mt-5 rounded-2xl border border-[var(--border)] bg-white p-5">
            <h2 className="text-xl font-bold">النتائج المنشورة</h2>
            {gradeRecords.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد درجات معتمدة منشورة.</p> : <div className="mt-3 grid gap-2 sm:grid-cols-2">{gradeRecords.map((grade, index) => <article key={index} className="rounded-xl bg-[var(--background)] p-3"><p className="font-semibold">{grade.assessment.subject} — {grade.assessment.title}</p><p className="mt-1 text-sm">{grade.score} / {grade.assessment.maxScore}</p></article>)}</div>}
          </section>
        )}
        <section className="mt-5 rounded-2xl border border-[var(--border)] bg-white p-5">
          <h2 className="text-xl font-bold">تاريخ الملف</h2>
          {student.history.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد أحداث مسجلة.</p> : <ol className="mt-3 grid gap-3">{student.history.map((event, index) => <li key={index} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] pb-3"><span>{actionLabels[event.action] ?? event.action}</span><time className="text-sm text-[var(--muted)]">{event.createdAt.toLocaleString("ar")}</time></li>)}</ol>}
        </section>
      </div>
    </main>
  );
}

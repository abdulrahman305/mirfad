import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { getAttendanceReport, getGradeReport } from "@/lib/reports";
import { prisma } from "@/lib/prisma";
import { getAccessibleClassIds } from "@/lib/class-scope";

export const metadata: Metadata = {
  title: "التقارير | مِرفاد",
  robots: { index: false, follow: false }
};

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default async function ReportsPage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string; from?: string; to?: string; classGroupId?: string }>;
}) {
  const query = await searchParams;
  const institutionId = query.institutionId;
  if (!institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  if (!hasInstitutionPermission(context.role, "reports:read")) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض التقارير.</p></main>;
  }

  const today = new Date();
  const defaultTo = dateKey(today);
  const defaultFrom = dateKey(new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000));
  const from = query.from ?? defaultFrom;
  const to = query.to ?? defaultTo;
  const classGroupId = query.classGroupId || undefined;
  const accessibleClassIds = await getAccessibleClassIds(context);
  const canReadGrades = hasInstitutionPermission(context.role, "grades:read");
  const [attendance, grades, classes] = await Promise.all([
    getAttendanceReport(context, { from, to, classGroupId }),
    canReadGrades ? getGradeReport(context) : Promise.resolve(null),
    prisma.classGroup.findMany({
      where: {
        institutionId: context.institutionId,
        ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
      },
      orderBy: [{ academicYear: "desc" }, { name: "asc" }],
      select: { id: true, name: true }
    })
  ]);
  const canExport = hasInstitutionPermission(context.role, "reports:export");
  const attendanceCsv = new URLSearchParams({ from, to, format: "csv" });
  if (classGroupId) attendanceCsv.set("classGroupId", classGroupId);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">التقارير التشغيلية</h1>
          <p className="mt-2 text-[var(--muted)]">تعرض التقارير المعلومات التي تسمح بها صلاحيات حسابك داخل المؤسسة.</p>
        </header>

        <form method="get" className="grid gap-3 rounded-2xl border border-[var(--border)] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="institutionId" value={context.institutionId} />
          <label className="grid gap-2 text-sm font-semibold">من تاريخ<input required type="date" name="from" defaultValue={from} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" /></label>
          <label className="grid gap-2 text-sm font-semibold">إلى تاريخ<input required type="date" name="to" defaultValue={to} className="rounded-xl border border-[var(--border)] px-3 py-2.5" dir="ltr" /></label>
          <label className="grid gap-2 text-sm font-semibold">الفصل (اختياري)<select name="classGroupId" defaultValue={classGroupId ?? ""} className="rounded-xl border border-[var(--border)] px-3 py-2.5"><option value="">كل الفصول</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <button className="self-end rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white">تحديث التقرير</button>
          {canExport && <a href={`/api/v1/institutions/${encodeURIComponent(context.institutionId)}/reports/attendance?${attendanceCsv}`} className="self-end rounded-xl border border-[var(--brand)] px-4 py-2.5 text-center font-semibold text-[var(--brand)]">تنزيل حضور CSV</a>}
        </form>

        <section className="mt-6 rounded-2xl border border-[var(--border)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">ملخص الحضور</h2><p className="mt-1 text-sm text-[var(--muted)]">{from} — {to} • {attendance.totalRecords} سجل</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="حاضر" value={attendance.totals.PRESENT} />
            <Metric label="غائب" value={attendance.totals.ABSENT} />
            <Metric label="متأخر" value={attendance.totals.LATE} />
            <Metric label="بعذر" value={attendance.totals.EXCUSED} />
          </div>
          <h3 className="mt-6 font-bold">غياب متكرر (٣ مرات فأكثر)</h3>
          {attendance.repeatedAbsences.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">لا توجد حالات غياب متكرر في هذه الفترة.</p> : (
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[500px] text-right text-sm"><thead><tr className="border-b"><th className="p-2">الطالب</th><th className="p-2">الرقم</th><th className="p-2">الفصل</th><th className="p-2">أيام الغياب</th></tr></thead><tbody>{attendance.repeatedAbsences.map((student) => <tr key={student.studentId} className="border-b border-[var(--border)]"><td className="p-2">{student.name}</td><td className="p-2" dir="ltr">{student.studentNumber}</td><td className="p-2">{student.className}</td><td className="p-2">{student.count}</td></tr>)}</tbody></table></div>
          )}
        </section>

        {grades && <section className="mt-6 rounded-2xl border border-[var(--border)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">الأداء الأكاديمي</h2><p className="mt-1 text-sm text-[var(--muted)]">{grades.publishedGradeCount} درجة معتمدة ضمن النتائج المنشورة</p></div>{canExport && <a href={`/api/v1/institutions/${encodeURIComponent(context.institutionId)}/reports/grades?format=csv`} className="rounded-xl border border-[var(--brand)] px-4 py-2.5 text-center font-semibold text-[var(--brand)]">تنزيل الدرجات CSV</a>}</div>
          {grades.classes.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد نتائج منشورة بعد.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[500px] text-right text-sm"><thead><tr className="border-b"><th className="p-2">الفصل</th><th className="p-2">المادة</th><th className="p-2">الدرجات المعتمدة</th><th className="p-2">المتوسط %</th></tr></thead><tbody>{grades.classes.map((group) => <tr key={`${group.classGroupId}-${group.subject}`} className="border-b border-[var(--border)]"><td className="p-2">{group.className}</td><td className="p-2">{group.subject}</td><td className="p-2">{group.gradeCount}</td><td className="p-2">{group.averagePercent}</td></tr>)}</tbody></table></div>}
          <h3 className="mt-6 font-bold">طلاب يحتاجون إلى مراجعة من الفريق</h3>
          <p className="mt-1 text-xs text-[var(--muted)]">المؤشر يتطلب نتيجتين منشورتين على الأقل ومتوسطاً دون 60٪؛ ليس تشخيصاً أو قراراً آلياً.</p>
          {grades.studentsNeedingReview.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">لا توجد حالات وفق هذا المؤشر.</p> : <ul className="mt-3 grid gap-2 sm:grid-cols-2">{grades.studentsNeedingReview.map((student) => <li key={student.studentId} className="rounded-xl bg-[var(--background)] p-3"><strong>{student.name}</strong><span className="ms-2 text-xs" dir="ltr">{student.studentNumber}</span><p className="mt-1 text-sm">{student.publishedAssessments} تقييمات • متوسط {student.averagePercent}%</p></li>)}</ul>}
        </section>}
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <article className="rounded-xl bg-[var(--background)] p-4"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value.toLocaleString("ar")}</p></article>;
}

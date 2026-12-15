import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { getAccessibleClassIds } from "@/lib/class-scope";
import { LogoutButton } from "../logout-button";

export const metadata: Metadata = {
  title: "مساحة العمل | مِرفاد",
  robots: { index: false, follow: false }
};

const roleLabels: Record<string, string> = {
  OWNER: "مالك المؤسسة",
  ADMIN: "مدير",
  SCHOOL_LEADER: "قيادة مدرسية",
  TEACHER: "معلم",
  STAFF: "موظف",
  PARENT: "ولي أمر",
  STUDENT: "طالب"
};

export default async function WorkspacePage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");

  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");

  if (
    !hasInstitutionPermission(context.role, "students:read") &&
    !hasInstitutionPermission(context.role, "attendance:read")
  ) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض مؤشرات المؤسسة.</p></main>;
  }

  const accessibleClassIds = await getAccessibleClassIds(context);
  const classScope = accessibleClassIds === null ? {} : { classGroupId: { in: accessibleClassIds } };

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [institution, user, activeStudents, classCount, markedCount, absentCount, lateCount] =
    await Promise.all([
      prisma.institution.findUnique({
        where: { id: context.institutionId },
        select: { name: true }
      }),
      prisma.user.findUnique({
        where: { id: context.userId },
        select: { name: true, email: true }
      }),
      prisma.student.count({
        where: { institutionId: context.institutionId, status: "ACTIVE", ...classScope }
      }),
      prisma.classGroup.count({
        where: {
          institutionId: context.institutionId,
          ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
        }
      }),
      prisma.attendanceRecord.count({
        where: { institutionId: context.institutionId, date: today, ...(accessibleClassIds === null ? {} : { student: { classGroupId: { in: accessibleClassIds } } }) }
      }),
      prisma.attendanceRecord.count({
        where: { institutionId: context.institutionId, date: today, status: "ABSENT", ...(accessibleClassIds === null ? {} : { student: { classGroupId: { in: accessibleClassIds } } }) }
      }),
      prisma.attendanceRecord.count({
        where: { institutionId: context.institutionId, date: today, status: "LATE", ...(accessibleClassIds === null ? {} : { student: { classGroupId: { in: accessibleClassIds } } }) }
      })
    ]);

  if (!institution || !user) redirect("/login");

  const unmarkedCount = Math.max(0, activeStudents - markedCount);
  const day = today.toISOString().slice(0, 10);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--brand)] text-xl font-bold text-white">م</span>
            <span>
              <span className="block text-xl font-bold">مِرفاد</span>
              <span className="block text-sm text-[var(--muted)]">{institution.name}</span>
            </span>
          </a>
          <div className="flex items-center gap-3">
            <a href={`/workspace/notifications?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-semibold">إشعاراتي</a>
            <div className="text-left">
              <p className="text-sm font-semibold">{user.name ?? user.email}</p>
              <p className="text-xs text-[var(--muted)]">{roleLabels[context.role]}</p>
            </div>
            <LogoutButton />
          </div>
        </header>

        <section className="py-9">
          <p className="text-sm font-semibold text-[var(--brand)]">نظرة تشغيلية • {day} UTC</p>
          <h1 className="mt-2 text-3xl font-bold">مرحباً {user.name ?? ""}</h1>
          <p className="mt-3 text-[var(--muted)]">مؤشرات محدثة من سجلات المؤسسة الفعلية.</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="مؤشرات المؤسسة">
          <Metric title="الطلاب النشطون" value={activeStudents} detail="من ملفات المؤسسة" />
          <Metric title="الفصول" value={classCount} detail="الفصول المسجلة" />
          <Metric title="رصد الحضور اليوم" value={markedCount} detail={`${unmarkedCount} طالباً دون تسجيل`} />
          <Metric title="غياب وتأخر اليوم" value={absentCount + lateCount} detail={`${absentCount} غياب • ${lateCount} تأخر`} />
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-2">
          <a href={`/workspace/students?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
            <h2 className="text-xl font-bold">إدارة الطلاب</h2>
            <p className="mt-2 leading-7 text-[var(--muted)]">ابحث في الملفات أو أنشئ فصلاً واستورد قائمة طلاب بعد مراجعة البيانات والتكرارات.</p>
            <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح سجلات الطلاب ←</span>
          </a>
          <a href={`/workspace/attendance?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
            <h2 className="text-xl font-bold">تسجيل الحضور</h2>
            <p className="mt-2 leading-7 text-[var(--muted)]">اعرض قائمة الفصل وسجل حالة كل طالب. تتطلب تصحيحات السجل صلاحية مستقلة.</p>
            <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح سجل الحضور ←</span>
          </a>
          <a href={`/workspace/grades?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
            <h2 className="text-xl font-bold">التقييمات والدرجات</h2>
            <p className="mt-2 leading-7 text-[var(--muted)]">أدخل درجات الفصل، راجعها، ثم اعتمد النتائج قبل نشرها.</p>
            <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح التقييمات ←</span>
          </a>
          {hasInstitutionPermission(context.role, "timetable:read") && (
            <a href={`/workspace/timetable?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
              <h2 className="text-xl font-bold">الجداول الدراسية</h2>
              <p className="mt-2 leading-7 text-[var(--muted)]">أنشئ جدولاً أسبوعياً مع فحص تعارض الفصول والمعلمين والغرف والتوفر.</p>
              <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح الجداول ←</span>
            </a>
          )}
          {hasInstitutionPermission(context.role, "reports:read") && (
            <a href={`/workspace/reports?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
              <h2 className="text-xl font-bold">التقارير التشغيلية</h2>
              <p className="mt-2 leading-7 text-[var(--muted)]">راجع الغياب المتكرر ومتوسطات النتائج المنشورة ونزّل تقارير CSV المصرح بها.</p>
              <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح التقارير ←</span>
            </a>
          )}
          {hasInstitutionPermission(context.role, "communications:draft") && (
            <a href={`/workspace/communications?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
              <h2 className="text-xl font-bold">التواصل الداخلي</h2>
              <p className="mt-2 leading-7 text-[var(--muted)]">صغ إشعارات داخلية واطلب تأكيد مخول قبل ظهورها في صندوق المستخدم.</p>
              <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح التواصل ←</span>
            </a>
          )}
          {hasInstitutionPermission(context.role, "reports:read") && (
            <a href={`/workspace/operations?institutionId=${encodeURIComponent(context.institutionId)}`} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:shadow-md">
              <h2 className="text-xl font-bold">مساعد العمليات</h2>
              <p className="mt-2 leading-7 text-[var(--muted)]">حلل الحضور والمهام المتبقية والنتائج المنشورة، مع إظهار مصدر كل نتيجة.</p>
              <span className="mt-4 inline-block font-semibold text-[var(--brand)]">فتح المساعد ←</span>
            </a>
          )}
        </section>
      </div>
    </main>
  );
}

function Metric({ title, value, detail }: { title: string; value: number; detail: string }) {
  return (
    <article className="rounded-2xl border border-[var(--border)] bg-white p-5">
      <h2 className="text-sm font-semibold text-[var(--muted)]">{title}</h2>
      <p className="mt-3 text-3xl font-bold tabular-nums">{value.toLocaleString("ar")}</p>
      <p className="mt-2 text-sm text-[var(--muted)]">{detail}</p>
    </article>
  );
}

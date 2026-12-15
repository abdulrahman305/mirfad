import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { listTimetablePlans } from "@/lib/timetable";
import { getAccessibleClassIds } from "@/lib/class-scope";
import { TimetableWorkspace } from "./timetable-workspace";

export const metadata: Metadata = {
  title: "الجداول الدراسية | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function TimetablePage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");

  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  const canRead = hasInstitutionPermission(context.role, "timetable:read");
  if (!canRead) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض الجداول.</p></main>;
  }

  const accessibleClassIds = await getAccessibleClassIds(context);
  const [plans, classes, teacherMemberships] = await Promise.all([
    listTimetablePlans(context),
    prisma.classGroup.findMany({
      where: {
        institutionId: context.institutionId,
        ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
      },
      orderBy: [{ academicYear: "desc" }, { name: "asc" }],
      select: { id: true, name: true, academicYear: true }
    }),
    prisma.membership.findMany({
      where: {
        institutionId: context.institutionId,
        role: { in: ["TEACHER", "SCHOOL_LEADER", "ADMIN", "OWNER"] },
        ...(context.role === "TEACHER" ? { userId: context.userId } : {})
      },
      orderBy: { user: { name: "asc" } },
      select: { userId: true, user: { select: { name: true } } }
    })
  ]);
  const teachers = teacherMemberships.map((item) => ({
    userId: item.userId,
    name: item.user.name ?? item.userId
  }));

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">الجداول الدراسية</h1>
          <p className="mt-2 text-[var(--muted)]">أنشئ خطة أسبوعية، راجع تعارضات المعلمين والفصول والغرف، ثم انشرها بعد المراجعة.</p>
        </header>
        <TimetableWorkspace
          institutionId={context.institutionId}
          classes={classes}
          teachers={teachers}
          initialPlans={plans}
          canManage={hasInstitutionPermission(context.role, "timetable:manage")}
        />
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { getAccessibleClassIds } from "@/lib/class-scope";
import { AttendanceRecorder } from "./attendance-recorder";

export const metadata: Metadata = {
  title: "الحضور والغياب | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function AttendancePage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string; classGroupId?: string }>;
}) {
  const params = await searchParams;
  if (!params.institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(params.institutionId);
  if (!context) redirect("/login");

  if (!hasInstitutionPermission(context.role, "attendance:read")) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض سجلات الحضور.</p></main>;
  }

  const accessibleClassIds = await getAccessibleClassIds(context);
  const [institution, classes] = await Promise.all([
    prisma.institution.findUnique({
      where: { id: context.institutionId },
      select: { name: true }
    }),
    prisma.classGroup.findMany({
      where: {
        institutionId: context.institutionId,
        ...(accessibleClassIds === null ? {} : { id: { in: accessibleClassIds } })
      },
      orderBy: [{ academicYear: "desc" }, { name: "asc" }],
      select: { id: true, name: true, academicYear: true }
    })
  ]);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="border-b border-[var(--border)] pb-5">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← مساحة العمل</a>
          <h1 className="mt-3 text-3xl font-bold">الحضور والغياب</h1>
          <p className="mt-1 text-[var(--muted)]">{institution?.name}</p>
        </header>
        {classes.length === 0 ? (
          <p className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-6 text-[var(--muted)]">أنشئ فصلاً وأضف الطلاب قبل تسجيل الحضور.</p>
        ) : (
          <AttendanceRecorder
            institutionId={context.institutionId}
            classes={classes}
            initialClassId={params.classGroupId}
            canRecord={hasInstitutionPermission(context.role, "attendance:record")}
            canCorrect={hasInstitutionPermission(context.role, "attendance:correct")}
          />
        )}
      </div>
    </main>
  );
}

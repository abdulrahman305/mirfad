import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { listAssessments } from "@/lib/grades";
import { prisma } from "@/lib/prisma";
import { getAccessibleClassIds } from "@/lib/class-scope";
import { GradeWorkspace } from "./grade-workspace";

export const metadata: Metadata = {
  title: "التقييمات والدرجات | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function GradesPage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");

  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  const canRead = hasInstitutionPermission(context.role, "grades:read");
  if (!canRead) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض التقييمات.</p></main>;
  }

  const accessibleClassIds = await getAccessibleClassIds(context);
  const [assessments, classes] = await Promise.all([
    listAssessments(context),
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
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">التقييمات والدرجات</h1>
          <p className="mt-2 text-[var(--muted)]">أنشئ التقييمات، أدخل درجات الفصل، ثم اعتمد النتائج قبل نشرها.</p>
        </header>
        <GradeWorkspace
          institutionId={context.institutionId}
          classes={classes}
          assessments={assessments}
          canEnter={hasInstitutionPermission(context.role, "grades:enter")}
          canApprove={hasInstitutionPermission(context.role, "grades:approve")}
        />
      </div>
    </main>
  );
}

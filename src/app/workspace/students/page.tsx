import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { searchStudents } from "@/lib/students";
import { prisma } from "@/lib/prisma";
import { getAccessibleClassIds } from "@/lib/class-scope";
import { StudentActions } from "./student-actions";
import { StudentList } from "./student-list";

export const metadata: Metadata = {
  title: "إدارة الطلاب | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function StudentsPage({
  searchParams
}: {
  searchParams: Promise<{
    institutionId?: string;
    q?: string;
    classGroupId?: string;
    cursor?: string;
  }>;
}) {
  const params = await searchParams;
  if (!params.institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(params.institutionId);
  if (!context) redirect("/login");

  if (!hasInstitutionPermission(context.role, "students:read")) {
    return <AccessDenied />;
  }

  const accessibleClassIds = await getAccessibleClassIds(context);
  const [institution, classes, result] = await Promise.all([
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
    }),
    searchStudents(context, {
      query: params.q,
      classGroupId: params.classGroupId,
      limit: 50,
      cursor: params.cursor
    })
  ]);
  const canManage = hasInstitutionPermission(context.role, "students:manage");

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← مساحة العمل</a>
            <h1 className="mt-3 text-3xl font-bold">إدارة الطلاب</h1>
            <p className="mt-1 text-[var(--muted)]">{institution?.name}</p>
          </div>
        </header>

        {canManage && (
          <div className="mt-7">
            <StudentActions institutionId={context.institutionId} classes={classes} canManage={canManage} />
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-[var(--border)] bg-white p-5">
          <form method="get" className="grid gap-3 sm:grid-cols-[1fr_220px_auto]">
            <input type="hidden" name="institutionId" value={context.institutionId} />
            <label className="grid gap-2 text-sm font-semibold">
              البحث
              <input name="q" defaultValue={params.q} placeholder="الاسم أو رقم الطالب" className="rounded-xl border border-[var(--border)] px-4 py-3" />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              الفصل
              <select name="classGroupId" defaultValue={params.classGroupId ?? ""} className="rounded-xl border border-[var(--border)] px-4 py-3">
                <option value="">كل الفصول</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.academicYear}</option>)}
              </select>
            </label>
            <button className="self-end rounded-xl bg-[var(--brand)] px-5 py-3 font-semibold text-white">بحث</button>
          </form>
        </section>

        <div className="mt-5">
          <StudentList
            institutionId={context.institutionId}
            students={result.students}
            classes={classes}
            canManage={canManage}
            nextCursor={result.nextCursor}
            query={params.q ?? ""}
            classGroupId={params.classGroupId ?? ""}
          />
        </div>
      </div>
    </main>
  );
}

function AccessDenied() {
  return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض سجلات الطلاب.</p></main>;
}

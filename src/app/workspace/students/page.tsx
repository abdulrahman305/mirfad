import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { searchStudents } from "@/lib/students";
import { prisma } from "@/lib/prisma";
import { StudentActions } from "./student-actions";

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

  const [institution, classes, result] = await Promise.all([
    prisma.institution.findUnique({
      where: { id: context.institutionId },
      select: { name: true }
    }),
    prisma.classGroup.findMany({
      where: { institutionId: context.institutionId },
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

        <section className="mt-5 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
          <div className="border-b border-[var(--border)] p-5">
            <h2 className="font-bold">النتائج ({result.students.length})</h2>
          </div>
          {result.students.length === 0 ? (
            <p className="p-8 text-center text-[var(--muted)]">لا توجد سجلات تطابق البحث.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-right text-sm">
                <thead className="bg-[var(--background)] text-[var(--muted)]">
                  <tr><th className="p-4">رقم الطالب</th><th className="p-4">الاسم</th><th className="p-4">الفصل</th><th className="p-4">الحالة</th></tr>
                </thead>
                <tbody>
                  {result.students.map((student) => (
                    <tr key={student.id} className="border-t border-[var(--border)]">
                      <td className="p-4 font-medium" dir="ltr">{student.studentNumber}</td>
                      <td className="p-4">{student.firstName} {student.lastName}</td>
                      <td className="p-4">{student.classGroup?.name ?? "غير مسند"}</td>
                      <td className="p-4">{student.status === "ACTIVE" ? "نشط" : "غير نشط"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.nextCursor && (
            <a href={`?institutionId=${encodeURIComponent(context.institutionId)}&q=${encodeURIComponent(params.q ?? "")}&classGroupId=${encodeURIComponent(params.classGroupId ?? "")}&cursor=${encodeURIComponent(result.nextCursor)}`} className="block border-t border-[var(--border)] p-4 text-center font-semibold text-[var(--brand)]">
              عرض الصفحة التالية
            </a>
          )}
        </section>
      </div>
    </main>
  );
}

function AccessDenied() {
  return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية عرض سجلات الطلاب.</p></main>;
}

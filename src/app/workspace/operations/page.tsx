import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { listTimetablePlans } from "@/lib/timetable";
import { OperationsAssistant } from "./operations-assistant";

export const metadata: Metadata = {
  title: "مساعد العمليات | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function OperationsPage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  const canRead = hasInstitutionPermission(context.role, "reports:read") ||
    hasInstitutionPermission(context.role, "timetable:read");
  if (!canRead) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية استخدام مهام المساعد.</p></main>;
  }
  const plans = hasInstitutionPermission(context.role, "timetable:read")
    ? await listTimetablePlans(context)
    : [];

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">مساعد العمليات</h1>
          <p className="mt-2 text-[var(--muted)]">نتائج مراجعة قابلة للتحقق، مبنية على بيانات مؤسستك وصلاحيات حسابك.</p>
        </header>
        <OperationsAssistant
          institutionId={context.institutionId}
          plans={plans.map(({ id, name, academicYear }) => ({ id, name, academicYear }))}
        />
      </div>
    </main>
  );
}

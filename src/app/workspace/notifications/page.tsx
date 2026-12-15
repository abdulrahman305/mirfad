import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { listNotifications } from "@/lib/communications";
import { NotificationCenter } from "./notification-center";

export const metadata: Metadata = {
  title: "إشعاراتي | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function NotificationsPage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  const { notifications } = await listNotifications(context);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">إشعاراتي</h1>
          <p className="mt-2 text-[var(--muted)]">الإشعارات الداخلية الموجهة إلى حسابك في هذه المؤسسة.</p>
        </header>
        <NotificationCenter institutionId={context.institutionId} initialNotifications={notifications} />
      </div>
    </main>
  );
}

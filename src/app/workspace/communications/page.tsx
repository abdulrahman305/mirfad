import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthenticatedInstitutionContext } from "@/lib/auth";
import { hasInstitutionPermission } from "@/lib/authorization";
import { listCommunicationRecipients, listMessageDrafts } from "@/lib/communications";
import { CommunicationsWorkspace } from "./communications-workspace";

export const metadata: Metadata = {
  title: "التواصل والإشعارات | مِرفاد",
  robots: { index: false, follow: false }
};

export default async function CommunicationsPage({
  searchParams
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { institutionId } = await searchParams;
  if (!institutionId) redirect("/login");
  const context = await getAuthenticatedInstitutionContext(institutionId);
  if (!context) redirect("/login");
  if (!hasInstitutionPermission(context.role, "communications:draft")) {
    return <main className="grid min-h-screen place-items-center p-6"><p role="alert" className="rounded-2xl border border-[var(--border)] bg-white p-6">لا تملك صلاحية إعداد الإشعارات.</p></main>;
  }

  const [recipients, drafts] = await Promise.all([
    listCommunicationRecipients(context),
    listMessageDrafts(context)
  ]);
  return (
    <main className="min-h-screen px-4 py-6 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7">
          <a href={`/workspace?institutionId=${encodeURIComponent(context.institutionId)}`} className="text-sm font-semibold text-[var(--brand)]">← العودة إلى مساحة العمل</a>
          <h1 className="mt-4 text-3xl font-bold">التواصل والإشعارات</h1>
          <p className="mt-2 text-[var(--muted)]">صغ إشعاراً داخلياً، ثم اطلب من مخول تأكيد إضافته إلى صندوق إشعارات المستخدم.</p>
        </header>
        <CommunicationsWorkspace
          institutionId={context.institutionId}
          recipients={recipients}
          drafts={drafts}
          canSend={hasInstitutionPermission(context.role, "communications:send")}
        />
      </div>
    </main>
  );
}

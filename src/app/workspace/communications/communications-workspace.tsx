"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Recipient = { userId: string; role: string; user: { name: string | null; email: string } };
type Draft = {
  id: string;
  recipientId: string;
  title: string;
  body: string;
  status: "DRAFT" | "SENT";
  createdAt: Date;
  sentAt: Date | null;
};

export function CommunicationsWorkspace({
  institutionId,
  recipients,
  drafts: initialDrafts,
  canSend
}: {
  institutionId: string;
  recipients: Recipient[];
  drafts: Draft[];
  canSend: boolean;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState(initialDrafts);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setBusyId("new");
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/communications/drafts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ المسودة.");
      setDrafts((current) => [{
        ...result.draft,
        createdAt: new Date(result.draft.createdAt),
        sentAt: result.draft.sentAt ? new Date(result.draft.sentAt) : null
      }, ...current]);
      form.reset();
      setMessage("تم حفظ المسودة. لا يتم إرسال رسائل خارج مِرفاد.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ المسودة.");
    } finally {
      setBusyId("");
    }
  }

  async function sendDraft(draft: Draft) {
    if (!canSend || !window.confirm("سيصل هذا النص إلى صندوق إشعارات المستخدم داخل مِرفاد. لا تُرسل هذه الخطوة بريداً أو رسالة خارجية. هل تؤكد؟")) return;
    setBusyId(draft.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/institutions/${encodeURIComponent(institutionId)}/communications/drafts/${encodeURIComponent(draft.id)}/send`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: true })
        }
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء الإشعار.");
      setDrafts((current) => current.map((item) => item.id === draft.id
        ? { ...item, status: "SENT", sentAt: new Date(result.sentAt) }
        : item
      ));
      setMessage("تمت إضافة الإشعار إلى صندوق المستخدم داخل مِرفاد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إرسال الإشعار.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={createDraft} className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">صياغة إشعار داخلي</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">يستطيع صاحب صلاحية الإرسال تأكيده. القناة المتاحة حالياً هي صندوق إشعارات مِرفاد فقط.</p>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-2 text-sm font-semibold">المستلم
            <select name="recipientId" required className="rounded-xl border border-[var(--border)] px-3 py-2.5">{recipients.map((recipient) => <option key={recipient.userId} value={recipient.userId}>{recipient.user.name || recipient.user.email} — {recipient.role}</option>)}</select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">العنوان<input name="title" required maxLength={160} className="rounded-xl border border-[var(--border)] px-3 py-2.5" /></label>
          <label className="grid gap-2 text-sm font-semibold">الرسالة<textarea name="body" required maxLength={4000} rows={4} className="rounded-xl border border-[var(--border)] px-3 py-2.5" /></label>
        </div>
        <button disabled={busyId !== "" || recipients.length === 0} className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">حفظ المسودة</button>
      </form>

      <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h2 className="text-lg font-bold">المسودات والإشعارات المنشأة</h2>
        {drafts.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد مسودات.</p> : (
          <div className="mt-4 grid gap-3">
            {drafts.map((draft) => {
              const recipient = recipients.find((item) => item.userId === draft.recipientId);
              return <article key={draft.id} className="rounded-xl border border-[var(--border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="font-bold">{draft.title}</h3><p className="mt-1 text-xs text-[var(--muted)]">إلى {recipient?.user.name || recipient?.user.email || "عضو المؤسسة"} • {draft.status === "SENT" ? "في صندوق مِرفاد" : "مسودة"}</p></div>
                  {draft.status === "DRAFT" && canSend && <button type="button" disabled={busyId !== ""} onClick={() => void sendDraft(draft)} className="rounded-lg border border-[var(--brand)] px-3 py-2 text-sm font-semibold text-[var(--brand)]">{busyId === draft.id ? "جارٍ التأكيد…" : "تأكيد وإضافة للإشعارات"}</button>}
                </div>
                <p className="mt-3 whitespace-pre-wrap leading-7">{draft.body}</p>
              </article>;
            })}
          </div>
        )}
      </section>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}
    </div>
  );
}

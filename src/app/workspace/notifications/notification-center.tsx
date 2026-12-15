"use client";

import { useState } from "react";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  readAt: Date | string | null;
  createdAt: Date | string;
};

export function NotificationCenter({
  institutionId,
  initialNotifications
}: {
  institutionId: string;
  initialNotifications: NotificationItem[];
}) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [error, setError] = useState("");

  async function markRead(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/v1/institutions/${encodeURIComponent(institutionId)}/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: id })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "تعذر تحديث الإشعار.");
      setNotifications((current) => current.map((item) =>
        item.id === id ? { ...item, readAt: new Date() } : item
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحديث الإشعار.");
    }
  }

  const unreadCount = notifications.filter((item) => item.readAt === null).length;
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-white p-5">
      <h2 className="text-lg font-bold">الإشعارات {unreadCount > 0 && <span className="text-sm font-normal text-[var(--brand)]">• {unreadCount} غير مقروء</span>}</h2>
      {notifications.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">لا توجد إشعارات.</p> : <div className="mt-4 grid gap-3">{notifications.map((item) => <article key={item.id} className={`rounded-xl border p-4 ${item.readAt ? "border-[var(--border)]" : "border-[var(--brand)] bg-[#e5f1ed]"}`}><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">{item.title}</h3><time className="text-xs text-[var(--muted)]">{new Date(item.createdAt).toLocaleString("ar")}</time></div>{!item.readAt && <button type="button" onClick={() => void markRead(item.id)} className="rounded-lg border px-3 py-2 text-sm">تحديد كمقروء</button>}</div><p className="mt-3 whitespace-pre-wrap leading-7">{item.body}</p></article>)}</div>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}

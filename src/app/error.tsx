"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 text-center">
        <h1 role="alert" className="text-2xl font-bold">تعذّر عرض الصفحة</h1>
        <p className="my-5">قد يكون الخلل مؤقتًا. حاول تحميل الصفحة مرة أخرى.</p>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <button type="button" onClick={reset} className="rounded-xl bg-[var(--brand)] px-5 py-3 font-bold text-white">
            إعادة المحاولة
          </button>
          <Link href="/" className="font-bold text-[var(--brand)] underline">الصفحة الرئيسية</Link>
        </div>
      </section>
    </main>
  );
}

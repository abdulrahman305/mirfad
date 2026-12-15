import Link from "next/link";

const areas = [
  { number: "01", title: "إدارة الطلاب", detail: "القبول والملفات والاستيراد الجماعي" },
  { number: "02", title: "الجداول الدراسية", detail: "إنشاء الجداول واكتشاف التعارضات" },
  { number: "03", title: "الحضور والغياب", detail: "رصد سريع ومتابعة الحالات المتكررة" },
  { number: "04", title: "الاختبارات والدرجات", detail: "إدخال جماعي وتحليلات الأداء" },
  { number: "05", title: "التواصل والإشعارات", detail: "مركز موحد للرسائل والمتابعة" },
  { number: "06", title: "التقارير والتحليلات", detail: "مؤشرات تشغيلية وتقارير قابلة للتصدير" }
];

export default function HomePage() {
  return (
    <main className="min-h-screen px-5 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
          <Link href="/" className="flex items-center gap-3" aria-label="مرفاد">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--brand)] text-xl font-bold text-white">م</span>
            <span>
              <span className="block text-xl font-bold">مِرفاد</span>
              <span className="block text-xs tracking-[0.18em] text-[var(--muted)]">MIRFAD</span>
            </span>
          </Link>
          <nav className="flex items-center gap-3" aria-label="الحساب">
            <Link href="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-[var(--brand)]">تسجيل الدخول</Link>
            <Link href="/register" className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-dark)]">إنشاء حساب</Link>
          </nav>
        </header>

        <section className="grid gap-12 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div>
            <p className="mb-5 inline-flex rounded-full bg-[#e5f1ed] px-4 py-2 text-sm font-semibold text-[var(--brand-dark)]">
              منصة التشغيل الذكي للمؤسسات التعليمية
            </p>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.35] tracking-tight sm:text-5xl lg:text-6xl">
              وقت أقل في الإجراءات،
              <span className="block text-[var(--brand)]">ومساحة أكبر للتعليم.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-9 text-[var(--muted)]">
              مِرفاد منصة تساعد المؤسسات التعليمية على إدارة أعمالها اليومية،
              وتبسيط المهام المتكررة، وتحويل العمليات المعقدة إلى خطوات واضحة.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="rounded-xl bg-[var(--brand)] px-6 py-3 font-semibold text-white transition hover:bg-[var(--brand-dark)]">
                ابدأ بحساب مؤسستك
              </Link>
              <a href="#modules" className="rounded-xl border border-[var(--border)] bg-white px-6 py-3 font-semibold">
                استكشف المنصة
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-[var(--border)] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-5">
              <div>
                <p className="text-sm text-[var(--muted)]">مساحة العمل</p>
                <h2 className="mt-1 text-xl font-bold">مؤشرات فعلية للمؤسسة</h2>
              </div>
              <span className="rounded-xl bg-[#e5f1ed] px-3 py-2 text-sm font-bold text-[var(--brand)]">M</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ["إدارة موحدة", "ملفات الطلاب والفصول"],
                ["حضور أسرع", "تسجيل جماعي للفصل"],
                ["بيانات دقيقة", "صلاحيات وسجل تغييرات"],
                ["هوية مستقلة", "بريد موثّق لكل حساب"]
              ].map(([title, detail]) => (
                <div key={title} className="rounded-2xl bg-[var(--background)] p-4">
                  <p className="font-semibold">{title}</p>
                  <p className="mt-2 text-sm text-[var(--muted)]">{detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 rounded-xl border border-dashed border-[var(--border)] p-4 text-sm leading-7 text-[var(--muted)]">
              سجّل الدخول لعرض مؤشرات مؤسستك. لا تُعرض هنا بيانات طلاب أو أرقام تجريبية.
            </p>
          </div>
        </section>

        <section id="modules" className="pb-20">
          <div className="mb-8">
            <p className="text-sm font-semibold text-[var(--brand)]">مجالات العمل</p>
            <h2 className="mt-2 text-3xl font-bold">منظومة واحدة لعمليات المؤسسة</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {areas.map((area) => (
              <article key={area.number} className="rounded-2xl border border-[var(--border)] bg-white p-6 transition hover:-translate-y-1 hover:shadow-md">
                <span className="text-sm font-bold text-[var(--brand)]">{area.number}</span>
                <h3 className="mt-5 text-xl font-bold">{area.title}</h3>
                <p className="mt-3 leading-7 text-[var(--muted)]">{area.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="border-t border-[var(--border)] py-6 text-sm text-[var(--muted)]">
          مِرفاد | MIRFAD — مشروع مفتوح للتطوير والمساهمة.
        </footer>
      </div>
    </main>
  );
}

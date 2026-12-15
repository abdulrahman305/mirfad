"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type AuthMode = "login" | "register" | "verify" | "forgot" | "reset" | "resend";
type InstitutionChoice = { id: string; name: string; slug: string; role: string };

const endpoint: Record<AuthMode, string> = {
  login: "/api/v1/auth/login",
  register: "/api/v1/auth/register",
  verify: "/api/v1/auth/verify-email",
  forgot: "/api/v1/auth/forgot-password",
  reset: "/api/v1/auth/reset-password",
  resend: "/api/v1/auth/resend-verification"
};

const labels: Record<AuthMode, { title: string; submit: string }> = {
  login: { title: "تسجيل الدخول", submit: "دخول إلى مِرفاد" },
  register: { title: "إنشاء حساب مِرفاد", submit: "إنشاء الحساب" },
  verify: { title: "تأكيد البريد الإلكتروني", submit: "تأكيد البريد" },
  forgot: { title: "استعادة كلمة المرور", submit: "إرسال تعليمات الاستعادة" },
  reset: { title: "تعيين كلمة مرور جديدة", submit: "حفظ كلمة المرور" },
  resend: { title: "إعادة إرسال التأكيد", submit: "إرسال رابط التأكيد" }
};

export function AuthForm({ mode, token = "" }: { mode: AuthMode; token?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [institutions, setInstitutions] = useState<InstitutionChoice[]>([]);
  const [institutionId, setInstitutionId] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const payload: Record<string, FormDataEntryValue | string> =
      mode === "verify" ? { token } :
      mode === "reset" ? { token, password: values.password ?? "" } :
      { ...values };

    if (mode === "login" && institutionId) payload.institutionId = institutionId;

    try {
      const response = await fetch(endpoint[mode], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));

      if (response.status === 409 && result.selectInstitution) {
        setInstitutions(result.institutions ?? []);
        setMessage("اختر المؤسسة التي تريد الدخول إليها.");
        return;
      }
      if (!response.ok) {
        setError(result.error ?? "تعذر إكمال الطلب. حاول مرة أخرى.");
        return;
      }
      if (mode === "login" && result.institution?.id) {
        window.location.assign(`/workspace?institutionId=${encodeURIComponent(result.institution.id)}`);
        return;
      }
      setMessage(result.message ?? "تم إكمال الطلب.");
    } catch {
      setError("تعذر الاتصال بالخدمة. تحقق من اتصالك وحاول مجدداً.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-[var(--border)] bg-white p-6 shadow-sm sm:p-9">
        <Link href="/" className="mb-8 inline-flex items-center gap-3" aria-label="العودة إلى مِرفاد">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--brand)] text-xl font-bold text-white">م</span>
          <span>
            <span className="block text-xl font-bold">مِرفاد</span>
            <span className="block text-xs tracking-[0.18em] text-[var(--muted)]">MIRFAD</span>
          </span>
        </Link>

        <h1 className="text-2xl font-bold">{labels[mode].title}</h1>
        <p className="mt-2 leading-7 text-[var(--muted)]">
          {mode === "register" && "أنشئ هوية مستقلة في مِرفاد، ثم أكّد بريدك الإلكتروني قبل تسجيل الدخول."}
          {mode === "login" && "استخدم بريدك الإلكتروني الموثّق وكلمة المرور الخاصة بحساب مِرفاد."}
          {mode === "verify" && "أكد ملكيتك للبريد الإلكتروني لبدء استخدام حسابك."}
          {mode === "forgot" && "أدخل بريد حسابك. سنرسل رابطاً آمناً إذا كان الحساب مؤهلاً."}
          {mode === "reset" && "اختر كلمة مرور جديدة لا تقل عن 12 حرفاً."}
          {mode === "resend" && "أدخل البريد الذي استخدمته لإنشاء الحساب. لا نكشف حالة الحساب."}
        </p>

        <form className="mt-7 grid gap-4" onSubmit={submit}>
          {mode === "register" && <>
            <label className="grid gap-2 text-sm font-semibold">
              اسمك
              <input name="name" required maxLength={100} autoComplete="name" className="rounded-xl border border-[var(--border)] px-4 py-3" />
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              اسم المؤسسة التعليمية
              <input name="institutionName" required maxLength={160} autoComplete="organization" className="rounded-xl border border-[var(--border)] px-4 py-3" />
            </label>
          </>}

          {(mode === "register" || mode === "login" || mode === "forgot" || mode === "resend") && (
            <label className="grid gap-2 text-sm font-semibold">
              البريد الإلكتروني
              <input name="email" type="email" required maxLength={320} autoComplete="email" dir="ltr" className="rounded-xl border border-[var(--border)] px-4 py-3 text-left" />
            </label>
          )}

          {(mode === "register" || mode === "login" || mode === "reset") && (
            <label className="grid gap-2 text-sm font-semibold">
              {mode === "reset" ? "كلمة المرور الجديدة" : "كلمة المرور"}
              <input name="password" type="password" required minLength={mode === "login" ? 1 : 12} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} dir="ltr" className="rounded-xl border border-[var(--border)] px-4 py-3 text-left" />
            </label>
          )}

          {mode === "login" && institutions.length > 0 && (
            <label className="grid gap-2 text-sm font-semibold">
              المؤسسة
              <select required value={institutionId} onChange={(event) => setInstitutionId(event.target.value)} className="rounded-xl border border-[var(--border)] px-4 py-3">
                <option value="">اختر المؤسسة</option>
                {institutions.map((institution) => (
                  <option key={institution.id} value={institution.id}>{institution.name}</option>
                ))}
              </select>
            </label>
          )}

          {(mode === "verify" || mode === "reset") && !token && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              الرابط غير صالح أو منتهي. اطلب رابطاً جديداً من صفحة الحساب.
            </p>
          )}

          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#e5f1ed] p-3 text-sm text-[var(--brand-dark)]">{message}</p>}

          <button
            type="submit"
            disabled={busy || ((mode === "verify" || mode === "reset") && !token)}
            className="mt-2 rounded-xl bg-[var(--brand)] px-5 py-3 font-semibold text-white transition hover:bg-[var(--brand-dark)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "جارٍ التنفيذ…" : labels[mode].submit}
          </button>
        </form>

        <nav className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[var(--brand)]" aria-label="روابط الحساب">
          {mode !== "login" && <a href="/login" className="underline">تسجيل الدخول</a>}
          {mode !== "register" && <a href="/register" className="underline">إنشاء حساب</a>}
          {mode === "login" && <a href="/forgot-password" className="underline">نسيت كلمة المرور؟</a>}
          {mode === "login" && <a href="/resend-verification" className="underline">إعادة إرسال تأكيد البريد</a>}
        </nav>
      </section>
    </main>
  );
}

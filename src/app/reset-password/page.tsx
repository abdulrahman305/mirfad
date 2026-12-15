import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = { title: "تغيير كلمة المرور | مِرفاد", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return <AuthForm mode="reset" token={token} />;
}

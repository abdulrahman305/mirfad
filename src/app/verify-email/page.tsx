import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = { title: "تأكيد البريد | مِرفاد", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function VerifyEmailPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return <AuthForm mode="verify" token={token} />;
}

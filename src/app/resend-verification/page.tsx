import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = {
  title: "إعادة تأكيد البريد | مِرفاد",
  robots: { index: false, follow: false },
  referrer: "no-referrer"
};

export default function ResendVerificationPage() {
  return <AuthForm mode="resend" />;
}

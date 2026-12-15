import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = { title: "استعادة كلمة المرور | مِرفاد", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot" />;
}

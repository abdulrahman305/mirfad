import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = { title: "تسجيل الدخول | مِرفاد", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}

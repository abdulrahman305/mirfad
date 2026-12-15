import type { Metadata } from "next";
import { AuthForm } from "../auth-forms";

export const metadata: Metadata = { title: "إنشاء حساب | مِرفاد", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}

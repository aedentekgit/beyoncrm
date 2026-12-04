import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { requestReset } from "../actions";

export const metadata = { title: "Reset your password" };

export default function Forgot() {
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Reset your password</h1>
      <p className="text-muted mt-1.5 mb-8">Enter the email you signed up with and we&rsquo;ll send you a link to choose a new password.</p>
      <AuthForm action={requestReset} submit="Send reset link"
        fields={[{ name: "email", label: "Work email", type: "email", autoComplete: "email", placeholder: "you@company.com" }]} />
      <p className="mt-6 text-sm text-muted">Remembered it? <Link href="/login" className="text-ink font-medium underline underline-offset-4">Back to sign in</Link></p>
    </>
  );
}

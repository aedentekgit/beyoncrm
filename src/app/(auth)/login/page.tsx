import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { Notice } from "@/components/ui";
import { login } from "../actions";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Welcome back</h1>
      <p className="text-muted mt-1.5 mb-8">Sign in to build and manage your CRMs.</p>
      {reset && <div className="mb-6"><Notice tone="mint">Your password was changed and every other session was signed out. Sign in with the new password.</Notice></div>}
      <AuthForm action={login} next={next} submit="Sign in"
        fields={[
          { name: "email", label: "Work email", type: "email", autoComplete: "email", placeholder: "you@company.com" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
        aside={<div className="text-right -mt-1"><Link href="/forgot" className="text-[13px] text-muted hover:text-ink underline underline-offset-4">Forgot password?</Link></div>} />
      <p className="mt-6 text-sm text-muted">New to BeyonCRM? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-ink font-medium underline underline-offset-4">Create an account</Link></p>
    </>
  );
}

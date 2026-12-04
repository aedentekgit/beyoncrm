import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signup } from "../actions";

export const metadata = { title: "Create your account" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Build your CRM</h1>
      <p className="text-muted mt-1.5 mb-8">Free to start. No card needed.</p>
      <AuthForm action={signup} next={next} submit="Create account" fields={[
        { name: "name", label: "Your name", autoComplete: "name", placeholder: "Priya Sharma" },
        { name: "email", label: "Work email", type: "email", autoComplete: "email", placeholder: "you@company.com" },
        { name: "password", label: "Password", type: "password", autoComplete: "new-password", placeholder: "At least 10 characters" },
      ]} />
      <p className="text-sm text-muted mt-6">Already have an account? <Link href="/login" className="text-brand font-medium">Sign in</Link></p>
    </>
  );
}

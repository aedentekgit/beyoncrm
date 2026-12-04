import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { peekToken } from "@/lib/auth";
import { resetPassword } from "../actions";

export const metadata = { title: "Choose a new password" };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const user = peekToken(token, "reset");
  if (!user) {
    return (
      <>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em]">This link has expired</h1>
        <p className="text-muted mt-1.5 mb-8">Reset links work once and last 1 hour. Ask for a new one and use the newest email.</p>
        <Link href="/forgot" className="text-ink font-medium underline underline-offset-4">Send a new reset link</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Choose a new password</h1>
      <p className="text-muted mt-1.5 mb-8">For <span className="text-ink-2 font-medium">{user.email}</span>. You&rsquo;ll be signed out on every device.</p>
      <AuthForm action={resetPassword} submit="Save new password" hidden={{ token }}
        fields={[
          { name: "password", label: "New password", type: "password", autoComplete: "new-password", placeholder: "At least 10 characters", minLength: 10 },
          { name: "confirm", label: "Type it again", type: "password", autoComplete: "new-password", minLength: 10 },
        ]} />
    </>
  );
}

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { consumeToken } from "@/lib/auth";
import { mutate } from "@/lib/db";
import { audit } from "@/lib/audit";

export const metadata = { title: "Confirm your email" };
export const dynamic = "force-dynamic";

export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const userId = await consumeToken(token, "verify");
  const email = userId
    ? await mutate((db) => {
        const u = db.users.find((x) => x.id === userId);
        if (u) u.emailVerified = true;
        return u?.email;
      })
    : undefined;
  if (email) await audit(null, email, "email.verified");

  return email ? (
    <>
      <CheckCircle2 className="size-9 text-mint mb-4" />
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Email confirmed</h1>
      <p className="text-muted mt-1.5 mb-8">Thanks. <span className="text-ink-2 font-medium">{email}</span> is verified.</p>
      <Link href="/app" className="text-ink font-medium underline underline-offset-4">Go to your CRMs</Link>
    </>
  ) : (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">This link has expired</h1>
      <p className="text-muted mt-1.5 mb-8">Verification links last 24 hours and work once. Sign in and send a new one from the banner at the top.</p>
      <Link href="/app" className="text-ink font-medium underline underline-offset-4">Go to your CRMs</Link>
    </>
  );
}

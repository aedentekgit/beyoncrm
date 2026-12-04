import { AuthForm } from "@/components/auth-form";
import { verifyMfa } from "../../actions";

export const metadata = { title: "Two-factor check" };

export default async function Mfa({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Two-factor check</h1>
      <p className="text-muted mt-1.5 mb-8">Enter the 6-digit code from your authenticator app.</p>
      <AuthForm action={verifyMfa} next={next} submit="Verify" fields={[{ name: "code", label: "Code", inputMode: "numeric", autoComplete: "one-time-code", placeholder: "123 456" }]} />
    </>
  );
}

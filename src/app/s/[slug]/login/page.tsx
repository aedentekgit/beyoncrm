import { AuthForm } from "@/components/auth-form";
import { CrmMark, logoUrl } from "@/components/crm-mark";
import { login } from "@/app/(auth)/actions";
import { resolveCrm } from "@/lib/runtime";

export default async function RuntimeLogin({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ next?: string; expired?: string }> }) {
  const { slug } = await params;
  const { next, expired } = await searchParams;
  const { crm, base } = await resolveCrm(slug);
  return (
    <div className="min-h-screen grid place-items-center bg-paper px-4">
      <div className="w-full max-w-[380px]">
        <div className="flex items-center gap-2.5 mb-8">
          <CrmMark name={crm?.name ?? "BeyonCRM"} color={crm?.color ?? "#0b0d12"} src={crm ? logoUrl(crm, base) : undefined} className="size-9 rounded-xl" />
          <span className="font-semibold text-lg tracking-tight">{crm?.name ?? "BeyonCRM"}</span>
        </div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Sign in</h1>
        <p className="text-muted mt-1 mb-7">{expired ? "You were signed out after a period of inactivity." : "Use the email your team invited."}</p>
        <AuthForm action={login} next={next || base || "/"} submit="Sign in"
          fields={[
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
          ]}
          aside={<div className="text-right -mt-1"><a href="/forgot" className="text-[13px] text-muted hover:text-ink underline underline-offset-4">Forgot password?</a></div>} />
        <p className="text-[13px] text-faint mt-6">No account yet? <a className="text-brand" href={`/signup?next=${encodeURIComponent(base || "/")}`}>Create one</a> with your invited email.</p>
      </div>
    </div>
  );
}

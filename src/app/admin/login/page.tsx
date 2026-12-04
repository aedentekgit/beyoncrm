import { notFound, redirect } from "next/navigation";
import { Activity, KeyRound, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import { adminConfigured, adminTwoFactor, currentAdmin } from "@/lib/admin";
import { Logo } from "@/components/ui";
import { AdminLoginForm } from "@/components/admin-login-form";
import { adminFont } from "@/components/admin-font";
import { adminLogin } from "./actions";

export const metadata = { title: { absolute: "Admin sign-in · BeyonCRM" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const POINTS = [
  { icon: Users, title: "Every account in one place", text: "Users, CRMs and plans, with suspend, revoke and delete." },
  { icon: KeyRound, title: "Integrations and billing", text: "API keys for email, AI and Paddle, each with a connection test." },
  { icon: Activity, title: "A full activity trail", text: "Every sign-in and admin change is recorded." },
];

/** The owner's own sign-in. No sign-up link and no customer accounts: the login is set in .env.local. */
export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!adminConfigured()) notFound();
  const { next } = await searchParams;
  if (await currentAdmin()) redirect(next?.startsWith("/admin") ? next : "/admin");
  const twoFactor = adminTwoFactor();
  return (
    <div className={`${adminFont.className} antialiased relative min-h-screen overflow-hidden bg-[#0a1024] text-white`}>
      {/* Soft light behind the card; pure CSS so nothing extra loads. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[900px] rounded-full bg-[#3355ff]/20 blur-[120px]" />
        <div className="absolute bottom-[-200px] right-[-120px] h-[420px] w-[520px] rounded-full bg-[#7a5cff]/12 blur-[120px]" />
        <div className="absolute inset-0 opacity-[.35] [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <main className="relative min-h-screen grid place-items-center px-4 py-10">
        <div className="w-full max-w-[980px] grid lg:grid-cols-[1.05fr_1fr] rounded-[22px] border border-white/[.08] bg-white/[.03] shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl overflow-hidden">
          {/* Left: what this panel is. Hidden on small screens so the form comes first. */}
          <section className="hidden lg:flex flex-col justify-between gap-10 p-10 border-r border-white/[.07] bg-gradient-to-b from-[#3355ff]/[.10] to-transparent">
            <div className="flex items-center gap-2.5">
              <Logo dark className="!text-[21px]" />
              <span className="h-[22px] px-2 rounded-md bg-coral/90 text-white text-[10.5px] font-semibold uppercase tracking-[.08em] grid place-items-center">Admin</span>
            </div>
            <div>
              <h2 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.025em]">The control room<br />for your whole platform.</h2>
              <ul className="mt-8 space-y-5">
                {POINTS.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex gap-3.5">
                    <span className="size-9 shrink-0 rounded-[10px] grid place-items-center bg-white/[.06] border border-white/[.08] text-[#8ea2ff]"><Icon className="size-[18px]" /></span>
                    <span>
                      <span className="block text-[14.5px] font-medium text-white/90">{title}</span>
                      <span className="block text-[13.5px] text-white/50 mt-0.5">{text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="flex items-center gap-2 text-[12.5px] text-white/40"><ShieldCheck className="size-4 text-[#5fd39a]" /> Private to the product owner. Not linked from the customer app.</p>
          </section>

          {/* Right: the form. */}
          <section className="p-7 sm:p-10">
            <div className="flex items-center gap-2.5 mb-8 lg:hidden">
              <Logo dark className="!text-[21px]" />
              <span className="h-[22px] px-2 rounded-md bg-coral/90 text-white text-[10.5px] font-semibold uppercase tracking-[.08em] grid place-items-center">Admin</span>
            </div>
            <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Sign in</h1>
            <p className="text-white/50 mt-1.5 mb-7 text-[14.5px]">Use the admin email and password set on this server.</p>

            <AdminLoginForm action={adminLogin} next={next} twoFactor={twoFactor} />

            {!twoFactor && (
              <div className="mt-6 flex gap-3 rounded-xl border border-[#ffb45c]/25 bg-[#ffb45c]/[.07] px-3.5 py-3 text-[13px] leading-relaxed text-[#ffcf96]">
                <TriangleAlert className="size-4 shrink-0 mt-[3px] text-[#ffb45c]" />
                <p>
                  Two-factor is off. Run <code className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-[12px] text-[#ffe2bd] whitespace-nowrap">npm run admin:setup</code> on the server to turn it on.
                </p>
              </div>
            )}

            <details className="group mt-5 text-[13px] text-white/50">
              <summary className="cursor-pointer select-none list-none inline-flex items-center gap-1.5 hover:text-white/80">
                <span className="transition-transform group-open:rotate-90">›</span> Forgot the email or password?
              </summary>
              <p className="mt-2 pl-4 leading-relaxed">
                For safety the password is never stored, only a scrambled copy, so it can&apos;t be looked up. On the server, run{" "}
                <code className="rounded-md bg-white/[.07] px-1.5 py-0.5 font-mono text-[12px] text-white/75 whitespace-nowrap">npm run admin:setup</code>{" "}
                to set a new email and password, then restart the app.
              </p>
            </details>

            <p className="mt-8 pt-5 border-t border-white/[.07] text-[12px] text-white/35">5 wrong attempts lock sign-in for 15 minutes. Every sign-in is logged.</p>
          </section>
        </div>
      </main>
    </div>
  );
}

import Link from "next/link";
import { ExternalLink, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { adminTwoFactor, requireAdmin } from "@/lib/admin";
import { settingStatus } from "@/lib/config";
import { paymentProvider } from "@/lib/billing";
import { Logo } from "@/components/ui";
import { AdminNav } from "@/components/admin-nav";
import { AdminTopbar } from "@/components/admin-topbar";
import { adminFont } from "@/components/admin-font";
import { adminLogout } from "../login/actions";

export const metadata = {
  title: { template: "%s · Admin · BeyonCRM", default: "Admin · BeyonCRM" },
  robots: { index: false, follow: false },
};

/**
 * The product owner's console: a fixed ink sidebar grouped by job, and a cool light workspace.
 * It isn't linked from the app and has its own sign-in (/admin/login).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const twoFactor = adminTwoFactor();
  const missingKeys = (["RESEND_API_KEY", "TOTALUM_VCAAS_API_KEY"] as const)
    .filter((k) => !settingStatus(k).source).length + (paymentProvider() ? 0 : 1)
    + (settingStatus("GEMINI_API_KEY").source || settingStatus("ANTHROPIC_API_KEY").source ? 0 : 1);

  return (
    <div className={`${adminFont.className} min-h-screen bg-[#f4f6fa] text-[#0f1730] md:grid md:grid-cols-[256px_minmax(0,1fr)] antialiased`}>
      <aside className="bg-[linear-gradient(180deg,#121b38_0%,#0d1430_100%)] text-white md:sticky md:top-0 md:h-screen flex flex-col border-r border-black/20">
        <div className="h-14 md:h-16 px-5 flex items-center gap-2.5 shrink-0 border-b border-white/[.06]">
          <Logo dark className="!text-[21px]" />
          <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-[#b9c5ff] bg-[#3355ff]/20 ring-1 ring-inset ring-[#7d93ff]/30 rounded-md px-1.5 h-5 grid place-items-center">Admin</span>
        </div>
        <div className="px-3 md:px-4 py-3 md:pt-6 md:flex-1 md:overflow-y-auto">
          <AdminNav attention={missingKeys ? { "/integrations": missingKeys } : undefined} />
        </div>
        <div className="hidden md:block p-3">
          <div className="rounded-xl bg-white/[.04] ring-1 ring-inset ring-white/[.07] p-3">
            <div className="flex items-center gap-2.5">
              <span className="size-8 shrink-0 rounded-full bg-[#3355ff] text-white grid place-items-center text-[12.5px] font-semibold">{admin.email.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0">
                <div className="text-[13px] text-white truncate" title={admin.email}>{admin.email}</div>
                <div className="flex items-center gap-1 text-[11.5px]">
                  {twoFactor
                    ? <><ShieldCheck className="size-3.5 text-[#6ee7b7]" /><span className="text-[#9fb0cc]">Two-factor on</span></>
                    : <><ShieldAlert className="size-3.5 text-[#f5b544]" /><span className="text-[#f5d9a3]">Two-factor off</span></>}
                </div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-white/[.07] flex items-center justify-between text-[12.5px] text-[#8b96b8]">
              <Link href="/" target="_blank" className="inline-flex items-center gap-1 hover:text-white transition-colors">Open site <ExternalLink className="size-3" /></Link>
              <form action={adminLogout}>
                <button className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"><LogOut className="size-3.5" /> Sign out</button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <AdminTopbar email={admin.email} />
        {!twoFactor && (
          <div className="border-b border-[#f1d9a6] bg-[#fff7e6] text-[#6b4a00]">
            <div className="max-w-[1320px] mx-auto px-5 sm:px-8 xl:px-10 py-2.5 text-[13.5px] flex flex-wrap items-center gap-x-2 gap-y-1">
              <ShieldAlert className="size-4 shrink-0" />
              <span>Anyone with your admin password can open this console.</span>
              <span>Turn on two-factor: run <code className="font-mono text-[12.5px] bg-white/70 border border-[#f1d9a6] rounded px-1.5 py-0.5">npm run admin:setup</code></span>
            </div>
          </div>
        )}
        <main className="w-full max-w-[1320px] mx-auto px-5 sm:px-8 xl:px-10 py-8 sm:py-10">{children}</main>
        <form action={adminLogout} className="md:hidden px-5 pb-8">
          <button className="text-sm text-[#5b647a] inline-flex items-center gap-1.5"><LogOut className="size-4" /> Sign out of admin</button>
        </form>
      </div>
    </div>
  );
}

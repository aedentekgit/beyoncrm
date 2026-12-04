import { cookies } from "next/headers";
import { LogOut, ShieldAlert } from "lucide-react";
import { adminTwoFactor, requireAdmin } from "@/lib/admin";
import { settingStatus } from "@/lib/config";
import { paymentProvider } from "@/lib/billing";
import { ADMIN_RAIL_COOKIE, AdminShell } from "@/components/admin-sidebar";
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
    <AdminShell email={admin.email} twoFactor={twoFactor} attention={missingKeys ? { "/integrations": missingKeys } : undefined}
      initialCollapsed={(await cookies()).get(ADMIN_RAIL_COOKIE)?.value === "1"} logout={adminLogout}
      className={`${adminFont.className} min-h-screen bg-[#f4f6fa] text-[#0f1730] antialiased`}>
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
    </AdminShell>
  );
}

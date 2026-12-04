import { MailWarning } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { crmHref, crmsFor } from "@/lib/crm";
import { AppShell } from "@/components/app-shell";
import { ActionForm } from "@/components/form";
import { logout } from "../(auth)/actions";
import { resendVerification } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app");
  const crms = crmsFor(user).map((c) => ({ id: c.id, name: c.name, color: c.color, live: c.status === "live", href: crmHref(c, user) }));
  return (
    <AppShell user={{ name: user.name, email: user.email }} crms={crms} logout={logout}>
      {user.emailVerified === false && (
        <div className="page-w pt-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber/30 bg-amber-soft/70 px-3.5 py-2.5 text-[13.5px] text-[#6b4700]">
            <span className="size-8 shrink-0 rounded-lg bg-white/70 grid place-items-center"><MailWarning className="size-4" /></span>
            <span className="flex-1 min-w-[min(100%,240px)] leading-snug">
              <b className="font-semibold">Confirm your email.</b> <span className="max-sm:hidden">We sent a link to <span className="font-medium">{user.email}</span>.</span><span className="sm:hidden">Check your inbox for the link.</span>
            </span>
            <ActionForm action={resendVerification} submit="Resend link" variant="secondary" inline className="[&_button]:!h-8 [&_button]:!px-3 [&_button]:!text-[13px]" />
          </div>
        </div>
      )}
      {children}
    </AppShell>
  );
}

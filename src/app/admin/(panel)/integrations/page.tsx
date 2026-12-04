import { Bot, ChevronDown, Code2, CreditCard, ExternalLink, Lock, Mail, Trash2 } from "lucide-react";
import clsx from "clsx";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { SETTINGS, settingStatus, type SettingGroup } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import { appUrl } from "@/lib/mail";
import { ActionForm, Submit } from "@/components/form";
import { AdminHeader } from "@/components/admin-ui";
import { TestIntegration } from "@/components/test-integration";
import { removeSetting, saveIntegration, sendTestEmail, testIntegration } from "@/app/admin/actions";

export const metadata = { title: "Integrations" };

type Group = { id: SettingGroup; name: string; short: string; icon: React.ReactNode; tint: string; what: string; where: string; link?: string };

const SECTIONS: { title: string; sub: string; groups: Group[] }[] = [
  {
    title: "AI", sub: "Designs CRMs from a description and makes chat changes in the builder.",
    groups: [
      { id: "gemini", name: "Gemini", short: "Gemini", icon: <Bot />, tint: "bg-[#e8f0fe] text-[#1a73e8]", what: "Designs CRMs from a description, asks the quick questions and makes chat changes in the builder. When a Gemini key is saved, the builder uses Gemini instead of Claude.", where: "Google AI Studio › Get API key. It has a free tier.", link: "https://aistudio.google.com/app/apikey" },
      { id: "anthropic", name: "Claude", short: "Claude", icon: <Bot />, tint: "bg-[#f8ece6] text-[#c15f3c]", what: "The other AI choice for the builder. Used only when no Gemini key is saved.", where: "Claude Console › API keys (needs billing set up).", link: "https://console.anthropic.com/settings/keys" },
    ],
  },
  {
    title: "Email", sub: "Everything BeyonCRM sends to people's inboxes.",
    groups: [
      { id: "resend", name: "Resend", short: "Resend", icon: <Mail />, tint: "bg-[#f0f2f6] text-[#0f1730]", what: "Sends password resets, email confirmations, team invites and task alerts.", where: "resend.com › API keys. Verify your sending domain there too.", link: "https://resend.com/api-keys" },
    ],
  },
  {
    title: "Payments", sub: "Charges customers when they upgrade a CRM. Set up one of the two.",
    groups: [
      { id: "paddle", name: "Paddle", short: "Paddle", icon: <CreditCard />, tint: "bg-[#fff4dc] text-[#8a5a00]", what: "Takes payment as merchant of record: Paddle handles sales tax, GST and VAT and invoices the buyer. Plans switch on when Paddle confirms payment.", where: "Paddle › Developer tools › Authentication, and Catalog › Products for the price IDs. Use sandbox-vendors.paddle.com to test.", link: "https://vendors.paddle.com" },
      { id: "stripe", name: "Stripe", short: "Stripe", icon: <CreditCard />, tint: "bg-[#eef0ff] text-[#635bff]", what: "Only used when Paddle isn't set up. Leave empty if you use Paddle.", where: "Stripe Dashboard › Developers. Create a recurring price for each plan and a webhook for checkout and subscription events.", link: "https://dashboard.stripe.com/apikeys" },
    ],
  },
  {
    title: "App building", sub: "Builds Custom CRMs and Code Studio apps as complete hosted apps.",
    groups: [
      { id: "totalum", name: "Totalum", short: "Totalum", icon: <Code2 />, tint: "bg-[#e7f6ef] text-[#0f6b4e]", what: "Writes Custom CRMs and Code Studio apps (customer portals, quote builders…) as complete hosted apps.", where: "Your Totalum account › API keys." },
    ],
  },
];

export default async function Integrations() {
  const admin = await requireAdmin("/admin/integrations");
  const loc = adminLocale();
  const origin = await appUrl();
  const webhook = `${origin}/api/stripe/webhook`;
  const all = SECTIONS.flatMap((s) => s.groups);
  const connected = (id: SettingGroup) => !!settingStatus(SETTINGS.find((s) => s.group === id)!.key).source;
  const on = all.filter((g) => connected(g.id)).length;

  return (
    <>
      <AdminHeader eyebrow="Setup" title="Integrations"
        description={<>Connect the services BeyonCRM uses. Keys are stored encrypted, never shown in full again, and take effect immediately. A value set in the server&rsquo;s <code className="font-mono text-[13px]">.env</code> always wins and can&rsquo;t be edited here.</>} />

      {/* Summary: every service at a glance, each a jump link to its settings. */}
      <div className="rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="text-[14.5px] font-semibold">{on} of {all.length} connected</div>
          <div className="flex-1 min-w-[120px] max-w-[260px] h-1.5 rounded-full bg-[#eef1f6] overflow-hidden">
            <div className="h-full rounded-full bg-[#3355ff]" style={{ width: `${(on / all.length) * 100}%` }} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {all.map((g) => {
            const ok = connected(g.id);
            return (
              <a key={g.id} href={`#${g.id}`}
                className="group flex items-center gap-2.5 rounded-xl border border-[#e3e7ef] px-3 py-2.5 hover:border-[#c9d1ff] hover:bg-[#f7f8ff] transition-colors">
                <span className={clsx("size-8 shrink-0 rounded-lg grid place-items-center [&>svg]:size-4", g.tint)}>{g.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium truncate">{g.short}</span>
                  <span className={clsx("flex items-center gap-1.5 text-[12px]", ok ? "text-[#0f6b4e]" : "text-[#8a5a00]")}>
                    <span className={clsx("size-1.5 rounded-full", ok ? "bg-[#12a57a]" : "bg-[#f5b544]")} />{ok ? "Connected" : "Not set"}
                  </span>
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {SECTIONS.map((sec) => (
        <section key={sec.title} className="mt-10">
          <div className="mb-4">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{sec.title}</h2>
            <p className="text-[13.5px] text-[#5b647a] mt-0.5">{sec.sub}</p>
          </div>
          <div className="space-y-5">
            {sec.groups.map((g) => {
              const fields = SETTINGS.filter((s) => s.group === g.id).map((def) => ({ def, st: settingStatus(def.key) }));
              const main = fields[0].st;
              const saved = fields.filter(({ st }) => st.source === "saved");
              return (
                <article key={g.id} id={g.id} className="scroll-mt-24 rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
                  <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
                    {/* About the service */}
                    <div className="p-6 lg:border-r border-[#eef1f6] lg:bg-[#fbfcfd]">
                      <div className="flex items-center gap-3">
                        <span className={clsx("size-10 shrink-0 rounded-xl grid place-items-center [&>svg]:size-5", g.tint)}>{g.icon}</span>
                        <div className="min-w-0">
                          <h3 className="text-[15.5px] font-semibold leading-tight">{g.name}</h3>
                          <span className={clsx("mt-1 inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-[11.5px] font-medium",
                            main.source ? "bg-[#e7f6ef] text-[#0f6b4e]" : "bg-[#fff4dc] text-[#8a5a00]")}>
                            <span className={clsx("size-1.5 rounded-full", main.source ? "bg-[#12a57a]" : "bg-[#f5b544]")} />
                            {main.source === "env" ? "Connected (from .env)" : main.source ? "Connected" : "Not set"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-4 text-[13.5px] leading-relaxed text-[#3b455e]">{g.what}</p>
                      <div className="mt-4 text-[12.5px] leading-relaxed text-[#7a8399]">
                        <span className="block text-[11px] font-semibold uppercase tracking-[.08em] text-[#8a93a8] mb-1">Where to get it</span>
                        {g.where}
                      </div>
                      {g.link && (
                        <a href={g.link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#3355ff] hover:underline">
                          Open {g.short} <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </div>

                    {/* Settings */}
                    <div className="p-6 min-w-0">
                      <ActionForm action={saveIntegration.bind(null, g.id)} submit={`Save ${g.short}`} className="max-w-[640px]">
                        <div className="grid grid-cols-6 gap-x-3 gap-y-4">
                          {fields.map(({ def, st }) => (
                            <div key={def.key} className={def.key.includes("PRICE") ? "col-span-6 sm:col-span-2" : "col-span-6"}>
                              <label className="label flex items-center gap-1.5" htmlFor={def.key}>
                                {def.label}
                                {def.secret && <Lock className="size-3 text-faint" aria-label="Stored encrypted" />}
                                {st.source === "env" && <span className="ml-1 h-5 px-1.5 rounded-md bg-[#f0f2f6] text-[11px] font-medium text-[#5b647a] grid place-items-center">from .env</span>}
                              </label>
                              {st.source === "env" ? (
                                <div className="field !h-10 flex items-center font-mono text-[13px] text-muted bg-paper truncate">{st.preview}</div>
                              ) : (
                                <input id={def.key} name={def.key} type={def.secret ? "password" : "text"} autoComplete="off" spellCheck={false}
                                  defaultValue={def.secret ? "" : st.preview ?? ""}
                                  placeholder={def.secret && st.preview ? `Saved (${st.preview}). Type a new one to replace it.` : def.placeholder}
                                  className="field !h-10 font-mono text-[13px]" />
                              )}
                              {st.source === "saved" && st.updatedAt && (
                                <div className="mt-1.5 text-[12px] text-faint">Saved {formatDateTime(st.updatedAt, loc)}</div>
                              )}
                            </div>
                          ))}
                        </div>

                        {g.id === "stripe" && (
                          <div className="rounded-xl border border-[#e3e7ef] bg-[#f7f8fb] px-4 py-3 text-[13px] text-[#3b455e]">
                            Webhook URL for Stripe: <span className="font-mono text-[12.5px] text-[#0f1730] select-all break-all">{webhook}</span>
                          </div>
                        )}
                        {g.id === "paddle" && (
                          <details className="group rounded-xl border border-[#e3e7ef] bg-[#f7f8fb] text-[13px] text-[#3b455e]">
                            <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer list-none font-medium text-[#0f1730] [&::-webkit-details-marker]:hidden">
                              Three settings to make in Paddle
                              <ChevronDown className="ml-auto size-4 text-[#8a93a8] transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="px-4 pb-4 space-y-3 border-t border-[#e3e7ef] pt-3">
                              <p><b className="font-medium">1. Default payment link</b> (Checkout › Checkout settings):<br /><span className="font-mono text-[12.5px] select-all break-all text-[#0f1730]">{origin}/pay</span></p>
                              <p><b className="font-medium">2. Notification destination</b> (Developer tools › Notifications) with this URL, then paste its secret key above:<br /><span className="font-mono text-[12.5px] select-all break-all text-[#0f1730]">{origin}/api/paddle/webhook</span><br />
                                Events: transaction.completed, subscription.created, subscription.activated, subscription.updated, subscription.past_due, subscription.paused, subscription.resumed, subscription.canceled.</p>
                              <p><b className="font-medium">3. Prices</b> (Catalog › Products): one monthly recurring price per plan (Starter $19, Pro $59, Business $199). Paste their pri_ IDs above.</p>
                              <p className="text-[12.5px] text-[#7a8399]">Live accounts must have this website approved by Paddle first. Use a sandbox key (pdl_sdbx_…) and test_ token to try it without real money.</p>
                            </div>
                          </details>
                        )}
                      </ActionForm>
                    </div>
                  </div>

                  {/* Checks and clean-up, the same place on every card */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-3.5 border-t border-[#eef1f6] bg-[#fbfcfd]">
                    <TestIntegration test={testIntegration.bind(null, g.id)} disabled={!main.source} />
                    {g.id === "resend" && (
                      <ActionForm action={sendTestEmail} submit="Send test email" variant="secondary" inline>
                        <input name="to" type="email" defaultValue={admin.email} aria-label="Send test email to" className="field !h-9 !w-60 text-[13px]" />
                      </ActionForm>
                    )}
                    {saved.length > 0 && (
                      <div className="ml-auto flex flex-wrap gap-1">
                        {saved.map(({ def }) => (
                          <form key={def.key} action={removeSetting.bind(null, def.key)}>
                            <Submit variant="ghost" confirm={{ title: `Remove the saved ${def.label.toLowerCase()}?`, body: `${g.name} stops working wherever it needs this value until a new one is saved.`, confirmLabel: "Remove" }}>
                              <Trash2 className="size-3.5" /> Remove {def.label.toLowerCase()}
                            </Submit>
                          </form>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

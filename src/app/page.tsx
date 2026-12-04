import Link from "next/link";
import {
  ArrowRight, Globe, KeyRound, Lock, ScrollText, Shield, ShieldCheck, Sparkles, Wand2, Rocket, Layers, Fingerprint, Server, Check, Minus,
} from "lucide-react";
import { Logo, LinkButton } from "@/components/ui";
import { PricingGrid } from "@/components/pricing";
import { getUser } from "@/lib/auth";

export default async function Landing({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const user = await getUser();
  const deleted = (await searchParams).account === "deleted";
  return (
    <div className="bg-paper">
      {deleted && (
        <div role="status" className="bg-mint-soft text-[#08664b] text-sm text-center px-4 py-2.5 border-b border-mint/25">
          Your account was deleted and you&rsquo;ve been signed out. Thanks for trying BeyonCRM.
        </div>
      )}
      {/* ---------- Hero ---------- */}
      <section className="relative bg-night text-white overflow-hidden">
        <div className="absolute inset-0 grid-bg" aria-hidden />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full bg-brand/30 blur-[140px]" aria-hidden />
        <header className="relative max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo dark />
          <nav className="hidden md:flex items-center gap-8 text-[14px] text-white/70">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#security" className="hover:text-white">Security</a>
            <a href="#hosting" className="hover:text-white">Hosting</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <LinkButton href="/app" variant="light" size="sm">Open dashboard</LinkButton>
            ) : (
              <>
                <Link href="/login" className="text-[14px] text-white/75 hover:text-white px-3">Sign in</Link>
                <LinkButton href="/signup" variant="light" size="sm">Start free</LinkButton>
              </>
            )}
          </div>
        </header>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-28 text-center">
          <div className="rise inline-flex items-center gap-2 h-8 px-3 rounded-full border border-white/15 bg-white/[.04] text-[13px] text-white/80">
            <Sparkles className="size-3.5 text-[#8ea2ff]" /> Describe your business. Get a working CRM.
          </div>
          <h1 className="rise mt-7 text-[44px] sm:text-[68px] lg:text-[84px] leading-[0.98] tracking-[-0.04em] font-semibold max-w-5xl mx-auto" style={{ animationDelay: "60ms" }}>
            The CRM your business <span className="display italic font-normal text-[#a9b8ff]">actually</span> runs on.
          </h1>
          <p className="rise mt-6 text-[18px] text-white/65 max-w-2xl mx-auto leading-relaxed" style={{ animationDelay: "120ms" }}>
            Build your own CRM by describing it in plain words, shape it with a visual builder, and put it live on your own domain.
            Encryption, audit logs and MFA come switched on.
          </p>
          <div className="rise mt-9 flex flex-wrap justify-center gap-3" style={{ animationDelay: "180ms" }}>
            <LinkButton href="/signup" variant="light" size="lg">Build your CRM free <ArrowRight className="size-4" /></LinkButton>
            <LinkButton href="#how" size="lg" className="bg-white/[.06] border border-white/15 hover:bg-white/10">See how it works</LinkButton>
          </div>
          <div className="rise mt-5 text-[13px] text-white/45" style={{ animationDelay: "220ms" }}>No card needed · Live on yourname.beyoncrm.app in under 5 minutes</div>

          <ProductShot />
        </div>
      </section>

      {/* ---------- Proof strip ---------- */}
      <section className="border-b border-line bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            ["< 5 min", "from idea to a live CRM"],
            ["AES-256", "encryption for sensitive fields"],
            ["3 regions", "EU, US and India hosting"],
            ["0 lines", "of code to get started"],
          ].map(([a, b]) => (
            <div key={a}>
              <div className="text-[26px] font-semibold tracking-[-0.03em]">{a}</div>
              <div className="text-[13px] text-muted mt-0.5">{b}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="max-w-7xl mx-auto px-4 sm:px-6 py-28">
        <div className="max-w-2xl">
          <div className="eyebrow">How it works</div>
          <h2 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.03em] font-semibold">Three steps. <span className="display italic font-normal">No developers waiting.</span></h2>
        </div>
        <div className="mt-14 grid md:grid-cols-3 gap-5">
          {[
            { icon: Wand2, step: "01", title: "Describe", body: "Tell BeyonCRM what you sell and how you work. It drafts your modules, fields and pipeline, or start from a proven template." },
            { icon: Layers, step: "02", title: "Shape", body: "Rename, add and reorder fields. Turn any choice field into a kanban pipeline. Mark personal data sensitive with one switch." },
            { icon: Rocket, step: "03", title: "Ship", body: "Publish to your free link or your own domain with SSL. Invite your team. Every publish is a version you can roll back." },
          ].map(({ icon: I, step, title, body }) => (
            <div key={step} className="card p-7">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center"><I className="size-5" /></div>
                <span className="font-mono text-[12px] text-faint">{step}</span>
              </div>
              <div className="mt-6 text-[19px] font-semibold tracking-tight">{title}</div>
              <p className="mt-2 text-muted text-[15px] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Security ---------- */}
      <section id="security" className="bg-night text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-28 grid lg:grid-cols-[1fr_1.2fr] gap-16 items-start">
          <div className="lg:sticky lg:top-12">
            <div className="eyebrow !text-white/50">Privacy & security pack</div>
            <h2 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.03em] font-semibold">Your customers' data, <span className="display italic font-normal text-[#a9b8ff]">guarded by default.</span></h2>
            <p className="mt-5 text-white/60 text-[16px] leading-relaxed max-w-md">
              Most builders treat security as an enterprise upsell. BeyonCRM ships it in every paid plan, and the essentials are on even for free CRMs.
            </p>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-4">
            {[
              { icon: Lock, t: "Field-level encryption", b: "Phone numbers, IDs and tax numbers are encrypted with AES-256-GCM and a key per CRM. Lists show them masked." },
              { icon: Fingerprint, t: "Two-factor sign-in", b: "Authenticator-app MFA for every user, and a switch to require it across your whole team." },
              { icon: ScrollText, t: "Tamper-evident audit log", b: "Every sign-in, edit, export, reveal and publish is recorded with who, when and from where." },
              { icon: Shield, t: "IP allowlist", b: "Lock your CRM to your office or VPN ranges. Requests from anywhere else are refused." },
              { icon: KeyRound, t: "GDPR & DPDP tools", b: "One-click export of all data, erase a person on request, retention windows and consent tracking." },
              { icon: Server, t: "Data residency", b: "Keep data in the EU, the US or India. Business plans get a dedicated server and database." },
            ].map(({ icon: I, t, b }) => (
              <div key={t} className="rounded-2xl border border-white/10 bg-white/[.03] p-6">
                <I className="size-5 text-[#8ea2ff]" />
                <div className="mt-4 font-semibold">{t}</div>
                <p className="mt-1.5 text-[14px] text-white/55 leading-relaxed">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Hosting ---------- */}
      <section id="hosting" className="max-w-7xl mx-auto px-4 sm:px-6 py-28 grid lg:grid-cols-2 gap-14 items-center">
        <div>
          <div className="eyebrow">Hosting & domains</div>
          <h2 className="mt-3 text-[40px] leading-[1.05] tracking-[-0.03em] font-semibold">Your brand on the address bar.</h2>
          <p className="mt-5 text-muted text-[16px] leading-relaxed max-w-lg">
            Every CRM gets a free <span className="font-mono text-ink text-[14px]">yourname.beyoncrm.app</span> link. On a paid plan, connect
            <span className="font-mono text-ink text-[14px]"> crm.yourcompany.com</span> with two DNS records and we issue the SSL certificate automatically.
          </p>
          <ul className="mt-7 space-y-3 text-[15px]">
            {["Automatic HTTPS on every domain", "Daily backups and one-click restore", "Versioned publishes with instant rollback", "Dedicated servers on Business"].map((x) => (
              <li key={x} className="flex gap-3"><Check className="size-5 text-mint shrink-0" /> {x}</li>
            ))}
          </ul>
        </div>
        <div className="card p-6 font-mono text-[13px]">
          <div className="flex items-center gap-2 text-ink-2 font-sans text-sm font-medium"><Globe className="size-4" /> crm.acme.com</div>
          <div className="mt-4 rounded-xl border border-line overflow-hidden">
            <div className="grid grid-cols-[80px_1fr_1fr] bg-paper px-4 py-2 text-faint text-[11px] uppercase tracking-wider"><span>Type</span><span>Name</span><span>Value</span></div>
            <div className="grid grid-cols-[80px_1fr_1fr] px-4 py-3 border-t border-line"><span>CNAME</span><span>crm</span><span className="text-brand">cname.beyoncrm.app</span></div>
            <div className="grid grid-cols-[80px_1fr_1fr] px-4 py-3 border-t border-line"><span>TXT</span><span>_beyoncrm.crm</span><span className="truncate">bcrm-7Hk2…</span></div>
          </div>
          <div className="mt-4 flex items-center gap-2 font-sans text-sm text-mint"><ShieldCheck className="size-4" /> Verified · SSL issued · Live</div>
        </div>
      </section>

      {/* ---------- Compare ---------- */}
      <section className="bg-white border-y border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-24">
          <div className="text-center">
            <div className="eyebrow">Why BeyonCRM</div>
            <h2 className="mt-3 text-[36px] tracking-[-0.03em] font-semibold">The power of a framework, the ease of a template.</h2>
          </div>
          <div className="mt-12 overflow-x-auto">
            <table className="w-full text-[14px] min-w-[620px]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-3 font-medium"></th>
                  <th className="py-3 font-medium text-ink">BeyonCRM</th>
                  <th className="py-3 font-medium">Code-first ERP frameworks</th>
                  <th className="py-3 font-medium">AI app generators</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Working CRM from a description", true, false, true],
                  ["Change it later without code", true, false, false],
                  ["Real CRM engine: pipelines, relations, roles", true, true, false],
                  ["Security pack on every paid plan", true, false, false],
                  ["Hosted, with your own domain", true, true, true],
                  ["Drop to code when you need to", true, true, true],
                ].map(([label, ...cols]) => (
                  <tr key={label as string} className="border-t border-line">
                    <td className="py-3.5 text-ink-2">{label}</td>
                    {cols.map((c, i) => (
                      <td key={i} className="py-3.5">{c ? <Check className={i === 0 ? "size-5 text-brand" : "size-5 text-ink-2"} /> : <Minus className="size-5 text-faint" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ---------- Pricing ---------- */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-28">
        <div className="text-center max-w-2xl mx-auto">
          <div className="eyebrow">Pricing</div>
          <h2 className="mt-3 text-[40px] tracking-[-0.03em] font-semibold">Pay for hosting, not for seats you don't use.</h2>
          <p className="mt-4 text-muted text-[16px]">Each CRM is billed on its own. Upgrade, downgrade or cancel any time.</p>
        </div>
        <div className="mt-14"><PricingGrid /></div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-4 sm:px-6 pb-24">
        <div className="max-w-7xl mx-auto rounded-[28px] bg-ink text-white px-8 py-16 sm:p-20 relative overflow-hidden">
          <div className="absolute -right-24 -bottom-24 size-[420px] rounded-full bg-brand/40 blur-[120px]" aria-hidden />
          <h2 className="relative text-[36px] sm:text-[52px] leading-[1.02] tracking-[-0.035em] font-semibold max-w-3xl">
            Stop bending your business <span className="display italic font-normal text-[#a9b8ff]">to fit someone else's CRM.</span>
          </h2>
          <div className="relative mt-9 flex flex-wrap gap-3">
            <LinkButton href="/signup" variant="light" size="lg">Start building free <ArrowRight className="size-4" /></LinkButton>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-wrap items-center justify-between gap-4 text-[13px] text-muted">
          <Logo />
          <div className="flex gap-6">
            <a href="#security">Security</a><a href="#pricing">Pricing</a><Link href="/login">Sign in</Link>
          </div>
          <div>© {new Date().getFullYear()} BeyonCRM</div>
        </div>
      </footer>
    </div>
  );
}

function ProductShot() {
  const cols = [
    { name: "Qualified", tone: "#3355ff", cards: [["Northwind rollout", "$24,000"], ["Globex renewal", "$8,400"]] },
    { name: "Proposal", tone: "#7c4dff", cards: [["Initech platform", "$61,000"], ["Umbrella pilot", "$12,500"], ["Hooli expansion", "$33,000"]] },
    { name: "Negotiation", tone: "#c98500", cards: [["Stark Industries", "$120,000"]] },
    { name: "Won", tone: "#0fa47a", cards: [["Wayne Enterprises", "$48,000"], ["Acme Corp", "$9,900"]] },
  ];
  return (
    <div className="rise relative mt-20 max-w-6xl mx-auto text-left" style={{ animationDelay: "280ms" }}>
      <div className="absolute -inset-x-10 -bottom-10 top-10 bg-brand/20 blur-3xl rounded-full" aria-hidden />
      <div className="relative rounded-2xl border border-white/10 bg-[#0e1017] shadow-2xl overflow-hidden">
        <div className="h-10 px-4 flex items-center gap-2 border-b border-white/10">
          <span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" /><span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-4 h-6 px-3 rounded-md bg-white/[.05] text-[12px] text-white/50 font-mono grid place-items-center">crm.acme.com/deals</span>
        </div>
        <div className="grid grid-cols-[200px_1fr] max-md:grid-cols-1">
          <aside className="max-md:hidden border-r border-white/10 p-4 space-y-1 text-[13px] text-white/60">
            <div className="text-white font-medium mb-4 flex items-center gap-2"><span className="size-5 rounded bg-brand" /> Acme Sales</div>
            {["Dashboard", "Leads", "Companies", "Deals", "Audit log"].map((x) => (
              <div key={x} className={x === "Deals" ? "px-2.5 py-1.5 rounded-md bg-white/[.07] text-white" : "px-2.5 py-1.5"}>{x}</div>
            ))}
          </aside>
          <div className="p-5 overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="text-white font-semibold">Deals</div>
              <div className="text-[12px] text-white/50 font-mono">Pipeline $316,800</div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {cols.map((c) => (
                <div key={c.name} className="rounded-xl bg-white/[.03] border border-white/[.06] p-2.5">
                  <div className="flex items-center gap-2 px-1 pb-2 text-[12px] text-white/70"><span className="size-2 rounded-full" style={{ background: c.tone }} />{c.name}</div>
                  <div className="space-y-2">
                    {c.cards.map(([t, v]) => (
                      <div key={t} className="rounded-lg bg-[#161925] border border-white/[.06] p-3">
                        <div className="text-[13px] text-white/90">{t}</div>
                        <div className="text-[12px] text-white/45 mt-1 font-mono">{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

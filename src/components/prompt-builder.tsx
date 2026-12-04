"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Loader2, Sparkles, Tag, LayoutTemplate, Bot } from "lucide-react";

/** Quick starts under the box: a click fills in a full description to edit. */
const STARTERS: [string, string][] = [
  ["Real estate", "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals."],
  ["Clinic", "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders."],
  ["Coaching", "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status."],
  ["Agency", "A design agency: clients, projects with stages, proposals, invoices and monthly retainers."],
  ["B2B sales", "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline."],
  ["Wholesale", "A building materials wholesaler: contractor accounts, quotes, orders, deliveries and payment follow-ups."],
];

const EXAMPLES = [
  "We're a real estate agency in Pune. Track property listings, buyer enquiries, site visits and bookings.",
  "B2B SaaS sales team: leads from our website and LinkedIn, companies, deals with a 6-stage pipeline and deal value.",
  "A coaching institute: student enquiries, counselling calls, course fees and enrolment status.",
  "A building materials wholesaler: contractor accounts, quotes, orders and reorder reminders.",
  "A design agency: clients, projects with stages, invoices and monthly retainers.",
];

export function PromptBuilder({ aiOn }: { aiOn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [crmName, setCrmName] = useState("");
  const [showName, setShowName] = useState(false);
  const [ex, setEx] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const ready = text.trim().length >= 12;

  const inspire = () => {
    setText(EXAMPLES[ex % EXAMPLES.length]);
    setEx((i) => i + 1);
    area.current?.focus();
  };

  return (
    <div>
    {/* Opens the AI builder, which asks a few quick questions and then builds the draft. */}
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!ready) return;
      const q = new URLSearchParams({ q: text.trim() });
      if (crmName.trim()) q.set("name", crmName.trim());
      start(() => router.push(`/build?${q}`));
    }} className="rounded-[20px] border border-black/[.1] bg-white shadow-[0_18px_48px_-24px_rgba(29,58,216,.28),0_2px_6px_rgba(11,13,18,.04)] focus-within:border-brand/50 focus-within:shadow-[0_18px_48px_-20px_rgba(29,58,216,.38),0_0_0_4px_rgba(51,85,255,.08)] transition">
      <textarea ref={area} name="prompt" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && ready) e.currentTarget.form?.requestSubmit(); }}
        placeholder="Ask BeyonCRM to build a CRM for…"
        className="block w-full resize-none bg-transparent px-4 sm:px-5 pt-4 sm:pt-5 pb-3 text-[15.5px] sm:text-[16px] leading-relaxed outline-none placeholder:text-faint min-h-[96px]" />

      {showName && (
        <div className="px-4 sm:px-5 pb-3">
          <input name="name" autoFocus placeholder="CRM name (optional)" maxLength={60} value={crmName} onChange={(e) => setCrmName(e.target.value)}
            className="h-8 w-full max-w-xs rounded-lg border border-line-strong bg-paper px-3 text-[13px] outline-none focus:border-brand focus:bg-white" />
        </div>
      )}

      <div className="flex items-center gap-0.5 sm:gap-1 border-t border-black/[.06] px-2 sm:px-3 py-2">
        <ToolButton onClick={() => setShowName((s) => !s)} active={showName} title="Name your CRM"><Tag className="size-3.5" /> <span className="max-sm:hidden">Name</span></ToolButton>
        <ToolButton onClick={inspire} title="Fill in an example"><Sparkles className="size-3.5" /> <span className="max-sm:hidden">Inspire me</span></ToolButton>
        <a href="#templates" title="Templates" className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[13px] text-ink-2 hover:bg-paper transition"><LayoutTemplate className="size-3.5" /> <span className="max-sm:hidden">Templates</span></a>
        <span className="max-md:hidden inline-flex items-center gap-1.5 ml-1.5 pl-2.5 border-l border-black/[.08] text-[12px] text-faint" title={aiOn ? undefined : "Connect Gemini or Claude in Admin › Integrations for AI drafts"}>
          <Bot className="size-3.5" /> {aiOn ? "Drafted by AI" : "Template match mode"}
        </span>
        <button type="submit" disabled={!ready || pending}
          className={clsx(
            "ml-auto inline-flex items-center gap-1.5 h-9 pl-4 pr-3.5 rounded-full text-[14px] font-medium text-white transition cursor-pointer",
            "bg-brand hover:bg-brand-ink shadow-[0_1px_2px_rgba(29,58,216,.4)] disabled:bg-brand/45 disabled:shadow-none disabled:cursor-not-allowed",
          )}>
          {pending ? <><Loader2 className="size-4 animate-spin" /> Opening…</> : <>Build it <ArrowRight className="size-4" /></>}
        </button>
      </div>
    </form>
    <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:flex-wrap sm:justify-center">
      <span className="shrink-0 text-[12.5px] text-faint">Try:</span>
      {STARTERS.map(([label, full]) => (
        <button key={label} type="button" onClick={() => { setText(full); area.current?.focus(); }}
          className="shrink-0 h-8 px-3 rounded-full border border-black/[.09] bg-white/80 text-[13px] text-ink-2 hover:border-brand/40 hover:text-brand-ink hover:bg-white transition cursor-pointer">
          {label}
        </button>
      ))}
    </div>
    </div>
  );
}

function ToolButton({ children, onClick, active, title }: { children: React.ReactNode; onClick: () => void; active?: boolean; title?: string }) {
  return (
    <button type="button" onClick={onClick} title={title}
      className={clsx("inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[13px] transition cursor-pointer", active ? "bg-brand-soft text-brand-ink" : "text-ink-2 hover:bg-paper")}>
      {children}
    </button>
  );
}

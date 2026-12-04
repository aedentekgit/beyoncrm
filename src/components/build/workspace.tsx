"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import {
  ArrowLeft, ArrowRight, Blocks, Briefcase, Building2, Check, ChevronRight, CloudCheck, Code2, CreditCard, ExternalLink, Eye, FileSpreadsheet, GraduationCap,
  Home, LayoutTemplate, Loader2, Lock, MessageSquare, Palette, RotateCcw, Rocket, Settings, Sparkles, Stethoscope, Truck, Undo2, Users, X, Zap,
} from "lucide-react";
import type { ChatMessage, CrmSchema, PlanId } from "@/lib/types";
import type { BuildQuestion } from "@/lib/ai";
import { Logo } from "../ui";
import { confirmDialog } from "../confirm-dialog";
import { Preview } from "./preview";
import { Bot, Composer, User } from "./chat-bits";
import { Studio, type StudioSetup } from "./studio";
import { SchemaEditor } from "./schema-editor";
import { publish, saveSchema } from "@/app/app/actions";
import { confirmPublishChanges } from "../publish-preview";
import { chatChange, clearChat, createFromChat, createFromSheet, getQuestions } from "@/app/build/actions";
import { createCustomCrm } from "@/app/build/custom-actions";

export interface WorkspaceCrm {
  id: string; name: string; color: string; slug: string; host: string; status: "draft" | "live";
  schema: CrmSchema; chat: ChatMessage[];
}
export interface WorkspacePlan { id: PlanId; name: string; modules: number; canPublish: boolean }

type Pane = "chat" | "modules" | "preview" | "studio";

/** Quick starts on the welcome screen: a click fills in a full description to edit. */
const STARTERS = [
  { icon: Home, label: "Real estate", text: "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals." },
  { icon: Stethoscope, label: "Clinic", text: "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders." },
  { icon: GraduationCap, label: "Coaching", text: "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status." },
  { icon: Briefcase, label: "Agency", text: "A design agency: clients, projects with stages, proposals, invoices and monthly retainers." },
  { icon: Building2, label: "B2B sales", text: "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline." },
  { icon: Truck, label: "Wholesale", text: "A building materials wholesaler: contractor accounts, quotes, orders, deliveries and payment follow-ups." },
];

const EXAMPLES = [
  "We're a real estate agency in Pune. Track property listings, buyer enquiries, site visits and bookings.",
  "B2B software sales team: leads from our website and LinkedIn, companies, and deals with a 6-stage pipeline.",
  "A coaching institute: student enquiries, counselling calls, course fees and enrolment status.",
  "A building materials wholesaler: contractor accounts, quotes, orders and reorder reminders.",
];

export function Workspace({ crm, plan, aiOn, prompt, presetName, studio, initialPane, customOn }: {
  /** null: a new CRM that the chat is about to build. */
  crm: WorkspaceCrm | null; plan: WorkspacePlan; aiOn: boolean; prompt?: string; presetName?: string;
  /** New CRMs can also be built as a Custom CRM (Totalum). */
  customOn?: boolean;
  /** Code Studio for an existing CRM. */
  studio?: StudioSetup; initialPane?: "studio";
}) {
  const router = useRouter();
  const [pane, setPane] = useState<Pane>(initialPane === "studio" && crm && studio ? "studio" : "chat");
  const [schema, setSchema] = useState<CrmSchema | null>(crm?.schema ?? null);
  const [name, setName] = useState(crm?.name ?? presetName ?? "");
  const [color, setColor] = useState(crm?.color ?? "#3355FF");
  const [status, setStatus] = useState(crm?.status ?? "draft");
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string | undefined>(crm?.schema.modules[0]?.id);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string; href?: string; hrefLabel?: string }>();
  const [saving, startSave] = useTransition();
  const [building, setBuilding] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const savedKeys = useMemo(() => new Set((crm?.schema.modules ?? []).flatMap((m) => m.fields.map((f) => f.key))), [crm]);
  const billing = crm ? `/app/crm/${crm.id}/billing` : "/app/settings/billing";

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), toast.href ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (fn: (s: CrmSchema) => void) => {
    setSchema((s) => {
      if (!s) return s;
      const next = structuredClone(s);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  const upgrade = async (why: "modules" | "publish") => {
    const ok = await confirmDialog(why === "publish"
      ? { title: "Publishing needs a paid plan", body: `On ${plan.name} you can build and preview your CRM as a draft. Pick a plan to put it live for your team. Your draft stays as it is.`, confirmLabel: "See plans", tone: "default" }
      : { title: `Module ${plan.modules + 1} is on paid plans`, body: `${plan.name} includes ${plan.modules} modules. Upgrade to add more; paid plans start with 10 modules.`, confirmLabel: "See plans", tone: "default" });
    if (ok) router.push(`${billing}?need=${why}`);
  };

  const saveDraft = () => crm && schema && startSave(async () => {
    const r = await saveSchema(crm.id, schema, { name, color });
    if (r?.error) return setToast({ tone: "error", text: r.error });
    setDirty(false);
    setToast({ tone: "ok", text: "Draft saved" });
  });

  const doPublish = () => {
    if (!crm || !schema) return;
    if (!plan.canPublish) return void upgrade("publish");
    startSave(async () => {
      // Live CRMs: show what changes for the team before it goes live.
      if (status === "live") {
        const c = await confirmPublishChanges(crm.id, schema);
        if (c.error) return setToast({ tone: "error", text: c.error });
        if (!c.go) return;
      }
      if (dirty) {
        const r = await saveSchema(crm.id, schema, { name, color });
        if (r?.error) return setToast({ tone: "error", text: r.error });
        setDirty(false);
      }
      const p = await publish(crm.id);
      if (p?.error) return setToast({ tone: "error", text: p.error });
      setStatus("live");
      setToast({ tone: "ok", text: p?.ok ?? "Published", href: `/s/${crm.slug}`, hrefLabel: "Open CRM" });
    });
  };

  const host = crm?.host ?? "yourname.beyoncrm.app";
  const moduleCount = schema?.modules.length ?? 0;

  return (
    <div className="h-dvh flex flex-col bg-[#f7f7f5] text-ink">
      {/* Top bar */}
      <header className="h-14 shrink-0 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 bg-white border-b border-black/[.07] relative z-10">
        <Link href="/app" aria-label="Back to home" className="size-8 shrink-0 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-black/[.04] transition"><ArrowLeft className="size-4" /></Link>
        <Link href="/app" className="max-sm:hidden shrink-0"><Logo className="!text-[20px]" /></Link>
        <ChevronRight className="max-sm:hidden size-4 shrink-0 text-faint/70" />
        <div className="min-w-0 flex items-center gap-2">
          <span className="size-6 shrink-0 rounded-md grid place-items-center text-white text-[11.5px] font-semibold shadow-[inset_0_-1px_0_rgba(0,0,0,.15)]" style={{ background: color }}>{(name || "N").slice(0, 1).toUpperCase()}</span>
          {crm ? (
            <input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} maxLength={60} aria-label="CRM name"
              className="min-w-0 w-[min(34vw,240px)] h-8 px-2 -ml-2 rounded-md bg-transparent text-[14.5px] font-semibold hover:bg-black/[.03] focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/30" />
          ) : (
            <span className="text-[14.5px] font-semibold truncate">{name || "New CRM"}</span>
          )}
          <span className={clsx("shrink-0 h-[22px] pl-1.5 pr-2 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 ring-1 ring-inset",
            status === "live" ? "bg-mint-soft text-mint ring-mint/20" : "bg-amber-soft text-[#7a5200] ring-amber/25")}>
            <span className={clsx("size-1.5 rounded-full", status === "live" ? "bg-mint" : "bg-amber")} />
            {status === "live" ? "Live" : "Draft"}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {crm && (
            <span className="max-md:hidden inline-flex items-center gap-1.5 text-[12.5px] text-muted mr-1" aria-live="polite">
              {saving ? <><Loader2 className="size-3.5 animate-spin" /> Saving…</>
                : dirty ? <><span className="size-1.5 rounded-full bg-amber" /> Unsaved changes</>
                : <><CloudCheck className="size-3.5 text-mint" /> All changes saved</>}
            </span>
          )}
          {crm && status === "live" && (
            <Link href={`/s/${crm.slug}`} target="_blank" className="max-sm:hidden h-9 px-3 rounded-full border border-line-strong bg-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-paper">
              Open <ExternalLink className="size-3.5" />
            </Link>
          )}
          <button type="button" onClick={saveDraft} disabled={!crm || saving || !dirty}
            className="max-sm:hidden h-9 px-3.5 rounded-full border border-line-strong bg-white text-[13.5px] font-medium hover:bg-paper transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
            Save draft
          </button>
          <button type="button" onClick={doPublish} disabled={!crm || saving}
            className="h-9 pl-3 pr-3.5 rounded-full bg-ink text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,0,0,.2),inset_0_1px_0_rgba(255,255,255,.12)] hover:bg-ink-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
            {saving ? <Loader2 className="size-4 animate-spin" /> : plan.canPublish ? <Rocket className="size-4" /> : <Lock className="size-3.5" />}
            {status === "live" ? "Publish changes" : "Publish"}
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        {/* Side menu: only what's needed to build a CRM */}
        <nav className="max-md:hidden w-[224px] shrink-0 flex flex-col gap-0.5 border-r border-black/[.06] px-3 py-4 overflow-y-auto" aria-label="Builder">
          <div className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[.08em] text-faint">Build</div>
          <NavButton icon={Sparkles} active={pane === "chat"} onClick={() => setPane("chat")}>AI builder</NavButton>
          <NavButton icon={Blocks} active={pane === "modules"} onClick={() => setPane("modules")} disabled={!schema}>Modules &amp; fields</NavButton>
          {crm && studio && (
            <NavButton icon={Code2} active={pane === "studio"} onClick={() => setPane("studio")}>
              Code Studio
              <span className={clsx("ml-auto h-[18px] px-1.5 rounded text-[10.5px] font-semibold inline-flex items-center gap-0.5", studio.allowed ? "bg-brand-soft text-brand" : "bg-black/[.05] text-muted")}>
                {!studio.allowed && <Lock className="size-2.5" />} Pro
              </span>
            </NavButton>
          )}
          {crm && (
            <>
              <div className="px-2.5 pt-6 pb-2 text-[11px] font-semibold uppercase tracking-[.08em] text-faint">Manage</div>
              <NavLink icon={Palette} href={`/app/crm/${crm.id}/branding`}>Branding</NavLink>
              <NavLink icon={Users} href={`/app/crm/${crm.id}/team`}>Team &amp; access</NavLink>
              <NavLink icon={CreditCard} href={billing}>Plan &amp; billing</NavLink>
              <NavLink icon={Settings} href={`/app/crm/${crm.id}/general`}>Settings</NavLink>
            </>
          )}

          <div className="mt-auto rounded-xl border border-line bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,.04)]">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-medium">{plan.name} plan</span>
              <span className={clsx(moduleCount >= plan.modules ? "text-[#7a5200]" : "text-muted")}>{moduleCount}/{plan.modules} modules</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-black/[.06] overflow-hidden">
              <div className={clsx("h-full rounded-full", moduleCount >= plan.modules ? "bg-amber" : "bg-brand")} style={{ width: `${Math.min(100, (moduleCount / plan.modules) * 100)}%` }} />
            </div>
            {!plan.canPublish && (
              <>
                <p className="mt-2.5 text-[12px] text-muted leading-snug">Free builds a draft with up to {plan.modules} modules. Publishing and module {plan.modules + 1} need a paid plan.</p>
                <Link href={`${billing}?need=publish`} className="mt-2.5 h-8 w-full rounded-lg bg-brand text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-brand-ink">
                  <Zap className="size-3.5" /> Upgrade
                </Link>
              </>
            )}
          </div>
        </nav>

        {pane === "studio" && crm && studio ? (
          <Studio crmId={crm.id} billing={billing} setup={studio} onExit={() => setPane("chat")} />
        ) : (
          <>
            {/* Middle: chat or the module editor */}
            <main className={clsx("min-w-0 flex flex-col bg-white border-r border-black/[.06]",
              pane === "preview" ? "max-lg:hidden" : "max-lg:flex-1",
              pane === "modules" ? "lg:w-[560px] xl:w-[620px]" : "lg:w-[440px] xl:w-[480px]", "shrink-0")}>
              {/* Phone/tablet: switch panes here, since the side menu is hidden */}
              <div className="lg:hidden flex gap-1 m-2 p-1 rounded-xl bg-black/[.04]">
                {([["chat", "Chat", MessageSquare], ["modules", "Modules", Blocks], ["preview", "Preview", Eye], ...(crm && studio ? [["studio", "Studio", Code2]] as const : [])] as const).map(([p, l, I]) => (
                  <button key={p} type="button" onClick={() => setPane(p)} disabled={p !== "chat" && p !== "studio" && !schema}
                    className={clsx("flex-1 h-8 rounded-lg text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-40", pane === p ? "bg-white font-medium shadow-[0_1px_2px_rgba(15,23,42,.08)]" : "text-muted hover:text-ink")}>
                    <I className="size-3.5" /> {l}
                  </button>
                ))}
              </div>
              {pane === "modules" && schema ? (
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-[#fbfbfa]">
                  <SchemaEditor schema={schema} savedKeys={savedKeys} update={update} sel={sel} setSel={setSel}
                    limit={plan.modules} planName={plan.name} onLimit={() => upgrade("modules")} color={color} setColor={(c) => { setColor(c); setDirty(true); }} />
                </div>
              ) : crm && schema ? (
                <Chat crm={crm} aiOn={aiOn} schema={schema} draft={{ name, color }} billing={billing}
                  onSchema={(s) => { setSchema(s); setDirty(false); setSel((cur) => (s.modules.some((m) => m.id === cur) ? cur : s.modules[0]?.id)); }}
                  onToast={setToast} />
              ) : (
                <NewChat prompt={prompt} name={name} aiOn={aiOn} customOn={!!customOn} onBuilding={setBuilding} onChoosing={setChoosing} />
              )}
            </main>

            {/* Right: live preview */}
            <section className={clsx("flex-1 min-w-0", pane === "preview" ? "max-lg:block" : "max-lg:hidden")}>
              <Preview schema={schema} name={name} color={color} sel={sel} onSelect={setSel} host={host} state={building ? "building" : choosing ? "choosing" : "empty"} />
            </section>
          </>
        )}
      </div>

      {toast && (
        <div role="status" className={clsx("fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,520px)] flex items-center gap-3 rounded-xl px-4 py-3 text-[13.5px] shadow-[0_12px_30px_-10px_rgba(0,0,0,.35)]",
          toast.tone === "ok" ? "bg-ink text-white" : "bg-coral text-white")}>
          {toast.tone === "ok" ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
          <span>{toast.text}</span>
          {toast.href && <Link href={toast.href} target="_blank" className="shrink-0 underline underline-offset-2 font-medium">{toast.hrefLabel}</Link>}
          {toast.tone === "error" && /paid plan/.test(toast.text) && <Link href={`${billing}?need=publish`} className="shrink-0 underline underline-offset-2 font-medium">See plans</Link>}
        </div>
      )}
    </div>
  );
}

// ---- Chat on an existing CRM ---------------------------------------------------------------

function Chat({ crm, aiOn, schema, draft, billing, onSchema, onToast }: {
  crm: WorkspaceCrm; aiOn: boolean; schema: CrmSchema; draft: { name: string; color: string }; billing: string;
  onSchema: (s: CrmSchema) => void; onToast: (t: { tone: "ok" | "error"; text: string }) => void;
}) {
  const [chat, setChat] = useState<ChatMessage[]>(crm.chat);
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string>();
  const [error, setError] = useState<string>();
  const [undo, setUndo] = useState<{ schema: CrmSchema; afterId: string }>();
  const [, startUndo] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [chat.length, sending]);

  const first = schema.modules[0];
  const piped = schema.modules.find((m) => m.pipelineField);
  const ideas = [
    first && `Add a GST number field to ${first.name}`,
    piped && `Add a “Lost reason” choice to ${piped.name}`,
    "Make phone numbers encrypted",
    `Add a ${schema.modules.length >= 3 ? "Follow-ups" : "Tasks"} module`,
  ].filter(Boolean) as string[];

  const send = async (raw = text) => {
    const msg = raw.trim();
    if (!msg || sending) return;
    setSending(msg);
    setText("");
    setError(undefined);
    const before = schema;
    const r = await chatChange(crm.id, { schema, ...draft }, msg);
    setSending(undefined);
    if (r.error) { setError(r.error); setText(msg); return; }
    if (r.chat) setChat(r.chat);
    if (r.schema) {
      onSchema(r.schema);
      setUndo({ schema: before, afterId: r.chat?.at(-1)?.id ?? "" });
    }
  };

  const undoLast = () => undo && startUndo(async () => {
    const r = await saveSchema(crm.id, undo.schema, draft);
    if (r?.error) return onToast({ tone: "error", text: r.error });
    onSchema(undo.schema);
    setUndo(undefined);
    onToast({ tone: "ok", text: "Last AI change undone" });
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="h-12 shrink-0 px-4 flex items-center justify-between border-b border-line">
        <PaneTitle />
        {chat.length > 0 && (
          <button type="button" className="text-[12px] text-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer"
            onClick={async () => {
              if (!(await confirmDialog({ title: "Clear the conversation?", body: "Only the chat is cleared. Your CRM and its draft stay as they are.", confirmLabel: "Clear chat", tone: "default" }))) return;
              await clearChat(crm.id);
              setChat([]);
              setUndo(undefined);
            }}>
            <RotateCcw className="size-3" /> Clear chat
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-5 space-y-5">
        {chat.length === 0 && !sending && (
          <Bot>Your CRM is ready to shape. Tell me what to change, and I&rsquo;ll update the draft. Nothing goes live until you publish.</Bot>
        )}
        {chat.map((m) => m.role === "user" ? <User key={m.id}>{m.text}</User> : (
          <Bot key={m.id} tone={m.tone}>
            {m.text}
            {m.tone === "upgrade" && (
              <Link href={`${billing}?need=modules`} className="mt-2.5 h-8 px-3 rounded-lg bg-brand text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-brand-ink">
                <Zap className="size-3.5" /> See plans
              </Link>
            )}
            {undo?.afterId === m.id && (
              <button type="button" onClick={undoLast} className="mt-2 flex items-center gap-1 text-[12.5px] text-muted hover:text-ink cursor-pointer"><Undo2 className="size-3.5" /> Undo this change</button>
            )}
          </Bot>
        ))}
        {sending && (
          <>
            <User>{sending}</User>
            <Bot><span className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" /> Updating your CRM…</span></Bot>
          </>
        )}
        <div ref={end} />
      </div>

      <div className="shrink-0 p-3 sm:p-4 border-t border-line bg-white">
        {!sending && chat.length < 6 && (
          <div className="flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:none]">
            {ideas.map((x) => (
              <button key={x} type="button" onClick={() => setText(x)} disabled={!aiOn}
                className="shrink-0 h-7 px-2.5 rounded-full border border-line bg-white text-[12px] text-ink-2 hover:text-brand-ink hover:border-brand/40 transition cursor-pointer disabled:opacity-50">{x}</button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mb-2 text-[13px] text-coral">{error}</p>}
        <Composer value={text} onChange={setText} onSend={() => send()} disabled={!!sending}
          placeholder={aiOn ? "Ask for a change, e.g. “Add a follow-up date to Leads”" : "AI isn't connected yet. Use Modules & fields to edit by hand."} />
      </div>
    </div>
  );
}

// ---- Chat for a new CRM: describe → quick questions → build ----------------------------------

function NewChat({ prompt: initial, name, aiOn, customOn, onBuilding, onChoosing }: {
  prompt?: string; name: string; aiOn: boolean; customOn: boolean; onBuilding: (b: boolean) => void; onChoosing: (b: boolean) => void;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(initial?.trim() || "");
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"describe" | "questions" | "choose" | "building">(initial?.trim() ? "questions" : "describe");
  const [kind, setKind] = useState<"quick" | "custom">("quick");
  useEffect(() => { onChoosing(phase === "choose"); }, [phase, onChoosing]);
  const [qs, setQs] = useState<BuildQuestion[] | null>(null);
  const [answers, setAnswers] = useState<{ q: string; a: string }[]>([]);
  const [own, setOwn] = useState("");
  const [error, setError] = useState<string>();
  const [ex, setEx] = useState(0);
  const [aiError, setAiError] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);
  const sheet = useRef<HTMLInputElement>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState<string>();

  const fromSheet = async (file: File | undefined) => {
    if (!file) return;
    setSheetBusy(true); setSheetError(undefined); onBuilding(true);
    const fd = new FormData();
    fd.set("file", file);
    if (name) fd.set("name", name);
    const r = await createFromSheet(fd).catch(() => ({ error: "Something went wrong. Try again." } as { id?: string; error?: string }));
    if (r.id) return router.replace(`/build/${r.id}`);
    onBuilding(false); setSheetBusy(false);
    setSheetError(r.error ?? "Something went wrong. Try again.");
    if (sheet.current) sheet.current.value = "";
  };

  // The description arrives in the URL from the home page; keep it out of the address bar after that.
  useEffect(() => { if (initial) window.history.replaceState(null, "", "/build"); }, [initial]);
  useEffect(() => {
    if (phase !== "questions" || asked.current || !prompt) return;
    asked.current = true;
    getQuestions(prompt).then((r) => { setQs(r.questions); setAiError(r.error); }).catch(() => setQs([]));
  }, [phase, prompt]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [answers.length, qs, phase, error]);

  const build = async (all: { q: string; a: string }[], how: "quick" | "custom" = "quick") => {
    setKind(how);
    setPhase("building");
    onBuilding(true);
    setError(undefined);
    const input = { prompt, answers: all, name: name || undefined };
    const r = await (how === "custom" ? createCustomCrm(input) : createFromChat(input)).catch(() => ({ error: "Something went wrong. Try again." } as { id?: string; error?: string }));
    if (r.id) return router.replace(`/build/${r.id}`);
    onBuilding(false);
    setPhase(customOn ? "choose" : "questions");
    setError(r.error ?? "Something went wrong. Try again.");
  };
  // With Custom CRMs switched on, ask how to build once the questions are done.
  const finish = (all: { q: string; a: string }[]) => (customOn ? setPhase("choose") : void build(all));

  const answer = (a: string) => {
    if (!qs) return;
    const next = [...answers, { q: qs[answers.length].q, a }];
    setAnswers(next);
    setOwn("");
    if (next.length >= qs.length) finish(next);
  };

  const current = qs && answers.length < qs.length && phase === "questions" && !error ? qs[answers.length] : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="h-12 shrink-0 px-4 flex items-center gap-3 border-b border-line">
        <PaneTitle />
        <Steps at={phase === "describe" ? 0 : phase === "questions" ? 1 : 2} />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-5 space-y-5">
        {phase === "describe" && !prompt ? (
          <div className="pt-2 sm:pt-6">
            <span className="size-11 rounded-2xl bg-gradient-to-br from-brand to-[#7b61ff] text-white grid place-items-center shadow-[0_10px_24px_-10px_rgba(51,85,255,.7)]"><Sparkles className="size-5" /></span>
            <h2 className="mt-4 text-[22px] leading-tight font-semibold tracking-[-0.02em]">What should your CRM do?</h2>
            <p className="mt-2 text-[14px] text-muted leading-relaxed">Describe your business and how your team works. I&rsquo;ll ask two or three quick questions, then build it. Nothing goes live until you publish.</p>
            <div className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-faint"><span className={clsx("size-1.5 rounded-full", aiOn ? "bg-mint" : "bg-amber")} />{aiOn ? "Drafted by AI" : "Template match mode"}</div>
            <div className="mt-6 text-[11px] font-semibold uppercase tracking-[.08em] text-faint">Start from an example</div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {STARTERS.map(({ icon: I, label, text: full }) => (
                <button key={label} type="button" onClick={() => setText(full)}
                  className={clsx("group flex items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-left text-[13.5px] transition cursor-pointer",
                    text === full ? "border-brand/50 ring-2 ring-brand/10" : "border-line hover:border-brand/35 hover:shadow-[0_6px_16px_-10px_rgba(15,23,42,.35)]")}>
                  <span className="size-7 shrink-0 rounded-lg bg-paper text-ink-2 grid place-items-center group-hover:bg-brand-soft group-hover:text-brand transition"><I className="size-3.5" /></span>
                  <span className="font-medium truncate">{label}</span>
                </button>
              ))}
            </div>
            <div className="mt-5 text-[11px] font-semibold uppercase tracking-[.08em] text-faint">Or start from your spreadsheet</div>
            <input ref={sheet} type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void fromSheet(e.target.files?.[0])} />
            <button type="button" onClick={() => sheet.current?.click()} disabled={sheetBusy}
              className="mt-2.5 w-full flex items-center gap-3 rounded-xl border border-dashed border-line-strong bg-white px-3.5 py-3 text-left transition cursor-pointer hover:border-brand/45 hover:bg-brand-soft/40 disabled:opacity-60 disabled:cursor-wait">
              <span className="size-8 shrink-0 rounded-lg bg-mint-soft text-mint grid place-items-center">{sheetBusy ? <Loader2 className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}</span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-medium">{sheetBusy ? "Building from your sheet…" : "Upload a CSV"}</span>
                <span className="block text-[12px] text-muted">Columns become fields and rows become records. From Excel or Google Sheets, save as CSV.</span>
              </span>
            </button>
            {sheetError && <p role="alert" className="mt-2 text-[12.5px] text-coral">{sheetError}</p>}
          </div>
        ) : (
          <Bot>Hi! Describe your business and how your team works. I&rsquo;ll ask a few quick questions, then build your CRM. You&rsquo;ll see it on the right and can change anything before it goes live.</Bot>
        )}
        {prompt && <User>{prompt}</User>}
        {prompt && phase !== "describe" && <Bot>I&rsquo;ll ask a couple of quick questions so the CRM fits how you work.</Bot>}
        {prompt && !qs && phase === "questions" && <Bot><span className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" /> Thinking…</span></Bot>}
        {aiError && qs && <Bot tone="error">The AI couldn&rsquo;t answer, so these are general questions. {aiError}</Bot>}
        {answers.map((x, i) => (
          <div key={i} className="space-y-4"><Bot>{x.q}</Bot><User>{x.a || <span className="text-muted italic">Skipped</span>}</User></div>
        ))}

        {current && qs && (
          <div className="rounded-2xl border border-line bg-white shadow-[0_12px_32px_-18px_rgba(15,23,42,.35)] p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-medium text-muted">Question {answers.length + 1} of {qs.length}</span>
              <span className="ml-auto flex gap-1">
                {qs.map((_, i) => <span key={i} className={clsx("h-1 w-5 rounded-full transition-colors", i <= answers.length ? "bg-brand" : "bg-black/[.08]")} />)}
              </span>
            </div>
            <div className="mt-2 font-semibold text-[15.5px] leading-snug">{current.q}</div>
            <div className="mt-3 space-y-1.5">
              {current.options.map((o, i) => (
                <button key={o} type="button" onClick={() => answer(o)}
                  className="w-full flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left text-[14px] hover:bg-brand-soft/50 hover:border-brand/20 transition cursor-pointer group">
                  <span className="size-6 shrink-0 rounded-md border border-line grid place-items-center text-[12px] text-muted group-hover:border-brand/40 group-hover:text-brand">{i + 1}</span>
                  {o}
                </button>
              ))}
              <form onSubmit={(e) => { e.preventDefault(); if (own.trim()) answer(own.trim()); }} className="flex items-center gap-3 px-2.5 py-1">
                <span className="size-6 shrink-0 rounded-md border border-line grid place-items-center text-[12px] text-muted">{current.options.length + 1}</span>
                <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={300} placeholder="Describe in your own words…" aria-label="Your own answer"
                  className="flex-1 h-9 rounded-lg border border-line px-3 text-[14px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
              </form>
            </div>
            <div className="mt-3 pt-3 border-t border-line flex justify-end gap-4 text-[13px]">
              <button type="button" onClick={() => finish(answers)} className="text-muted hover:text-ink cursor-pointer">Skip all and build</button>
              <button type="button" onClick={() => answer("")} className="text-muted hover:text-ink cursor-pointer">Skip</button>
            </div>
          </div>
        )}

        {phase === "choose" && !error && (
          <div className="space-y-3">
            <Bot>Thanks, I have what I need. How should I build it?</Bot>
            <BuildChoice tone="quick" icon={Zap} title="Quick CRM" tag="Ready in seconds" badge="Recommended"
              text="A ready-to-use CRM that runs in BeyonCRM. Shape it any time by chat or by hand."
              points={["Modules, fields and a sales pipeline", "Team roles, security and audit log built in", "Change it instantly, publish when ready"]}
              free="Free: up to 3 modules" cta="Build Quick CRM" onClick={() => void build(answers, "quick")} />
            <BuildChoice tone="custom" icon={Code2} title="Custom CRM" tag="A few minutes"
              text="The AI writes a complete CRM app just for you, with any screen or workflow you describe."
              points={["Dashboards, calendars, portals, anything", "Change it by chat, with versions to go back", "Its own sign-in, database and web address"]}
              free="Free: first version + 2 changes" cta="Build Custom CRM" onClick={() => void build(answers, "custom")} />
            <p className="px-1 text-[12px] text-faint">Not sure? Start with Quick CRM. You can build a Custom CRM later.</p>
          </div>
        )}
        {phase === "building" && (
          <Bot><span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin text-brand" /> {kind === "custom" ? "Starting your Custom CRM…" : "Building your CRM: modules, fields and pipeline…"}</span></Bot>
        )}
        {error && (
          <Bot tone="error">
            {error}
            <button type="button" onClick={() => (customOn ? (setError(undefined), setPhase("choose")) : void build(answers))} className="mt-2 flex items-center gap-1 text-[12.5px] font-medium text-ink hover:underline cursor-pointer"><RotateCcw className="size-3.5" /> Try again</button>
          </Bot>
        )}
        <div ref={end} />
      </div>

      {phase === "describe" && (
        <div className="shrink-0 p-3 sm:p-4 border-t border-line bg-white">
          <div className="flex gap-1.5 pb-2.5">
            <button type="button" onClick={() => { setText(EXAMPLES[ex % EXAMPLES.length]); setEx((i) => i + 1); }}
              className="h-7 px-2.5 rounded-full border border-line bg-white text-[12px] text-ink-2 hover:text-brand-ink hover:border-brand/40 transition inline-flex items-center gap-1 cursor-pointer">
              <Sparkles className="size-3" /> Inspire me
            </button>
            <Link href="/app#templates" className="h-7 px-2.5 rounded-full border border-line bg-white text-[12px] text-ink-2 hover:text-brand-ink hover:border-brand/40 transition inline-flex items-center gap-1"><LayoutTemplate className="size-3" /> Start from a template</Link>
          </div>
          <Composer value={text} onChange={setText} rows={3} placeholder="e.g. A dental clinic: patients, appointments, treatments and payments"
            onSend={() => { if (text.trim().length >= 12) { setPrompt(text.trim()); setText(""); setPhase("questions"); } }}
            hint={text.trim().length > 0 && text.trim().length < 12 ? "A few more words, please." : undefined} />
        </div>
      )}
    </div>
  );
}

// ---- Small pieces --------------------------------------------------------------------------------

function PaneTitle() {
  return (
    <span className="text-[13.5px] font-semibold inline-flex items-center gap-2">
      <span className="size-6 rounded-md bg-brand-soft text-brand grid place-items-center"><Sparkles className="size-3.5" /></span> AI builder
    </span>
  );
}

/** Describe → Questions → Build, so people know how far along they are. */
function Steps({ at }: { at: number }) {
  return (
    <ol className="ml-auto flex items-center gap-1.5 text-[11.5px]" aria-label="Steps">
      {["Describe", "Questions", "Build"].map((l, i) => (
        <li key={l} className="flex items-center gap-1.5" aria-current={i === at ? "step" : undefined}>
          {i > 0 && <span className={clsx("h-px w-3", i <= at ? "bg-brand/50" : "bg-line-strong")} />}
          <span className={clsx("size-[18px] rounded-full grid place-items-center text-[10px] font-semibold transition-colors",
            i < at ? "bg-brand text-white" : i === at ? "bg-brand-soft text-brand ring-1 ring-brand/30" : "bg-black/[.05] text-faint")}>
            {i < at ? <Check className="size-2.5" strokeWidth={3} /> : i + 1}
          </span>
          <span className={clsx("max-sm:hidden", i === at ? "font-medium text-ink" : "text-faint")}>{l}</span>
        </li>
      ))}
    </ol>
  );
}

function BuildChoice({ tone, icon: I, title, tag, badge, text, points, free, cta, onClick }: {
  tone: "quick" | "custom"; icon: typeof Sparkles; title: string; tag: string; badge?: string; text: string;
  points: string[]; free: string; cta: string; onClick: () => void;
}) {
  const custom = tone === "custom";
  return (
    <div className={clsx("rounded-2xl p-px transition-shadow hover:shadow-[0_14px_34px_-18px_rgba(15,23,42,.45)]",
      custom ? "bg-gradient-to-br from-[#7c3aed]/45 via-brand/25 to-transparent" : "bg-line")}>
      <div className="rounded-[15px] bg-white p-4">
        <div className="flex items-start gap-3">
          <span className={clsx("size-10 shrink-0 rounded-xl grid place-items-center",
            custom ? "bg-gradient-to-br from-[#7c3aed] to-brand text-white" : "bg-brand-soft text-brand")}>
            <I className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[15px]">{title}</span>
              {badge && <span className="h-5 px-1.5 rounded-md bg-mint-soft text-mint text-[11px] font-semibold inline-flex items-center">{badge}</span>}
              <span className="ml-auto text-[11.5px] text-faint">{tag}</span>
            </div>
            <p className="mt-0.5 text-[13px] text-muted leading-snug">{text}</p>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5 pl-[52px]">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[13px]">
              <Check className={clsx("size-3.5 mt-[3px] shrink-0", custom ? "text-[#7c3aed]" : "text-brand")} /> {p}
            </li>
          ))}
        </ul>
        <div className="mt-4 pl-[52px] flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-muted">{free}</span>
          <button type="button" onClick={onClick}
            className={clsx("ml-auto h-9 pl-3.5 pr-3 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors",
              custom ? "bg-white border border-line-strong text-ink hover:bg-paper" : "bg-ink text-white hover:bg-ink-2")}>
            {cta} <ArrowRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function NavButton({ icon: I, active, onClick, disabled, children }: { icon: typeof Sparkles; active: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-current={active ? "page" : undefined}
      className={clsx("w-full h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
        active ? "bg-white text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,.06),0_0_0_1px_rgba(15,23,42,.05)]" : "text-ink-2 hover:bg-black/[.04]")}>
      <I className={clsx("size-4", active && "text-brand")} /> {children}
    </button>
  );
}

function NavLink({ icon: I, href, children }: { icon: typeof Sparkles; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] text-ink-2 hover:bg-black/[.04] hover:text-ink transition">
      <I className="size-4 text-muted group-hover:text-ink transition" /> {children}
      <ArrowRight className="ml-auto size-3.5 text-faint opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
    </Link>
  );
}

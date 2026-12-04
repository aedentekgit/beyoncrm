"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  AppWindow, Blocks, Check, ChevronDown, Code2, ExternalLink, Eye, Globe, Loader2, Lock, MessageSquare, Plus, RefreshCw, Rocket, Zap,
} from "lucide-react";
import type { StudioApp } from "@/lib/types";
import { confirmDialog } from "../confirm-dialog";
import { Bot, Composer, User } from "./chat-bits";
import { studioCreate, studioDeploy, studioPoll, studioPrompt } from "@/app/build/studio-actions";

export interface StudioSetup {
  /** The CRM's plan includes Code Studio (Pro and Business). */
  allowed: boolean;
  /** A Totalum key is configured on this server. */
  configured: boolean;
  /** Apps this CRM's plan allows. */
  limit: number;
  planName: string;
  apps: StudioApp[];
}

const POLL_MS = 12_000;

const STAGES: Record<string, string> = {
  queued: "Waiting to start", sandbox: "Preparing a workspace", starting: "Starting", thinking: "Planning the app",
  working: "Writing code", build: "Building", deploy: "Updating the preview", fixing: "Fixing a problem it found",
  "wrapping-up": "Finishing up", "entry-page": "Finishing the home page", restoring: "Restoring an older version",
};

const IDEAS = [
  ["Customer portal", "A portal where my customers sign in, see their orders and invoices, and send us a support request."],
  ["Quote builder", "A quote generator: pick a customer, add line items with tax, and download a branded PDF quote."],
  ["Booking page", "A public booking page where people choose a service and a time slot, and we get the booking by e-mail."],
  ["Field sales app", "A mobile-friendly app for field sales reps to log visits, take notes and photos, and see today's route."],
] as const;

export function Studio({ crmId, billing, setup, onExit }: { crmId: string; billing: string; setup: StudioSetup; onExit: () => void }) {
  const [apps, setApps] = useState<StudioApp[]>(setup.apps);
  const [selId, setSelId] = useState<string | undefined>(setup.apps.at(-1)?.projectId);
  const [creating, setCreating] = useState(setup.apps.length === 0);
  const [view, setView] = useState<"chat" | "preview">("chat");
  const [error, setError] = useState<{ text: string; upgrade?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const sel = creating ? undefined : apps.find((a) => a.projectId === selId);

  const put = (app?: StudioApp) => {
    if (!app) return;
    setApps((list) => {
      const prev = list.find((a) => a.projectId === app.projectId);
      // The build just finished: show the new version.
      if (prev?.agent === "building" && app.agent !== "building") setFrameKey((k) => k + 1);
      return list.some((a) => a.projectId === app.projectId) ? list.map((a) => (a.projectId === app.projectId ? app : a)) : [...list, app];
    });
  };

  // Free status calls: once when an app is opened, then every 12 s while it builds or publishes.
  const active = sel && (sel.agent === "building" || sel.deploy?.status === "deploying");
  const pid = sel?.projectId;
  useEffect(() => {
    if (!pid || !setup.allowed || !setup.configured) return;
    let stop = false;
    const tick = async () => {
      const r = await studioPoll(crmId, pid).catch(() => null);
      if (!stop && r?.app) put(r.app);
    };
    if (!active) { void tick(); return () => { stop = true; }; }
    const t = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, [pid, active]);

  if (!setup.allowed) return <Locked billing={billing} planName={setup.planName} onExit={onExit} />;

  const create = async (label: string, brief: string) => {
    setBusy(true);
    setError(undefined);
    const r = await studioCreate(crmId, { label, brief }).catch(() => ({ error: "Something went wrong. Try again." } as { error: string; upgrade?: boolean; app?: StudioApp }));
    setBusy(false);
    if (r.error) return setError({ text: r.error, upgrade: r.upgrade });
    put(r.app);
    setSelId(r.app!.projectId);
    setCreating(false);
  };

  const publishApp = async () => {
    if (!sel) return;
    const ok = await confirmDialog({
      title: sel.liveUrl ? `Publish the latest version of ${sel.label}?` : `Publish ${sel.label}?`,
      body: sel.liveUrl ? "Your live app is replaced by what you see in the preview now." : "It gets a public address that anyone with the link can open. You can keep changing it and publish again.",
      confirmLabel: "Publish app", tone: "default",
    });
    if (!ok) return;
    setBusy(true);
    const r = await studioDeploy(crmId, sel.projectId);
    setBusy(false);
    if (r.error) return setError({ text: r.error });
    put(r.app);
  };

  return (
    <>
      <main className={clsx("min-w-0 shrink-0 flex flex-col bg-white border-r border-black/[.06] lg:w-[440px] xl:w-[480px]", view === "preview" ? "max-lg:hidden" : "max-lg:flex-1")}>
        <div className="lg:hidden flex gap-1 p-2 border-b border-line">
          <button type="button" onClick={onExit} className="flex-1 h-8 rounded-lg text-[13px] text-muted inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Blocks className="size-3.5" /> Builder
          </button>
          {([["chat", "Chat", MessageSquare], ["preview", "Preview", Eye]] as const).map(([p, l, I]) => (
            <button key={p} type="button" onClick={() => setView(p)} disabled={p === "preview" && !sel}
              className={clsx("flex-1 h-8 rounded-lg text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40", view === p ? "bg-paper font-medium" : "text-muted")}>
              <I className="size-3.5" /> {l}
            </button>
          ))}
        </div>

        <div className="h-11 shrink-0 px-3 flex items-center gap-2 border-b border-line">
          <Code2 className="size-3.5 text-brand ml-1" />
          {apps.length > 0 ? (
            <label className="relative min-w-0">
              <span className="sr-only">App</span>
              <select value={creating ? "" : selId} onChange={(e) => { setSelId(e.target.value); setCreating(false); setError(undefined); }}
                className="appearance-none max-w-[220px] h-8 pl-2 pr-7 rounded-lg bg-transparent hover:bg-black/[.03] text-[13px] font-medium truncate cursor-pointer outline-none focus:ring-2 focus:ring-brand/30">
                {creating && <option value="">New app</option>}
                {apps.map((a) => <option key={a.projectId} value={a.projectId}>{a.label}</option>)}
              </select>
              <ChevronDown className="size-3.5 text-muted absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </label>
          ) : <span className="text-[13px] font-medium">Code Studio</span>}
          <span className="ml-auto text-[11.5px] text-faint">{apps.length}/{setup.limit} apps</span>
          {!creating && (
            <button type="button" onClick={() => { setCreating(true); setError(undefined); }} disabled={!setup.configured}
              className="h-7 px-2.5 rounded-full border border-line text-[12px] font-medium inline-flex items-center gap-1 hover:bg-paper cursor-pointer disabled:opacity-50">
              <Plus className="size-3.5" /> New app
            </button>
          )}
        </div>

        {!setup.configured ? (
          <div className="p-5"><Bot tone="error">Code Studio isn&rsquo;t switched on for this server yet. Contact support.</Bot></div>
        ) : creating || !sel ? (
          <NewApp busy={busy} error={error} billing={billing} full={apps.length >= setup.limit} limit={setup.limit} planName={setup.planName}
            onCancel={apps.length ? () => { setCreating(false); setError(undefined); } : undefined} onCreate={create} />
        ) : (
          <AppChat key={sel.projectId} app={sel} crmId={crmId} onApp={put} />
        )}
      </main>

      <section className={clsx("flex-1 min-w-0 flex flex-col bg-[#f7f7f5]", view === "preview" ? "max-lg:flex" : "max-lg:hidden")}>
        <AppPreview app={sel} frameKey={frameKey} reload={() => setFrameKey((k) => k + 1)} busy={busy} onPublish={publishApp} />
        {error && !creating && (
          <p role="alert" className="mx-4 mb-3 -mt-1 text-[13px] text-coral">{error.text}</p>
        )}
      </section>
    </>
  );
}

// ---- Locked (Free and Starter) -------------------------------------------------------------------

function Locked({ billing, planName, onExit }: { billing: string; planName: string; onExit: () => void }) {
  return (
    <>
      <main className="min-w-0 shrink-0 flex flex-col bg-white border-r border-black/[.06] max-lg:flex-1 lg:w-[440px] xl:w-[480px]">
        <div className="h-11 shrink-0 px-4 flex items-center border-b border-line text-[13px] font-medium gap-1.5">
          <Code2 className="size-3.5 text-brand" /> Code Studio
          <button type="button" onClick={onExit} className="lg:hidden ml-auto text-[12.5px] text-muted hover:text-ink cursor-pointer">Back to builder</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="rounded-2xl border border-line p-5">
            <span className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center"><Lock className="size-4" /></span>
            <h2 className="mt-3 font-semibold text-[16px]">Build custom apps for your CRM</h2>
            <p className="mt-1.5 text-[14px] text-muted leading-relaxed">
              When modules and fields aren&rsquo;t enough, describe an app in chat: a customer portal, a quote builder, a booking page.
              An AI agent builds it, you see it live on the right, ask for changes, and publish it to its own web address.
            </p>
            <ul className="mt-4 space-y-2 text-[13.5px]">
              {["Pro: 3 apps per CRM", "Business: 10 apps per CRM", "Change it any time by chatting", "Publish with one click"].map((x) => (
                <li key={x} className="flex items-center gap-2"><Check className="size-4 text-mint" /> {x}</li>
              ))}
            </ul>
            <Link href={`${billing}?need=studio`} className="mt-5 h-9 px-4 rounded-full bg-brand text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-brand-ink">
              <Zap className="size-3.5" /> See Pro and Business
            </Link>
            <p className="mt-3 text-[12px] text-faint">You&rsquo;re on {planName}.</p>
          </div>
        </div>
      </main>
      <section className="max-lg:hidden flex-1 min-w-0 grid place-items-center bg-[#f7f7f5] p-8">
        <div className="text-center max-w-xs">
          <span className="mx-auto size-14 rounded-2xl bg-white border border-line grid place-items-center text-faint"><AppWindow className="size-6" /></span>
          <p className="mt-3 text-[13.5px] text-muted">Your app&rsquo;s live preview shows here.</p>
        </div>
      </section>
    </>
  );
}

// ---- New app -------------------------------------------------------------------------------------

function NewApp({ busy, error, billing, full, limit, planName, onCancel, onCreate }: {
  busy: boolean; error?: { text: string; upgrade?: boolean }; billing: string; full: boolean; limit: number; planName: string;
  onCancel?: () => void; onCreate: (label: string, brief: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [brief, setBrief] = useState("");
  const ok = label.trim().length >= 2 && brief.trim().length >= 20;

  return (
    <form className="flex-1 min-h-0 overflow-y-auto px-4 py-5 space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) onCreate(label.trim(), brief.trim()); }}>
      <Bot>Describe the app you want, and I&rsquo;ll build a first version. It gets its own pages and database, and uses your CRM&rsquo;s modules as a starting point. You can change anything afterwards by chatting.</Bot>
      {full ? (
        <Bot tone="upgrade">
          This CRM has all {limit} apps the {planName} plan includes.{planName !== "Business" && " Business includes 10."}
          {planName !== "Business" && (
            <Link href={`${billing}?need=studio`} className="mt-2.5 h-8 px-3 rounded-lg bg-brand text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-brand-ink"><Zap className="size-3.5" /> See plans</Link>
          )}
        </Bot>
      ) : (
        <div className="rounded-2xl border border-line bg-white shadow-[0_8px_24px_-16px_rgba(15,23,42,.3)] p-4 space-y-3">
          <div>
            <label htmlFor="app-name" className="text-[12.5px] font-medium">App name</label>
            <input id="app-name" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Customer portal"
              className="mt-1 w-full h-9 rounded-lg border border-line px-3 text-[14px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
          </div>
          <div>
            <label htmlFor="app-brief" className="text-[12.5px] font-medium">What should it do?</label>
            <textarea id="app-brief" value={brief} onChange={(e) => setBrief(e.target.value)} rows={5} maxLength={4000}
              placeholder="Who uses it, what they can see and do, and anything it should send or calculate."
              className="mt-1 w-full resize-none rounded-lg border border-line px-3 py-2 text-[14px] leading-relaxed outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {IDEAS.map(([l, b]) => (
                <button key={l} type="button" onClick={() => { setLabel(l); setBrief(b); }}
                  className="h-7 px-2.5 rounded-full border border-line text-[12px] text-muted hover:text-ink hover:border-line-strong cursor-pointer">{l}</button>
              ))}
            </div>
          </div>
          {error && (
            <p role="alert" className="text-[13px] text-coral">
              {error.text}{" "}
              {error.upgrade && <Link href={`${billing}?need=studio`} className="font-medium underline underline-offset-2">See plans</Link>}
            </p>
          )}
          <div className="flex items-center justify-end gap-3 pt-1">
            {onCancel && <button type="button" onClick={onCancel} className="text-[13px] text-muted hover:text-ink cursor-pointer">Cancel</button>}
            <button type="submit" disabled={!ok || busy}
              className="h-9 px-4 rounded-full bg-ink text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-ink-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Code2 className="size-4" />} {busy ? "Starting…" : "Build app"}
            </button>
          </div>
          <p className="text-[11.5px] text-faint">The first version takes a few minutes. You can leave this page; the build keeps going.</p>
        </div>
      )}
    </form>
  );
}

// ---- Chat with one app ---------------------------------------------------------------------------

export function AppChat({ app, crmId, onApp }: { app: StudioApp; crmId: string; onApp: (a?: StudioApp) => void }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  const building = app.agent === "building";
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [app.chat.length, building]);

  const send = async () => {
    const msg = text.trim();
    if (!msg || sending || building) return;
    setSending(true);
    setError(undefined);
    const r = await studioPrompt(crmId, app.projectId, msg).catch(() => ({ error: "Something went wrong. Try again." } as { error: string; app?: StudioApp }));
    setSending(false);
    if (r.error) return setError(r.error);
    setText("");
    onApp(r.app);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 space-y-4">
        {app.chat.map((m) => m.role === "user" ? <User key={m.id}>{m.text}</User> : <Bot key={m.id} tone={m.tone}>{m.text}</Bot>)}
        {building && (
          <Bot>
            <span className="inline-flex items-center gap-2 text-muted">
              <Loader2 className="size-4 animate-spin text-brand" /> {STAGES[app.stage ?? ""] ?? "Working on it"}…
            </span>
          </Bot>
        )}
        <div ref={end} />
      </div>
      <div className="shrink-0 p-3 border-t border-line">
        {error && <p role="alert" className="mb-2 text-[13px] text-coral">{error}</p>}
        <Composer value={text} onChange={setText} onSend={send} disabled={sending || building}
          placeholder={building ? "Wait for this change to finish…" : "Ask for a change, e.g. “Add a contact form on the home page”"}
          hint={building ? "You can send the next change when this one is done." : undefined} />
      </div>
    </div>
  );
}

// ---- Preview -------------------------------------------------------------------------------------

export function AppPreview({ app, frameKey, reload, busy, onPublish, hidePublish }: {
  app?: StudioApp; frameKey: number; reload: () => void; busy: boolean; onPublish: () => void; hidePublish?: boolean;
}) {
  const building = app?.agent === "building";
  const deploying = app?.deploy?.status === "deploying";
  const url = app?.previewUrl;

  return (
    <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 gap-3">
      <div className="h-11 shrink-0 flex items-center gap-2 rounded-xl bg-white border border-line px-2.5">
        <span className={clsx("size-2 rounded-full shrink-0", !app ? "bg-black/15" : building ? "bg-amber animate-pulse" : app.agent === "error" ? "bg-coral" : "bg-mint")} />
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted font-mono">{url ? url.replace(/^https?:\/\//, "") : app ? "Preview not ready yet" : "No app selected"}</span>
        {url && (
          <>
            <button type="button" onClick={reload} aria-label="Reload preview" className="size-8 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-black/[.04] cursor-pointer"><RefreshCw className="size-3.5" /></button>
            <a href={url} target="_blank" rel="noreferrer" aria-label="Open preview in a new tab" className="size-8 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-black/[.04]"><ExternalLink className="size-3.5" /></a>
          </>
        )}
        {app?.liveUrl && (
          <a href={app.liveUrl} target="_blank" rel="noreferrer" className="max-sm:hidden h-8 px-2.5 rounded-full border border-mint/30 bg-mint-soft text-mint text-[12.5px] font-medium inline-flex items-center gap-1.5">
            <Globe className="size-3.5" /> Live
          </a>
        )}
        {app && !hidePublish && (
          <button type="button" onClick={onPublish} disabled={!url || building || deploying || busy}
            className="h-8 pl-2.5 pr-3 rounded-full bg-ink text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-ink-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
            {deploying ? <Loader2 className="size-3.5 animate-spin" /> : <Rocket className="size-3.5" />}
            {deploying ? "Publishing…" : app.liveUrl ? "Publish changes" : "Publish app"}
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 rounded-xl overflow-hidden bg-white border border-line relative">
        {url ? (
          <iframe key={`${url}#${frameKey}`} src={url} title={`${app?.label} preview`} className="absolute inset-0 size-full"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads" />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-8">
            <div className="text-center max-w-xs">
              <span className="mx-auto size-14 rounded-2xl bg-paper border border-line grid place-items-center text-faint">
                {building ? <Loader2 className="size-6 animate-spin text-brand" /> : <AppWindow className="size-6" />}
              </span>
              <p className="mt-3 text-[13.5px] text-muted">
                {building ? `${STAGES[app?.stage ?? ""] ?? "Building"}… The first version takes a few minutes.` : app ? "The preview appears here once the app is built." : "Describe an app on the left to start."}
              </p>
            </div>
          </div>
        )}
        {url && building && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-ink/90 text-white text-[12px] px-3 h-7 inline-flex items-center gap-1.5">
            <Loader2 className="size-3 animate-spin" /> Updating…
          </div>
        )}
      </div>
      {url && <p className="text-[11.5px] text-faint -mt-1">If the preview stays blank, open it in a new tab with the arrow button above.</p>}
    </div>
  );
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowLeft, Check, ChevronDown, CreditCard, ExternalLink, Eye, History, Loader2, Lock, MessageSquare, Rocket, Settings, Sparkles, X, Zap,
} from "lucide-react";
import type { PlanId, StudioApp } from "@/lib/types";
import type { AppVersion } from "@/lib/totalum";
import { Logo } from "../ui";
import { confirmDialog } from "../confirm-dialog";
import { AppChat, AppPreview } from "./studio";
import { appRestore, appVersions, studioDeploy, studioPoll } from "@/app/build/studio-actions";

export interface CustomCrm { id: string; name: string; status: "draft" | "live"; app: StudioApp }
export interface CustomPlan { id: PlanId; name: string; canPublish: boolean; freeChanges: number }

const POLL_MS = 12_000;

/**
 * The builder for a Custom CRM: the whole CRM is an app Totalum's AI writes. Chat on the left,
 * the live preview on the right, versions and Publish in the top bar.
 */
export function CustomWorkspace({ crm, plan }: { crm: CustomCrm; plan: CustomPlan }) {
  const router = useRouter();
  const [app, setApp] = useState<StudioApp>(crm.app);
  const [status, setStatus] = useState(crm.status);
  const [view, setView] = useState<"chat" | "preview">("chat");
  const [frameKey, setFrameKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string; upgrade?: boolean }>();
  const billing = `/app/crm/${crm.id}/billing`;

  const put = (next?: StudioApp) => {
    if (!next) return;
    setApp((prev) => {
      if (prev.agent === "building" && next.agent !== "building") setFrameKey((k) => k + 1);
      if (next.deploy?.status === "success" && prev.deploy?.status === "deploying") setStatus("live");
      return next;
    });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), toast.upgrade ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Free status calls: once on open, then every 12 s while it builds, restores or publishes.
  const active = app.agent === "building" || app.deploy?.status === "deploying";
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const r = await studioPoll(crm.id, app.projectId).catch(() => null);
      if (!stop && r?.app) put(r.app);
    };
    if (!active) { void tick(); return () => { stop = true; }; }
    const t = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, [active, crm.id, app.projectId]);

  const upgrade = async (why: "publish" | "changes") => {
    const ok = await confirmDialog(why === "publish"
      ? { title: "Publishing needs a paid plan", body: `On ${plan.name} you can build and preview your CRM. Pick a plan to put it live for your team. Your CRM stays as it is.`, confirmLabel: "See plans", tone: "default" }
      : { title: "More changes need a paid plan", body: `${plan.name} includes the first version and ${plan.freeChanges} changes. Upgrade to keep shaping your CRM by chat.`, confirmLabel: "See plans", tone: "default" });
    if (ok) router.push(`${billing}?need=publish`);
  };

  const publish = async () => {
    if (!plan.canPublish) return void upgrade("publish");
    const ok = await confirmDialog({
      title: app.liveUrl ? "Publish the latest version?" : `Put ${crm.name} live?`,
      body: app.liveUrl ? "Your live CRM is replaced by what you see in the preview now." : "It gets its own web address for your team. You can keep changing it and publish again.",
      confirmLabel: "Publish", tone: "default",
    });
    if (!ok) return;
    setBusy(true);
    const r = await studioDeploy(crm.id, app.projectId);
    setBusy(false);
    if (r.error) return setToast({ tone: "error", text: r.error, upgrade: r.upgrade });
    put(r.app);
  };

  const restore = async (v: AppVersion, label: string) => {
    const ok = await confirmDialog({
      title: `Restore ${label}?`,
      body: "The preview goes back to this version. Your live CRM stays as it is until you publish. Newer versions stay in the list, so you can come back.",
      confirmLabel: "Restore", tone: "default",
    });
    if (!ok) return;
    const r = await appRestore(crm.id, app.projectId, v.id, label);
    if (r.error) return setToast({ tone: "error", text: r.error });
    put(r.app);
  };

  const building = app.agent === "building";
  const deploying = app.deploy?.status === "deploying";
  const used = app.changes ?? 0;

  return (
    <div className="h-dvh flex flex-col bg-[#f7f7f5] text-ink">
      <header className="h-14 shrink-0 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 bg-white border-b border-black/[.06]">
        <Link href="/app" aria-label="Back to home" className="size-8 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-black/[.04]"><ArrowLeft className="size-4" /></Link>
        <Link href="/app" className="max-sm:hidden"><Logo className="!text-[20px]" /></Link>
        <span className="max-sm:hidden h-5 w-px bg-line mx-1" />
        <span className="min-w-0 truncate text-[14.5px] font-semibold">{crm.name}</span>
        <span className={clsx("shrink-0 h-[22px] px-2 rounded-md text-[11.5px] font-medium inline-flex items-center", status === "live" ? "bg-mint-soft text-mint" : "bg-amber-soft text-[#7a5200]")}>
          {status === "live" ? "● Live" : "Draft"}
        </span>
        <span className="max-md:hidden shrink-0 h-[22px] px-2 rounded-md bg-brand-soft text-brand text-[11.5px] font-medium">Custom</span>

        <div className="ml-auto flex items-center gap-2">
          <Versions crmId={crm.id} projectId={app.projectId} disabled={building || deploying} onRestore={restore} />
          {app.liveUrl && (
            <a href={app.liveUrl} target="_blank" rel="noreferrer" className="max-sm:hidden h-9 px-3 rounded-full border border-line-strong bg-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-paper">
              Open <ExternalLink className="size-3.5" />
            </a>
          )}
          <button type="button" onClick={publish} disabled={busy || building || deploying || !app.previewUrl}
            className="h-9 pl-3 pr-3.5 rounded-full bg-ink text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-ink-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
            {busy || deploying ? <Loader2 className="size-4 animate-spin" /> : plan.canPublish ? <Rocket className="size-4" /> : <Lock className="size-3.5" />}
            {deploying ? "Publishing…" : app.liveUrl ? "Publish changes" : "Publish"}
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        <nav className="max-md:hidden w-[212px] shrink-0 flex flex-col border-r border-black/[.06] p-3" aria-label="Builder">
          <div className="px-2 pb-1.5 text-[11.5px] font-medium text-faint">Build</div>
          <span aria-current="page" className="h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] bg-white font-medium shadow-[0_1px_2px_rgba(15,23,42,.06),0_0_0_1px_rgba(15,23,42,.05)]">
            <Sparkles className="size-4 text-brand" /> AI builder
          </span>
          <div className="px-2 pt-5 pb-1.5 text-[11.5px] font-medium text-faint">Manage</div>
          <Link href={billing} className="h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] text-ink-2 hover:bg-black/[.04]"><CreditCard className="size-4" /> Plan &amp; billing</Link>
          <Link href={`/app/crm/${crm.id}/general`} className="h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[13.5px] text-ink-2 hover:bg-black/[.04]"><Settings className="size-4" /> Settings</Link>

          <div className="mt-auto rounded-xl border border-line bg-white p-3">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-medium">{plan.name} plan</span>
              {!plan.canPublish && <span className={clsx(used >= plan.freeChanges ? "text-[#7a5200]" : "text-muted")}>{Math.min(used, plan.freeChanges)}/{plan.freeChanges} changes</span>}
            </div>
            {plan.canPublish ? (
              <p className="mt-2 text-[12px] text-muted leading-snug">Change your CRM by chat and publish whenever you&rsquo;re ready.</p>
            ) : (
              <>
                <div className="mt-2 h-1.5 rounded-full bg-black/[.06] overflow-hidden">
                  <div className={clsx("h-full rounded-full", used >= plan.freeChanges ? "bg-amber" : "bg-brand")} style={{ width: `${Math.min(100, (used / plan.freeChanges) * 100)}%` }} />
                </div>
                <p className="mt-2.5 text-[12px] text-muted leading-snug">Free includes the first version and {plan.freeChanges} changes. Publishing and more changes need a paid plan.</p>
                <Link href={`${billing}?need=publish`} className="mt-2.5 h-8 w-full rounded-lg bg-brand text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-brand-ink">
                  <Zap className="size-3.5" /> Upgrade
                </Link>
              </>
            )}
          </div>
        </nav>

        <main className={clsx("min-w-0 shrink-0 flex flex-col bg-white border-r border-black/[.06] lg:w-[440px] xl:w-[480px]", view === "preview" ? "max-lg:hidden" : "max-lg:flex-1")}>
          <div className="lg:hidden flex gap-1 p-2 border-b border-line">
            {([["chat", "Chat", MessageSquare], ["preview", "Preview", Eye]] as const).map(([p, l, I]) => (
              <button key={p} type="button" onClick={() => setView(p)}
                className={clsx("flex-1 h-8 rounded-lg text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer", view === p ? "bg-paper font-medium" : "text-muted")}>
                <I className="size-3.5" /> {l}
              </button>
            ))}
          </div>
          <div className="h-11 shrink-0 px-4 flex items-center border-b border-line">
            <span className="text-[13px] font-medium inline-flex items-center gap-1.5"><Sparkles className="size-3.5 text-brand" /> AI builder</span>
            <span className="ml-auto text-[11.5px] text-faint">The AI writes your CRM&rsquo;s code</span>
          </div>
          <AppChat app={app} crmId={crm.id} onApp={put} />
        </main>

        <section className={clsx("flex-1 min-w-0 flex flex-col", view === "preview" ? "max-lg:flex" : "max-lg:hidden")}>
          <AppPreview app={app} frameKey={frameKey} reload={() => setFrameKey((k) => k + 1)} busy={busy} onPublish={publish} hidePublish />
        </section>
      </div>

      {toast && (
        <div role="status" className={clsx("fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,520px)] flex items-center gap-3 rounded-xl px-4 py-3 text-[13.5px] shadow-[0_12px_30px_-10px_rgba(0,0,0,.35)]",
          toast.tone === "ok" ? "bg-ink text-white" : "bg-coral text-white")}>
          {toast.tone === "ok" ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
          <span>{toast.text}</span>
          {toast.upgrade && <Link href={`${billing}?need=publish`} className="shrink-0 underline underline-offset-2 font-medium">See plans</Link>}
        </div>
      )}
    </div>
  );
}

// ---- Versions dropdown --------------------------------------------------------------------------

function Versions({ crmId, projectId, disabled, onRestore }: {
  crmId: string; projectId: string; disabled: boolean; onRestore: (v: AppVersion, label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<AppVersion[] | null>(null);
  const [error, setError] = useState<string>();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setList(null);
    setError(undefined);
    appVersions(crmId, projectId).then((r) => (r.error ? setError(r.error) : setList(r.versions ?? []))).catch(() => setError("Couldn't load the versions."));
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open, crmId, projectId]);

  const total = list?.length ?? 0;
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="h-9 px-3 rounded-full border border-line-strong bg-white text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-paper cursor-pointer">
        <History className="size-3.5" /> <span className="max-sm:hidden">Versions</span> <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-40 w-[min(92vw,360px)] max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(15,23,42,.35)]">
          {error ? <p className="p-3 text-[13px] text-coral">{error}</p>
            : !list ? <p className="p-3 text-[13px] text-muted inline-flex items-center gap-2"><Loader2 className="size-3.5 animate-spin" /> Loading versions…</p>
            : !list.length ? <p className="p-3 text-[13px] text-muted">No saved versions yet. Each finished change is saved as a version.</p>
            : list.map((v, i) => {
              const label = `v${total - i}`;
              return (
                <button key={v.id} type="button" role="menuitem" disabled={i === 0 || disabled}
                  onClick={() => { setOpen(false); onRestore(v, label); }}
                  className="w-full text-left rounded-lg px-2.5 py-2 hover:bg-paper disabled:hover:bg-transparent disabled:cursor-default cursor-pointer">
                  <span className="flex items-center gap-2 text-[13px]">
                    <span className="font-semibold">{label}</span>
                    {i === 0 && <span className="h-[18px] px-1.5 rounded bg-brand-soft text-brand text-[10.5px] font-semibold inline-flex items-center">Latest</span>}
                    {v.restoreOf && <span className="text-[11.5px] text-faint">restored</span>}
                    <span className="ml-auto text-[11.5px] text-faint">{new Date(v.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                  </span>
                  {v.prompt && <span className="mt-0.5 block text-[12px] text-muted line-clamp-2">{v.prompt}</span>}
                  {i > 0 && !disabled && <span className="mt-1 block text-[11.5px] text-brand">Restore this version</span>}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}

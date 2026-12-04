"use client";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import clsx from "clsx";
import { formatMoney, type CurrencyCode } from "@/lib/format";

const WIN = /^(won|paid|enrolled|solved|delivered|booked|sold|closed won|done)$/i;
const LOSS = /^(lost|dropped|overdue|unqualified|cancelled|closed lost)$/i;
const PALETTE = ["#3355ff", "#7c4dff", "#0891b2", "#c98500", "#e0457b", "#0b0d12"];
export const stageColor = (s: string, i: number) => (WIN.test(s) ? "#0fa47a" : LOSS.test(s) ? "#e5483a" : PALETTE[i % PALETTE.length]);

export interface KCard { id: string; title: string; stage: string; sub?: string; value?: number }

export function Kanban({ stages, cards, href, move, editable, money, currency = "USD" }: {
  stages: string[]; cards: KCard[]; href: string; color?: string; editable: boolean; money: boolean;
  /** The CRM's currency for column totals and card values. */
  currency?: CurrencyCode;
  move: (rid: string, stage: string) => Promise<void>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(cards, (s, p: { id: string; stage: string }) => s.map((c) => (c.id === p.id ? { ...c, stage: p.stage } : c)));
  const [, start] = useTransition();
  const fmt = (n: number) => formatMoney(n, currency);
  // Records with an empty or retired stage get their own column instead of vanishing.
  const NONE = "\u0000none";
  const orphaned = optimistic.some((c) => !stages.includes(c.stage));
  const columns = orphaned ? [NONE, ...stages] : stages;
  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {columns.map((st, ci) => {
        const none = st === NONE;
        const i = orphaned ? ci - 1 : ci;
        const cs = none ? optimistic.filter((c) => !stages.includes(c.stage)) : optimistic.filter((c) => c.stage === st);
        const total = cs.reduce((a, c) => a + (c.value ?? 0), 0);
        return (
          <div key={st} className="w-[264px] shrink-0 rounded-xl bg-black/[.035] p-2"
            onDragOver={(e) => editable && !none && e.preventDefault()}
            onDrop={(e) => {
              if (none) return;
              const id = e.dataTransfer.getData("text/plain");
              if (!id) return;
              start(async () => { setOptimistic({ id, stage: st }); await move(id, st); });
            }}>
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-[13px] font-medium flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: none ? "#9aa0ad" : stageColor(st, i) }} />{none ? "No stage" : st}<span className="text-faint font-normal">{cs.length}</span></span>
              {money && <span className="text-[12px] font-mono text-muted">{fmt(total)}</span>}
            </div>
            <div className="space-y-2 min-h-16 mt-1">
              {cs.map((c) => (
                <Link key={c.id} href={`${href}/${c.id}`} draggable={editable} onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                  className={clsx("block card p-3 hover:shadow-pop transition", editable && "cursor-grab active:cursor-grabbing")}>
                  <div className="text-[14px] font-medium">{c.title}</div>
                  {(c.sub || c.value != null) && <div className="text-[12px] text-muted mt-1 flex justify-between gap-2"><span className="truncate">{c.sub}</span>{money && c.value != null && <span className="font-mono">{fmt(c.value)}</span>}</div>}
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

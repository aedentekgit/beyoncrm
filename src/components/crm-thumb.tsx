import type { CrmSchema } from "@/lib/types";
import { Icon } from "./icon";

const STAGE_TONES = ["#94a3b8", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444"];
const AVATARS = ["#f97316", "#06b6d4", "#a855f7", "#22c55e", "#ec4899", "#eab308"];

/**
 * A miniature, decorative product shot of a CRM, drawn from its schema: an app window
 * floating on a tinted backdrop. Only real schema names appear; everything else is shapes.
 */
export function CrmThumb({ name, color, schema }: { name: string; color: string; schema: CrmSchema }) {
  const modules = schema.modules.slice(0, 5);
  const main = schema.modules.find((m) => m.pipelineField) ?? schema.modules[0];
  const stages = main?.fields.find((f) => f.key === main.pipelineField)?.options?.slice(0, 4) ?? [];
  const hasValue = Boolean(main?.valueField);

  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden select-none"
      style={{ background: `linear-gradient(140deg, ${color}26 0%, ${color}0d 45%, #f8fafc 100%)` }}>
      {/* dot grid */}
      <div className="absolute inset-0 opacity-60"
        style={{ backgroundImage: `radial-gradient(${color}33 1px, transparent 1px)`, backgroundSize: "12px 12px", maskImage: "linear-gradient(160deg, black, transparent 70%)" }} />
      {/* glow */}
      <div className="absolute -top-10 -left-10 size-40 rounded-full blur-3xl opacity-40" style={{ background: color }} />

      {/* app window, bleeding off the bottom-right edge */}
      <div className="absolute left-[7%] top-[11%] w-[108%] h-[105%] rounded-tl-[10px] bg-white border border-black/[.07] shadow-[0_24px_48px_-16px_rgba(15,23,42,.35),0_4px_10px_-4px_rgba(15,23,42,.12)] overflow-hidden transition-transform duration-500 group-hover:-translate-y-1 group-hover:-translate-x-1">
        {/* chrome */}
        <div className="h-[18px] flex items-center gap-[3px] px-2 border-b border-black/[.06] bg-[#fafafa]">
          <span className="size-[5px] rounded-full bg-[#ff5f57]" />
          <span className="size-[5px] rounded-full bg-[#febc2e]" />
          <span className="size-[5px] rounded-full bg-[#28c840]" />
          <span className="ml-3 h-[8px] w-[34%] rounded-full bg-black/[.05]" />
        </div>

        <div className="absolute inset-x-0 top-[18px] bottom-0 flex">
          {/* sidebar */}
          <div className="w-[26%] shrink-0 border-r border-black/[.06] bg-[#fbfbfc] px-[6px] py-[7px]">
            <div className="flex items-center gap-[4px] mb-[8px] px-[2px]">
              <span className="size-[11px] rounded-[3px] grid place-items-center text-white text-[6px] font-bold" style={{ background: color }}>{name.slice(0, 1)}</span>
              <span className="text-[7px] font-semibold text-slate-800 truncate">{name}</span>
            </div>
            <div className="space-y-[2px]">
              {modules.map((m) => {
                const on = m.key === main?.key;
                return (
                  <div key={m.key} className="flex items-center gap-[4px] h-[14px] px-[4px] rounded-[4px] text-[6.5px] font-medium"
                    style={on ? { background: `${color}17`, color } : { color: "#64748b" }}>
                    <Icon name={m.icon} className="size-[7px] shrink-0" />
                    <span className="truncate">{m.name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* main */}
          <div className="flex-1 min-w-0 p-[8px]">
            <div className="flex items-center gap-[5px] mb-[7px]">
              <span className="text-[8px] font-semibold text-slate-900 truncate">{main?.name}</span>
              <span className="h-[8px] w-[36px] rounded-full bg-black/[.04] ml-1" />
              <span className="ml-auto h-[11px] px-[6px] rounded-full grid place-items-center text-white text-[6px] font-semibold" style={{ background: color }}>+ New</span>
            </div>

            {stages.length >= 2 ? (
              <div className="grid gap-[5px]" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0,1fr))` }}>
                {stages.map((s, i) => {
                  const tone = STAGE_TONES[i % STAGE_TONES.length];
                  const n = Math.max(1, 3 - (i % 3));
                  return (
                    <div key={s} className="rounded-[5px] bg-slate-50 border border-black/[.04] p-[3px]">
                      <div className="flex items-center gap-[3px] px-[2px] h-[10px] mb-[3px]">
                        <span className="size-[4px] rounded-full shrink-0" style={{ background: tone }} />
                        <span className="text-[5.5px] font-semibold text-slate-600 truncate">{s}</span>
                        <span className="ml-auto text-[5px] text-slate-400 tabular-nums">{n}</span>
                      </div>
                      <div className="space-y-[3px]">
                        {Array.from({ length: n }).map((_, j) => (
                          <div key={j} className="rounded-[4px] bg-white border border-black/[.05] shadow-[0_1px_2px_rgba(15,23,42,.06)] p-[4px]">
                            <div className="h-[3px] rounded-full bg-slate-700/70" style={{ width: `${55 + ((i * 2 + j) % 3) * 15}%` }} />
                            <div className="h-[2.5px] rounded-full bg-slate-300/80 mt-[3px]" style={{ width: `${35 + ((i + j) % 3) * 10}%` }} />
                            <div className="flex items-center justify-between mt-[4px]">
                              <span className="size-[7px] rounded-full ring-1 ring-white" style={{ background: AVATARS[(i + j) % AVATARS.length] }} />
                              {hasValue
                                ? <span className="h-[5px] w-[16px] rounded-full" style={{ background: `${tone}33` }} />
                                : <span className="h-[5px] w-[10px] rounded-full bg-slate-100" />}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[5px] border border-black/[.06] overflow-hidden">
                <div className="h-[11px] bg-slate-50 border-b border-black/[.05] flex items-center gap-[6px] px-[6px]">
                  <span className="h-[2.5px] w-[22%] rounded-full bg-slate-300" />
                  <span className="h-[2.5px] w-[18%] rounded-full bg-slate-300 ml-auto" />
                  <span className="h-[2.5px] w-[14%] rounded-full bg-slate-300" />
                </div>
                {Array.from({ length: 6 }).map((_, r) => (
                  <div key={r} className="h-[14px] flex items-center gap-[5px] px-[6px] border-b border-black/[.04] last:border-0">
                    <span className="size-[7px] rounded-full shrink-0" style={{ background: AVATARS[r % AVATARS.length] }} />
                    <span className="h-[3px] rounded-full bg-slate-700/60" style={{ width: `${18 + (r % 3) * 6}%` }} />
                    <span className="h-[2.5px] rounded-full bg-slate-300/80 ml-auto" style={{ width: `${16 + (r % 2) * 6}%` }} />
                    <span className="h-[6px] w-[14%] rounded-full" style={{ background: `${STAGE_TONES[(r + 1) % STAGE_TONES.length]}2e` }} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

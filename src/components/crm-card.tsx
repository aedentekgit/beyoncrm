import Link from "next/link";
import type { Crm } from "@/lib/types";
import { CrmThumb } from "./crm-thumb";
import { CrmCardMenu } from "./crm-card-menu";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, sec] of steps) if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), unit);
  return "just now";
}

/** manage: show the edit menu (owners and admins). canDelete: owner only. */
export function CrmCard({ crm, records, href, manage, canDelete }: { crm: Crm; records: number; href?: string; manage?: boolean; canDelete?: boolean }) {
  return (
    <div className="group relative">
    <Link href={href ?? `/app/crm/${crm.id}`} className="block rounded-[18px] border border-black/[.07] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,.3)] hover:border-black/[.1] hover:-translate-y-0.5 transition duration-300">
      <div className="relative aspect-[16/10] rounded-[13px] overflow-hidden ring-1 ring-inset ring-black/[.04]">
        <CrmThumb name={crm.name} color={crm.color} schema={crm.published ?? crm.schema} />
        <span className={`absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-medium backdrop-blur ${crm.status === "live" ? "bg-mint-soft/90 text-mint" : "bg-amber-soft/90 text-amber"}`}>
          {crm.status === "live" ? "● Live" : "Draft"}
        </span>
      </div>
      <div className="px-2.5 pt-3 pb-2">
        <div className="font-semibold tracking-tight text-[15px] truncate">{crm.name}</div>
        <div className="text-[12.5px] text-muted mt-0.5 truncate">Edited {ago(crm.updatedAt)} · {records} records</div>
      </div>
    </Link>
    {manage && <CrmCardMenu id={crm.id} name={crm.name} slug={crm.slug} canDelete={!!canDelete} />}
    </div>
  );
}

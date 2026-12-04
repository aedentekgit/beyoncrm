import Link from "next/link";
import { CreditCard } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, crmsFor } from "@/lib/crm";
import { plan } from "@/lib/plans";
import { paymentProvider } from "@/lib/billing";
import { Badge, Notice } from "@/components/ui";
import { Section } from "@/components/settings-section";

export const metadata = { title: "Billing" };

/** Every CRM you own, its plan and what it costs per month. Plans are bought per CRM. */
export default async function Billing() {
  const user = await requireUser("/app/settings/billing");
  const owned = crmsFor(user).filter((c) => c.ownerId === user.id);
  const total = owned.reduce((a, c) => a + plan(c.plan).priceUsd, 0);
  const totalInr = owned.reduce((a, c) => a + plan(c.plan).priceInr, 0);
  return (
    <>
      {!paymentProvider() && <Notice tone="amber">Payments aren&rsquo;t switched on yet, so plan changes apply straight away at no charge.</Notice>}
      <Section title="Plans" icon={<CreditCard />} description="Each CRM has its own plan. Change one from that CRM's Plan & billing tab.">
        {owned.length === 0 ? <p className="text-sm text-muted">You don&rsquo;t own a CRM yet. Every new CRM starts on the Free plan.</p> : (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm min-w-[560px]">
              <thead className="text-left text-[12px] text-muted bg-paper">
                <tr>{["CRM", "Plan", "Records", "Seats", "Per month", ""].map((h) => <th key={h} className="px-6 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {owned.map((c) => {
                  const p = plan(c.plan);
                  return (
                    <tr key={c.id} className="border-t border-line">
                      <td className="px-6 py-3"><span className="inline-flex items-center gap-2"><span className="size-3 rounded-[3px]" style={{ background: c.color }} />{c.name}</span></td>
                      <td className="px-6 py-3"><Badge tone={c.plan === "free" ? "neutral" : "brand"}>{p.name}</Badge></td>
                      <td className="px-6 py-3 tabular-nums text-ink-2">{countRecords(c.id).toLocaleString()} / {p.limits.records.toLocaleString()}</td>
                      <td className="px-6 py-3 tabular-nums text-ink-2">{c.members.length + 1} / {p.limits.seats}</td>
                      <td className="px-6 py-3 tabular-nums">{p.priceUsd ? `$${p.priceUsd}` : "Free"}</td>
                      <td className="px-6 py-3 text-right"><Link href={`/app/crm/${c.id}/billing`} className="text-brand text-[13px] hover:underline whitespace-nowrap">Change plan</Link></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-line-strong">
                  <td className="px-6 py-3 font-medium" colSpan={4}>Total</td>
                  <td className="px-6 py-3 font-semibold tabular-nums" colSpan={2}>${total}/mo <span className="text-muted font-normal">· ₹{totalInr.toLocaleString("en-IN")} in India</span></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}

import Link from "next/link";
import { ArrowLeft, Check, CreditCard, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { requireCrmOwner } from "@/lib/auth";
import { userLocale } from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { paymentProvider } from "@/lib/billing";
import { Badge, Notice } from "@/components/ui";
import { Submit } from "@/components/form";
import { changePlan, openBillingPortal } from "../../../actions";

export const metadata = { title: "Plan & billing" };

export default async function Billing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; reason?: string; need?: string }> }) {
  const { id } = await params;
  const { status, reason, need } = await searchParams;
  const { crm, user } = await requireCrmOwner(id);
  const provider = paymentProvider();
  const providerName = provider === "paddle" ? "Paddle" : "Stripe";
  const b = crm.billing;
  const subscribed = !!b?.subscriptionId && b.status !== "canceled";
  const currentPrice = PLANS.find((x) => x.id === crm.plan)?.priceUsd ?? 0;
  const loc = userLocale(user);

  const onFree = !PLANS.find((x) => x.id === crm.plan)?.canPublish;
  return (
    <div className="space-y-6">
      {need === "studio" && !PLANS.find((x) => x.id === crm.plan)?.codeStudio && (
        <Notice tone="brand">
          Code Studio is part of Pro (3 custom apps per CRM) and Business (10). Pick one below, then build your app from the builder.
          {" "}<Link href={`/build/${crm.id}?pane=studio`} className="inline-flex items-center gap-1 font-medium underline underline-offset-2"><ArrowLeft className="size-3.5" /> Back to Code Studio</Link>
        </Notice>
      )}
      {need && need !== "studio" && onFree && (
        <Notice tone="brand">
          {need === "publish"
            ? "Publishing needs a paid plan. Your draft is saved; pick a plan below and then publish it from the builder."
            : "The Free plan includes 3 modules. Pick a paid plan below to add more, starting with 10 modules on Starter."}
          {" "}<Link href={`/build/${crm.id}`} className="inline-flex items-center gap-1 font-medium underline underline-offset-2"><ArrowLeft className="size-3.5" /> Back to the builder</Link>
        </Notice>
      )}
      {(status === "success" || status === "changed") && (
        <p className="text-sm"><Link href={`/build/${crm.id}`} className="inline-flex items-center gap-1 font-medium text-brand hover:underline"><ArrowLeft className="size-3.5" /> Back to the builder to publish</Link></p>
      )}
      {status === "success" && <Notice tone="mint">Payment received. Your plan switches as soon as {providerName} confirms it, usually within a few seconds. Refresh if it hasn&rsquo;t yet.</Notice>}
      {status === "changed" && <Notice tone="mint">Plan changed. The difference is charged or credited on your next invoice.</Notice>}
      {status === "cancel_scheduled" && <Notice tone="brand">Cancellation scheduled. You keep {PLANS.find((x) => x.id === crm.plan)?.name} until the end of the period you&rsquo;ve paid for, then the CRM moves to Free.</Notice>}
      {status === "error" && <Notice tone="coral">The plan wasn&rsquo;t changed: {reason || "the payment service didn't respond"}. Try again, or contact support if it keeps happening.</Notice>}
      {!provider && <Notice tone="amber">Payments aren&rsquo;t switched on yet, so plan changes apply straight away at no charge.</Notice>}
      {b?.status === "past_due" && <Notice tone="coral">Your last payment didn&rsquo;t go through. {providerName} will retry it; update your card to keep your plan.</Notice>}
      {b?.cancelsAt && status !== "cancel_scheduled" && <Notice tone="brand">Your subscription ends on {formatDate(b.cancelsAt, loc)}. After that the CRM moves to Free.</Notice>}

      {subscribed && b?.provider === "paddle" && b.customerId && (
        <section className="card p-5 flex flex-wrap items-center gap-4">
          <span className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center"><CreditCard className="size-5" /></span>
          <div className="flex-1 min-w-[220px]">
            <div className="font-medium">Subscription with Paddle</div>
            <div className="text-sm text-muted">Download invoices, change your card or cancel in Paddle&rsquo;s secure portal.</div>
          </div>
          <form action={openBillingPortal.bind(null, crm.id)}>
            <Submit variant="secondary" size="md">Manage billing <ExternalLink className="size-3.5" /></Submit>
          </form>
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 xl:grid-cols-4 gap-4">
        {PLANS.map((p) => {
          const current = p.id === crm.plan;
          const up = p.priceUsd > currentPrice;
          const label = up ? `Upgrade to ${p.name}` : p.id === "free" && subscribed ? "Cancel and move to Free" : `Switch to ${p.name}`;
          return (
            <div key={p.id} className={clsx("card p-5 flex flex-col", current && "ring-2 ring-ink")}>
              <div className="flex items-center justify-between"><span className="font-semibold">{p.name}</span>{current && <Badge tone="dark">Current</Badge>}</div>
              <div className="mt-3 text-[30px] font-semibold tracking-tight">${p.priceUsd}<span className="text-sm text-muted font-normal"> /mo</span></div>
              <ul className="mt-4 space-y-2 text-[13px] flex-1">
                {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="size-4 text-brand shrink-0" />{f}</li>)}
              </ul>
              {!current && (
                <form action={changePlan} className="mt-5">
                  <input type="hidden" name="crmId" value={crm.id} /><input type="hidden" name="plan" value={p.id} />
                  <Submit variant={up ? "primary" : "secondary"} size="md"
                    confirm={provider && subscribed ? (p.id === "free"
                      ? { title: "Cancel your subscription?", body: "You keep your current plan until the end of the period you've paid for. Then the CRM moves to Free and its limits apply.", confirmLabel: "Cancel subscription" }
                      : { title: `Switch to ${p.name}?`, body: `Your subscription changes now. ${providerName} charges or credits the difference for the rest of this period.`, confirmLabel: `Switch to ${p.name}`, tone: "default" }) : undefined}>
                    {label}
                  </Submit>
                </form>
              )}
            </div>
          );
        })}
      </div>
      {provider === "paddle" && !subscribed && <p className="text-[12.5px] text-muted">Payments are handled by Paddle, our reseller. Card details never reach BeyonCRM. Prices may include tax for your country.</p>}
    </div>
  );
}

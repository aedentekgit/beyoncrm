import { notFound } from "next/navigation";
import { requireUser, roleFor } from "@/lib/auth";
import { config } from "@/lib/config";
import { getCrm } from "@/lib/crm";
import { paddleEnabled, paddleSandbox } from "@/lib/paddle";
import { Logo } from "@/components/ui";
import { PaddleCheckout } from "@/components/paddle-checkout";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Paddle's checkout page. Set Paddle › Checkout › Checkout settings › Default payment link to
 * <your app address>/pay. Paddle sends buyers here with ?_ptxn=<transaction id>.
 */
export default async function Pay({ searchParams }: { searchParams: Promise<{ _ptxn?: string; crm?: string }> }) {
  const { _ptxn, crm: crmId } = await searchParams;
  const user = await requireUser(`/pay${_ptxn ? `?_ptxn=${encodeURIComponent(_ptxn)}${crmId ? `&crm=${encodeURIComponent(crmId)}` : ""}` : ""}`);
  if (!paddleEnabled() || !_ptxn || !/^txn_[a-z0-9]+$/i.test(_ptxn)) notFound();
  const crm = crmId ? getCrm(crmId) : undefined;
  const role = crm ? roleFor(crm, user) : null;
  const back = crm && (role === "owner" || role === "admin") ? `/app/crm/${crm.id}/billing` : "/app";

  return (
    <div className="min-h-screen grid place-items-center bg-paper px-4">
      <div className="w-full max-w-md card p-8">
        <div className="flex justify-center mb-6"><Logo /></div>
        {crm && <p className="text-center text-sm text-muted mb-6">Upgrading <b className="text-ink font-medium">{crm.name}</b></p>}
        <PaddleCheckout token={config("PADDLE_CLIENT_TOKEN")!} sandbox={paddleSandbox()} transactionId={_ptxn} email={user.email}
          successUrl={`${back}${back.includes("billing") ? "?status=success" : ""}`} backUrl={back} />
      </div>
    </div>
  );
}

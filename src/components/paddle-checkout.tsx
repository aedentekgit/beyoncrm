"use client";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

type PaddleEvent = { name?: string };
declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (env: string) => void };
      Initialize: (o: { token: string; eventCallback?: (e: PaddleEvent) => void }) => void;
      Checkout: { open: (o: Record<string, unknown>) => void };
    };
  }
}

/**
 * Loads Paddle.js and opens the checkout for one transaction. Card details go straight to Paddle;
 * BeyonCRM never sees them. When payment completes, the buyer returns to the CRM's billing page
 * and the plan switches as soon as Paddle's webhook confirms it.
 */
export function PaddleCheckout({ token, sandbox, transactionId, email, successUrl, backUrl }: {
  token: string; sandbox: boolean; transactionId: string; email: string; successUrl: string; backUrl: string;
}) {
  const router = useRouter();
  const started = useRef(false);
  const [state, setState] = useState<"loading" | "open" | "error">("loading");

  const open = () => {
    const P = window.Paddle;
    if (!P || started.current) return;
    started.current = true;
    try {
      if (sandbox) P.Environment.set("sandbox");
      P.Initialize({
        token,
        eventCallback: (e) => {
          if (e.name === "checkout.completed") router.replace(successUrl);
          if (e.name === "checkout.closed") router.replace(backUrl);
        },
      });
      // Opening it ourselves (rather than relying on ?_ptxn) lets us fill in the email and the return page.
      P.Checkout.open({ transactionId, customer: { email }, settings: { displayMode: "overlay", successUrl: new URL(successUrl, location.origin).toString() } });
      setState("open");
    } catch {
      setState("error");
    }
  };

  return (
    <>
      <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" strategy="afterInteractive" onLoad={open} onReady={open} onError={() => setState("error")} />
      <div className="text-center">
        {state === "error" ? (
          <>
            <p className="font-medium text-ink">The checkout couldn&rsquo;t load.</p>
            <p className="text-sm text-muted mt-1">Check your connection or ad blocker, then try again. You haven&rsquo;t been charged.</p>
            <div className="mt-5 flex justify-center gap-3">
              <button onClick={() => location.reload()} className="h-10 px-4 rounded-full bg-ink text-white text-sm font-medium cursor-pointer">Try again</button>
              <a href={backUrl} className="h-10 px-4 rounded-full border border-line-strong text-sm font-medium grid place-items-center">Back to billing</a>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="size-6 animate-spin mx-auto text-brand" />
            <p className="mt-4 font-medium text-ink">{state === "open" ? "Complete your payment in the secure window" : "Opening secure checkout…"}</p>
            <p className="text-sm text-muted mt-1 inline-flex items-center gap-1.5"><ShieldCheck className="size-4 text-mint" /> Payments are handled by Paddle. Card details never reach BeyonCRM.</p>
            <div className="mt-5"><a href={backUrl} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Cancel and go back</a></div>
          </>
        )}
      </div>
    </>
  );
}

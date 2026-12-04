"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import { ActionForm } from "./form";
import { confirmMfa, disableMfa, startMfa } from "@/app/app/actions";

export function MfaSetup({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [pending, start] = useTransition();
  if (enabled)
    return (
      <ActionForm action={disableMfa} submit="Turn off two-factor" variant="secondary" inline>
        <input name="code" inputMode="numeric" placeholder="Current 6-digit code" className="field !w-56" required />
      </ActionForm>
    );
  if (!setup)
    return (
      <Button onClick={() => start(async () => setSetup(await startMfa()))} disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Set up two-factor
      </Button>
    );
  return (
    <div className="grid sm:grid-cols-[200px_1fr] gap-6 items-start">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code for your authenticator app" className="rounded-xl border border-line size-[200px]" />
      <div>
        <p className="text-sm text-ink-2">Scan with Google Authenticator, 1Password, Authy or any TOTP app. Or type this key:</p>
        <code className="block mt-2 font-mono text-[13px] bg-paper border border-line rounded-lg px-3 py-2 break-all">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
        <ActionForm action={confirmMfa} submit="Confirm and turn on" className="mt-4" inline>
          <input name="code" inputMode="numeric" placeholder="6-digit code" className="field !w-44" required />
        </ActionForm>
      </div>
    </div>
  );
}

"use client";
import { useState, useTransition } from "react";
import { Loader2, Rocket } from "lucide-react";
import { Button } from "./ui";
import { publish } from "@/app/app/actions";

export function PublishButton({ crmId, label = "Publish" }: { crmId: string; label?: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>();
  return (
    <div className="flex items-center gap-3">
      {msg?.ok && <span className="text-sm text-mint">{msg.ok}</span>}
      {msg?.error && <span role="alert" className="text-sm text-coral">{msg.error}</span>}
      <Button onClick={() => start(async () => setMsg(await publish(crmId)))} disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />} {label}
      </Button>
    </div>
  );
}

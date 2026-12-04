"use client";
import { useActionState, useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Smartphone } from "lucide-react";
import type { AdminLoginState } from "@/app/admin/login/actions";

const field =
  "w-full h-12 rounded-xl border border-white/[.10] bg-white/[.05] pl-11 pr-3.5 text-[15px] text-white placeholder:text-white/30 transition-colors hover:border-white/20 focus:outline-none focus:border-[#5b77ff] focus:bg-white/[.07] focus:ring-4 focus:ring-[#3355ff]/25";
const label = "block text-[13px] font-medium text-white/70 mb-1.5";
const icon = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 size-[18px] text-white/35 peer-focus:text-[#8ea2ff]";

export function AdminLoginForm({ action, next, twoFactor }: { action: (s: AdminLoginState, fd: FormData) => Promise<AdminLoginState>; next?: string; twoFactor: boolean }) {
  const [state, run, pending] = useActionState(action, undefined);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);

  return (
    <form action={run} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}

      <div>
        <label htmlFor="email" className={label}>Admin email</label>
        <div className="relative">
          {/* key: React resets the form after each attempt, so the email is put back from the last answer. */}
          <input key={state?.email ?? ""} id="email" name="email" type="email" required autoComplete="username" placeholder="you@company.com"
            autoFocus={!state?.email} defaultValue={state?.email} className={`peer ${field}`} />
          <Mail className={icon} />
        </div>
      </div>

      <div>
        <label htmlFor="password" className={label}>Password</label>
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Your admin password"
            autoFocus={!!state?.email} onKeyUp={onKey} onKeyDown={onKey} className={`peer ${field} !pr-12`} />
          <Lock className={icon} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 size-9 rounded-lg grid place-items-center text-white/45 hover:text-white hover:bg-white/[.08] cursor-pointer">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {caps && <p className="mt-1.5 text-[12.5px] text-[#ffcf96]">Caps Lock is on.</p>}
      </div>

      {twoFactor && (
        <div>
          <label htmlFor="code" className={label}>Code from your authenticator app</label>
          <div className="relative">
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="123 456" required maxLength={7}
              className={`peer ${field} tracking-[0.3em] font-mono`} />
            <Smartphone className={icon} />
          </div>
        </div>
      )}

      {state?.error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-[#ff6b5b]/30 bg-[#ff6b5b]/[.09] px-3.5 py-3 text-[13.5px] text-[#ffb3a8]">
          <AlertCircle className="size-4 shrink-0 mt-0.5 text-[#ff8a7a]" />
          <span>{state.error}</span>
        </div>
      )}

      <button type="submit" disabled={pending}
        className="group w-full h-12 mt-2 rounded-xl bg-gradient-to-b from-[#4a6bff] to-[#2f4ff0] hover:from-[#5577ff] hover:to-[#3355ff] text-white text-[15px] font-medium inline-flex items-center justify-center gap-2 shadow-[0_10px_30px_-10px_rgba(51,85,255,.8),inset_0_1px_0_rgba(255,255,255,.18)] disabled:opacity-60 cursor-pointer transition-colors">
        {pending ? <><Loader2 className="size-4 animate-spin" /> Signing in…</> : <>Sign in to admin <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>}
      </button>
    </form>
  );
}

import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "light";
const variants: Record<Variant, string> = {
  // Colour and radius come from CSS variables so a section (e.g. the dashboard) can re-theme buttons.
  primary: "bg-[var(--btn-bg,var(--color-ink))] text-white hover:bg-[var(--btn-bg-hover,var(--color-ink-2))] shadow-[0_1px_0_rgba(255,255,255,.12)_inset,0_1px_2px_rgba(0,0,0,.2)]",
  secondary: "bg-white text-ink border border-line-strong hover:bg-paper",
  ghost: "text-ink-2 hover:bg-black/[.04]",
  danger: "bg-coral text-white hover:brightness-95",
  light: "bg-white text-ink hover:bg-white/90",
};
const sizes = { sm: "h-8 px-3 text-[13px] rounded-[var(--btn-r,8px)]", md: "h-10 px-4 text-sm rounded-[var(--btn-r,10px)]", lg: "h-12 px-6 text-[15px] rounded-[var(--btn-r,12px)]" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof sizes = "md", extra?: string) {
  return clsx("inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition disabled:opacity-50 disabled:pointer-events-none cursor-pointer", variants[variant], sizes[size], extra);
}

export function Button({ variant, size, className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button {...p} className={buttonClass(variant, size, className)} />;
}

export function LinkButton({ variant, size, className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link {...p} className={buttonClass(variant, size, className)} />;
}

const tones = {
  neutral: "bg-black/[.05] text-ink-2",
  brand: "bg-brand-soft text-brand-ink",
  mint: "bg-mint-soft text-mint",
  amber: "bg-amber-soft text-amber",
  coral: "bg-coral-soft text-coral",
  dark: "bg-ink text-white",
};
export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center gap-1 h-[22px] px-2 rounded-md text-[12px] font-medium", tones[tone], className)}>{children}</span>;
}

/** Brand colours of the wordmark (from the brand blueprint). */
export const BRAND = { navy: "#0c1a47", blue: "#2f6dff", violet: "#4b3cf0", cyan: "#14c3ef" };

/**
 * The slanted "y": a blue arm leaning into a navy one, a violet overlap where they cross, and a
 * cyan dot above. Drawn in 1/100 em units with the baseline at y=72, so it sits in running text.
 */
function BrandY({ arm, className, style }: { arm: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 -5 64 109" aria-hidden className={className} style={style}>
      <path d="M1 18h17L38.97 62.79L29.89 79.71z" fill={BRAND.blue} />
      <path d="M45 18h18L19 100H1z" fill={arm} />
      <path d="M30.58 44.87L38.97 62.79L29.89 79.71L21.5 61.8z" fill={BRAND.violet} />
      <circle cx="34" cy="4" r="8.5" fill={BRAND.cyan} />
    </svg>
  );
}

/** The square app mark: the brand "y" on navy. Used where the full wordmark doesn't fit. */
export function LogoMark({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={clsx("size-7 shrink-0", className)}>
      <rect width="24" height="24" rx="7" fill={dark ? "#fff" : BRAND.navy} />
      <g transform="translate(7 4) scale(.16)">
        <path d="M1 18h17L38.97 62.79L29.89 79.71z" fill={BRAND.blue} />
        <path d="M45 18h18L19 100H1z" fill={dark ? BRAND.navy : "#fff"} />
        <path d="M30.58 44.87L38.97 62.79L29.89 79.71L21.5 61.8z" fill={BRAND.violet} />
        <circle cx="34" cy="4" r="8.5" fill={BRAND.cyan} />
      </g>
    </svg>
  );
}

export function Logo({ className, dark, markOnly }: { className?: string; dark?: boolean; markOnly?: boolean }) {
  if (markOnly) return <span className={clsx("inline-flex", className)}><LogoMark dark={dark} /></span>;
  return (
    <span role="img" aria-label="BeyonCRM"
      className={clsx("inline-block font-bold tracking-[-0.035em] text-[22px] leading-none whitespace-nowrap select-none", className)}
      style={{ color: dark ? "#fff" : BRAND.navy }}>
      <span aria-hidden>Be</span>
      <BrandY arm={dark ? "#fff" : BRAND.navy} className="inline-block h-[1.09em] w-[0.64em] mx-[0.005em]" style={{ verticalAlign: "-0.32em" }} />
      <span aria-hidden>onCRM</span>
    </span>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-1.5 text-muted text-[15px] max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Notice({ tone = "brand", children }: { tone?: "brand" | "amber" | "coral" | "mint"; children: ReactNode }) {
  const map = { brand: "bg-brand-soft text-brand-ink border-brand/20", amber: "bg-amber-soft text-[#7a5200] border-amber/25", coral: "bg-coral-soft text-coral border-coral/25", mint: "bg-mint-soft text-[#08664b] border-mint/25" };
  return <div className={clsx("rounded-xl border px-4 py-3 text-sm", map[tone])}>{children}</div>;
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card p-12 text-center flex flex-col items-center">
      <div className="size-11 rounded-xl bg-paper border border-line grid place-items-center text-ink-2 mb-4">{icon}</div>
      <div className="font-semibold">{title}</div>
      <p className="text-muted text-sm mt-1 max-w-sm">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

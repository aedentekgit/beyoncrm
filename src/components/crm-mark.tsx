import clsx from "clsx";

/**
 * The CRM's logo, or its initial on the brand colour when no logo is uploaded.
 * `src` is the public logo URL (see app/s/[slug]/logo/route.ts).
 */
export function CrmMark({ name, color, src, className }: { name: string; color: string; src?: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} logo`} className={clsx("object-contain bg-white", className)} />;
  }
  return (
    <span className={clsx("grid place-items-center text-white font-semibold shrink-0", className)} style={{ background: color }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** URL of a CRM's logo, versioned by file id so a new upload isn't served from cache. */
export const logoUrl = (crm: { slug: string; logo?: string }, base = `/s/${crm.slug}`) =>
  crm.logo ? `${base}/logo?v=${crm.logo}` : undefined;

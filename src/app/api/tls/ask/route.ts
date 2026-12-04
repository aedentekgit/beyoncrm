import { NextResponse } from "next/server";
import { crmByHost, crmBySlug, PLATFORM_DOMAIN } from "@/lib/crm";

/**
 * Caddy on-demand TLS "ask" endpoint: Caddy calls this before issuing a certificate
 * and only proceeds on 200, so certificates are issued only for verified tenant domains.
 */
export async function GET(req: Request) {
  const domain = (new URL(req.url).searchParams.get("domain") || "").toLowerCase();
  const sub = domain.endsWith(`.${PLATFORM_DOMAIN}`) ? domain.slice(0, -(PLATFORM_DOMAIN.length + 1)) : null;
  const known = sub ? !sub.includes(".") && !!crmBySlug(sub) : !!crmByHost(domain);
  return known ? new NextResponse("ok") : new NextResponse("unknown domain", { status: 404 });
}

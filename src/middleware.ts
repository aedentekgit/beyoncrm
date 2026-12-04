import { NextResponse, type NextRequest } from "next/server";

const ROOT = process.env.BEYONCRM_ROOT_DOMAIN || "beyoncrm.app";
const APP_HOSTS = new Set(
  (process.env.BEYONCRM_APP_HOSTS || `localhost,127.0.0.1,${ROOT},www.${ROOT},app.${ROOT}`).split(",").map((h) => h.trim().toLowerCase()),
);
const PASSTHROUGH = /^\/(_next|api|signup|login\/mfa|forgot|reset|verify|pay|app|build|favicon|robots|f\/)/;

/**
 * Tenant routing. The platform answers on APP_HOSTS. Any other host is a tenant CRM:
 *   acme.beyoncrm.app/...   -> /s/acme/...
 *   crm.acme.com/...        -> /s/__host__/...  (resolved from x-bcrm-host against verified domains)
 */
export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase().split(":")[0];
  const { pathname } = req.nextUrl;
  if (APP_HOSTS.has(host) || PASSTHROUGH.test(pathname) || pathname.startsWith("/s/")) return NextResponse.next();

  const url = req.nextUrl.clone();
  const headers = new Headers(req.headers);
  if (host.endsWith(`.${ROOT}`)) {
    url.pathname = `/s/${host.slice(0, -(ROOT.length + 1))}${pathname === "/" ? "" : pathname}`;
  } else {
    headers.set("x-bcrm-host", host);
    url.pathname = `/s/__host__${pathname === "/" ? "" : pathname}`;
  }
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };

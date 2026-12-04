import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { read } from "@/lib/db";
import { filePath } from "@/lib/records";
import { resolveCrm } from "@/lib/runtime";

/**
 * The CRM's logo. Public on purpose: it appears on the sign-in page before anyone is signed in.
 * Only PNG, JPEG and WebP are accepted at upload, so nothing here can run script.
 */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { crm } = await resolveCrm(slug);
  const meta = crm?.logo && read().files.find((f) => f.id === crm.logo && f.crmId === crm.id && f.recordId === "__logo");
  if (!crm || !meta) return new NextResponse(null, { status: 404 });
  try {
    const body = await fs.readFile(filePath(crm.id, meta.id));
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": meta.type,
        "X-Content-Type-Options": "nosniff",
        // The URL carries the file id (?v=), so a new upload gets a new URL.
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

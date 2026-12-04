import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { read } from "@/lib/db";
import { filePath } from "@/lib/records";
import { runtimeAccess } from "@/lib/runtime";

/** Images that are safe to show in the browser. Everything else (including SVG and HTML) downloads. */
const INLINE = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf"]);

/** Downloads a record attachment. Only signed-in team members of this CRM, with all its access rules. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; fileId: string }> }) {
  const { slug, fileId } = await params;
  const a = await runtimeAccess(slug);
  if (!a.ok) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const meta = read().files.find((f) => f.id === fileId && f.crmId === a.crm.id && f.recordId !== "__logo");
  if (!meta) return NextResponse.json({ error: "Not found" }, { status: 404 });
  let body: Buffer;
  try {
    body = await fs.readFile(filePath(a.crm.id, meta.id));
  } catch {
    return NextResponse.json({ error: "File is missing" }, { status: 404 });
  }
  const inline = INLINE.has(meta.type) && !new URL(req.url).searchParams.has("download");
  if (a.crm.security.auditLog) await audit(a.crm.id, a.user.email, "file.downloaded", `${meta.module}/${meta.recordId}`, { name: meta.name });
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": inline ? meta.type : "application/octet-stream",
      "Content-Length": String(body.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${meta.name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}

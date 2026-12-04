import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { decryptField } from "@/lib/crypto";
import { getCrm } from "@/lib/crm";
import { read } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  const crm = getCrm(id);
  if (!user || !crm || crm.ownerId !== user.id) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const out = {
    crm: { id: crm.id, name: crm.name, exportedAt: new Date().toISOString(), exportedBy: user.email },
    schema: crm.published ?? crm.schema,
    draftSchema: crm.schema,
    // Every stored module (live and draft can differ); decryptField passes plain values through.
    records: Object.fromEntries(Object.entries(read().records[crm.id] ?? {}).map(([key, recs]) => [key, recs.map((r) => ({
      ...r, data: Object.fromEntries(Object.entries(r.data).map(([k, v]) => [k, typeof v === "string" ? decryptField(crm.id, v) : v])),
    }))])),
    notesAndTasks: read().activities[crm.id] ?? [],
    // File contents aren't inlined; this lists what is attached where.
    files: read().files.filter((f) => f.crmId === crm.id).map(({ id, module, recordId, name, type, size, by, at }) => ({ id, module, recordId, name, type, size, by, at })),
  };
  await audit(crm.id, user.email, "data.exported");
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${crm.slug}-export.json"`, "Cache-Control": "no-store" },
  });
}

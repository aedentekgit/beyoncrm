import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { decryptField } from "@/lib/crypto";
import { listRecords, moduleOf, recordTitle, visibleFields } from "@/lib/crm";
import { toCsv } from "@/lib/csv";
import { listQuery } from "@/lib/records";
import { canEdit, runtimeAccess } from "@/lib/runtime";
import type { Crm, CrmRecord, Field } from "@/lib/types";

/**
 * GET ?template=1  -> an empty CSV with this module's column headers (editors and up), for import.
 * GET (list params) -> the records matching the current search and filters (owners and admins).
 *   Encrypted fields are exported decrypted, so the export is written to the audit log.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; module: string }> }) {
  const { slug, module } = await params;
  const a = await runtimeAccess(slug, `/m/${module}`);
  if (!a.ok) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const mod = moduleOf(a.crm, module);
  if (!mod) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const fields = visibleFields(mod, a.role);
  const day = new Date().toISOString().slice(0, 10);

  if (sp.template) {
    if (!canEdit(a.role)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
    return csv(toCsv([fields.map((f) => f.label)]), `${mod.key}-import-template.csv`);
  }

  if (a.role !== "owner" && a.role !== "admin") return NextResponse.json({ error: "Only owners and admins can export" }, { status: 403 });
  const { rows } = listQuery(a.crm, mod, a.role, listRecords(a.crm.id, mod.key), sp, { paged: false });
  const out = [
    [...fields.map((f) => f.label), "Owner", "Created", "Updated", "Created by"],
    ...rows.map((r) => [...fields.map((f) => cell(a.crm, f, r)), r.owner ?? r.createdBy, r.createdAt, r.updatedAt, r.createdBy]),
  ];
  await audit(a.crm.id, a.user.email, "data.exported_csv", mod.key, { records: rows.length });
  return csv(toCsv(out), `${a.crm.slug}-${mod.key}-${day}.csv`);
}

/** Raw values a spreadsheet can work with: numbers stay numbers, links show the linked record's title. */
function cell(crm: Crm, f: Field, r: CrmRecord): string | number {
  const v = r.data[f.key];
  if (v == null || v === "") return "";
  if (f.type === "checkbox") return v ? "Yes" : "No";
  if ((f.type === "number" || f.type === "currency" || f.type === "rating") && typeof v === "number") return v;
  if (f.type === "multiselect" && Array.isArray(v)) return v.join("; ");
  if (f.type === "relation" && f.relation) {
    const tm = moduleOf(crm, f.relation);
    const target = tm && listRecords(crm.id, tm.key).find((x) => x.id === v);
    return target && tm ? recordTitle(crm, tm, target) : "";
  }
  return decryptField(crm.id, v);
}

function csv(body: string, filename: string) {
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]/g, "_")}"`,
      "Cache-Control": "no-store",
    },
  });
}

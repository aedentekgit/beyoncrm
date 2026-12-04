import { NextResponse } from "next/server";
import { authenticate, fieldJson } from "@/lib/api";
import { liveSchema } from "@/lib/crm";

/** GET /api/v1/modules: the CRM's modules and fields. */
export async function GET(req: Request) {
  const auth = await authenticate(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({
    crm: { id: auth.crm.id, name: auth.crm.name, slug: auth.crm.slug },
    modules: liveSchema(auth.crm).modules.map((m) => ({ key: m.key, name: m.name, singular: m.singular, fields: m.fields.map(fieldJson) })),
  });
}

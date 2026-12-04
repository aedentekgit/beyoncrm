import "server-only";
import { id, mutate, now } from "./db";
import { clientIp } from "./auth";

export async function audit(
  crmId: string | null,
  actor: string,
  action: string,
  target?: string,
  meta?: Record<string, unknown>,
) {
  const ip = await clientIp().catch(() => undefined);
  await mutate((db) => {
    db.audit.push({ id: id("evt_"), crmId, actor, action, target, ip, at: now(), meta });
    if (db.audit.length > 50_000) db.audit.splice(0, db.audit.length - 50_000);
  });
}

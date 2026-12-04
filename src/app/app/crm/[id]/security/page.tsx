import Link from "next/link";
import { Download, Globe, Lock, ShieldCheck, UserX } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { plan } from "@/lib/plans";
import { REGIONS, serverRegion } from "@/lib/crm";
import { Badge, buttonClass, Notice } from "@/components/ui";
import { ActionForm } from "@/components/form";
import { eraseByEmail, saveSecurity } from "../../../actions";

export const metadata = { title: "Security" };

function Row({ title, body, children, lock }: { title: string; body: string; children: React.ReactNode; lock?: string }) {
  return (
    <div className="flex flex-wrap gap-4 items-start justify-between py-5 border-b border-line last:border-0">
      <div className="max-w-lg">
        <div className="font-medium flex items-center gap-2">{title}{lock && <Badge tone="neutral"><Lock className="size-3" /> {lock}</Badge>}</div>
        <p className="text-sm text-muted mt-0.5">{body}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default async function Security({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, crm } = await requireCrmOwner(id);
  const p = plan(crm.plan);
  const s = crm.security;
  const region = serverRegion();
  const encrypted = crm.schema.modules.flatMap((m) => m.fields.filter((f) => f.sensitive).map((f) => `${m.name} › ${f.label}`));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1fr_320px] gap-6 items-start">
      <div className="card px-6">
        <ActionForm action={saveSecurity} hidden={{ crmId: crm.id }} submit="Save security settings" className="py-2 [&>div>div:last-child]:pb-5">
          <Row title="Require two-factor for everyone" body="Team members must set up an authenticator app before they can open this CRM." lock={p.securityPack ? undefined : "Starter"}>
            <input type="checkbox" name="requireMfa" defaultChecked={s.requireMfa} disabled={!p.securityPack} className="size-5 accent-[#3355ff]" />
          </Row>
          {!user.mfaEnabled && <Notice tone="amber">Turn on two-factor for your own account in <Link className="underline" href="/app/settings/security">Settings</Link> before enforcing it.</Notice>}
          <Row title="Mask sensitive fields in lists" body="Encrypted fields show as •••• 1234 in tables. Opening a record shows the value and writes a 'reveal' entry to the audit log.">
            <input type="checkbox" name="maskSensitive" defaultChecked={s.maskSensitive} className="size-5 accent-[#3355ff]" />
          </Row>
          <Row title="IP allowlist" body="Only allow access from these IPv4 addresses or CIDR ranges, one per line. Leave empty to allow any network." lock={p.ipAllowlist ? undefined : "Pro"}>
            <textarea name="ipAllowlist" rows={3} defaultValue={s.ipAllowlist.join("\n")} disabled={!p.ipAllowlist} placeholder={"203.0.113.0/24\n198.51.100.7"} className="field !w-64 font-mono text-[13px]" />
          </Row>
          <Row title="Session length" body="Sign people out after this many minutes of inactivity.">
            <select name="sessionTimeoutMin" defaultValue={s.sessionTimeoutMin} className="field !w-40">
              {[[30, "30 minutes"], [120, "2 hours"], [720, "12 hours"], [1440, "1 day"], [10080, "7 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Row>
          <Row title="Data retention" body="Automatically delete records not updated for this long. 0 keeps everything.">
            <div className="flex items-center gap-2"><input type="number" name="retentionDays" min={0} max={3650} defaultValue={s.retentionDays} className="field !w-24" /><span className="text-sm text-muted">days</span></div>
          </Row>
          <Row title="Consent tracking" body="Adds a consent checkbox and source to every record with an email field, stamped with who recorded it and when. Helps with GDPR and India's DPDP Act.">
            <input type="checkbox" name="consentTracking" defaultChecked={s.consentTracking} className="size-5 accent-[#3355ff]" />
          </Row>
          <Row title="Data region" body={region ? `Your records, files and daily backups are stored on our ${REGIONS[region]} servers.` : "Your records, files and daily backups are stored on the server that runs BeyonCRM."} lock="More regions soon">
            <div className="h-10 px-3 rounded-lg border border-line bg-paper inline-flex items-center gap-2 text-sm text-ink-2 w-48"><Globe className="size-4 text-muted" /> {region ? REGIONS[region] : "Server region"}</div>
          </Row>
        </ActionForm>
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <div className="font-semibold flex items-center gap-2"><ShieldCheck className="size-4 text-mint" /> Always on</div>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li>Audit log of every change</li><li>AES-256-GCM field encryption</li><li>HTTPS with HSTS</li><li>scrypt password hashing</li><li>Login throttling</li><li>Daily backups</li>
          </ul>
        </div>
        <div className="card p-5">
          <div className="font-semibold flex items-center gap-2"><Lock className="size-4 text-brand" /> Encrypted fields</div>
          {encrypted.length ? <ul className="mt-3 space-y-1 text-[13px] text-ink-2">{encrypted.map((e) => <li key={e}>{e}</li>)}</ul> : <p className="text-sm text-muted mt-2">None yet. Mark fields with “Encrypt” in the builder.</p>}
        </div>
        <div className="card p-5">
          <div className="font-semibold flex items-center gap-2"><Download className="size-4" /> Export all data</div>
          <p className="text-sm text-muted mt-1 mb-3">Download every record as JSON, decrypted. The export is logged.</p>
          <a href={`/api/crm/${crm.id}/export`} className={buttonClass("secondary", "sm")}>Download export</a>
        </div>
        <div className="card p-5">
          <div className="font-semibold flex items-center gap-2"><UserX className="size-4 text-coral" /> Erase a person</div>
          <p className="text-sm text-muted mt-1 mb-3">Right-to-be-forgotten: delete every record holding this email.</p>
          <ActionForm action={eraseByEmail} hidden={{ crmId: crm.id }} submit="Erase" variant="danger" inline>
            <input name="email" type="email" required placeholder="person@example.com" className="field !h-9 !w-full" />
          </ActionForm>
        </div>
      </div>
    </div>
  );
}

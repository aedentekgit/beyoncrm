import fs from "node:fs";
import path from "node:path";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { adminTwoFactor, requireAdmin } from "@/lib/admin";
import { CNAME_TARGET, PLATFORM_DOMAIN } from "@/lib/crm";
import { FILES_DIR } from "@/lib/db";
import { AdminHeader, Stat } from "@/components/admin-ui";

export const metadata = { title: "System" };

function dirSize(dir: string): { bytes: number; files: number } {
  let bytes = 0, files = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { const s = dirSize(p); bytes += s.bytes; files += s.files; }
      else { bytes += fs.statSync(p).size; files++; }
    }
  } catch {}
  return { bytes, files };
}

const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`);

export default async function System() {
  const admin = await requireAdmin("/admin/system");
  const dataFile = path.join(path.dirname(FILES_DIR), "beyoncrm.json");
  let dataBytes = 0;
  try { dataBytes = fs.statSync(dataFile).size; } catch {}
  const files = dirSize(FILES_DIR);
  let version = "unknown";
  try { version = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")).version; } catch {}
  const mem = process.memoryUsage().rss;

  const checks: [string, boolean, string][] = [
    ["Master key", !!process.env.BEYONCRM_MASTER_KEY, process.env.BEYONCRM_MASTER_KEY ? "Set. Never change it once real data exists." : "Not set: production refuses to run without it."],
    ["App address", !!process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_APP_URL || "Not set: email links use whatever address the request came in on."],
    ["Root domain", true, `${PLATFORM_DOMAIN} (customer CNAME target: ${CNAME_TARGET})`],
    ["Admin sign-in", true, `${admin.email}. Change it with npm run admin:setup.`],
    ["Admin two-factor", adminTwoFactor(), adminTwoFactor() ? "On" : "Off: run npm run admin:setup to turn it on."],
    ["Storage", true, "JSON file. Fine for a pilot; move to Postgres before real customer data (docs/DECISIONS.md)."],
  ];

  return (
    <>
      <AdminHeader eyebrow="Setup" title="System" description="How this server is set up and how much it stores." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Data file" value={size(dataBytes)} hint={path.basename(dataFile)} />
        <Stat label="Uploaded files" value={size(files.bytes)} hint={`${files.files} file${files.files === 1 ? "" : "s"}`} />
        <Stat label="Server memory" value={size(mem)} hint={`Node ${process.version}`} />
        <Stat label="App version" value={version} hint={process.env.NODE_ENV === "production" ? "Production build" : "Development mode"} />
      </div>
      <section className="card p-6 mt-6">
        <div className="font-semibold mb-3">Configuration</div>
        <ul className="divide-y divide-line text-sm">
          {checks.map(([name, ok, note]) => (
            <li key={name} className="py-2.5 flex items-start gap-3">
              {ok ? <CheckCircle2 className="size-4 text-mint mt-0.5 shrink-0" /> : <CircleAlert className="size-4 text-amber mt-0.5 shrink-0" />}
              <span className="w-36 shrink-0 font-medium">{name}</span>
              <span className="text-muted break-all">{note}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12.5px] text-faint mt-4">Server settings like these live in the environment (<span className="font-mono">.env.local</span> or your host&rsquo;s secrets) and need a restart to change. API keys can be managed in Integrations.</p>
      </section>
    </>
  );
}

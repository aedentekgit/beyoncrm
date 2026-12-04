import Link from "next/link";
import { CalendarDays, Coins } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { crmsFor, userLocale } from "@/lib/crm";
import { DATE_FORMATS, formatDateTime } from "@/lib/format";
import { ActionForm } from "@/components/form";
import { Section } from "@/components/settings-section";
import { TimeZoneSelect } from "@/components/time-zone-select";
import { savePreferences } from "../actions";

export const metadata = { title: "Preferences" };

export default async function Preferences() {
  const user = await requireUser("/app/settings/preferences");
  const loc = userLocale(user);
  const owned = crmsFor(user).filter((c) => c.ownerId === user.id);
  return (
    <>
      <Section title="Dates and time zone" icon={<CalendarDays />}
        description="How dates and times appear for you in your dashboard: audit logs, sessions, versions.">
        <ActionForm action={savePreferences} submit="Save preferences">
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="label" htmlFor="dateFormat">Date format</label>
              <select id="dateFormat" name="dateFormat" defaultValue={loc.dateFormat} className="field">
                {DATE_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="timeZone">Time zone</label>
              <TimeZoneSelect id="timeZone" name="timeZone" saved={user.prefs?.timeZone} className="field" />
            </div>
          </div>
          <p className="text-[12.5px] text-muted">Right now it&rsquo;s <span className="font-mono text-ink-2">{formatDateTime(new Date().toISOString(), loc)}</span> with your saved settings.</p>
        </ActionForm>
      </Section>

      <Section title="Currency" icon={<Coins />}
        description="Money belongs to each CRM, so its whole team sees the same amounts. Set it in each CRM's General settings.">
        {owned.length === 0 ? <p className="text-sm text-muted">You don&rsquo;t own a CRM yet.</p> : (
          <ul className="divide-y divide-line text-sm">
            {owned.map((c) => (
              <li key={c.id} className="py-2.5 flex items-center gap-3">
                <span className="size-3 rounded-[3px] shrink-0" style={{ background: c.color }} />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-muted font-mono text-[12.5px]">{c.locale?.currency ?? "USD"}</span>
                <Link href={`/app/crm/${c.id}/general`} className="text-brand text-[13px] hover:underline">Change</Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

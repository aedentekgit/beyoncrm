import { requireCrmOwner } from "@/lib/auth";
import { userLocale } from "@/lib/crm";
import { formatDateTime } from "@/lib/format";
import { read } from "@/lib/db";
import { Empty } from "@/components/ui";
import { ScrollText } from "lucide-react";

export const metadata = { title: "Audit log" };

export default async function Audit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  const loc = userLocale(user);
  const events = read().audit.filter((a) => a.crmId === crm.id).slice(-300).reverse();
  if (!events.length) return <Empty icon={<ScrollText className="size-5" />} title="No activity yet" body="Every sign-in, edit, export and publish will be listed here." />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-[13px] min-w-[720px]">
        <thead className="text-left text-muted bg-paper">
          <tr>{["When", "Who", "Action", "Target", "IP"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id} className="border-t border-line">
              <td className="px-4 py-2.5 whitespace-nowrap text-muted">{formatDateTime(e.at, loc)}</td>
              <td className="px-4 py-2.5">{e.actor}</td>
              <td className="px-4 py-2.5 font-mono">{e.action}</td>
              <td className="px-4 py-2.5 text-ink-2 truncate max-w-[240px]">{e.target}</td>
              <td className="px-4 py-2.5 font-mono text-faint">{e.ip}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import Link from "next/link";
import clsx from "clsx";
import { Bell, CheckCheck } from "lucide-react";
import { read } from "@/lib/db";
import { runtimeAccess } from "@/lib/runtime";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Submit } from "@/components/form";
import { Empty } from "@/components/ui";
import { ago } from "@/components/crm-card";
import { markAllRead } from "../activity-actions";

export const metadata = { title: "Notifications" };

export default async function Notifications({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await runtimeAccess(slug, "/notifications");
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, user } = a;
  const me = user.email.toLowerCase();
  const list = read().notifications.filter((n) => n.crmId === crm.id && n.email === me).reverse();
  const unread = list.filter((n) => !n.read).length;

  return (
    <RuntimeShell a={a} active="__notifications">
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8">
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <Bell className="size-5" style={{ color: crm.color }} />
          <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Notifications</h1>
          {unread > 0 && <span className="text-sm text-muted">{unread} unread</span>}
          {unread > 0 && <form action={markAllRead.bind(null, slug)} className="ml-auto"><Submit><CheckCheck className="size-3.5" /> Mark all as read</Submit></form>}
        </div>
        {list.length === 0 ? (
          <Empty icon={<Bell className="size-5" />} title="You're all caught up" body="When someone assigns you a task, it shows up here and in your email." />
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {list.map((n) => (
              <li key={n.id}>
                <Link href={`${base}${n.href}`} className={clsx("flex items-start gap-3 px-5 py-3.5 hover:bg-paper", !n.read && "bg-white")}>
                  <span className={clsx("mt-1.5 size-2 rounded-full shrink-0", n.read ? "bg-transparent" : "bg-[var(--crm)]")} aria-label={n.read ? undefined : "Unread"} />
                  <span className={clsx("flex-1 text-sm", n.read ? "text-muted" : "text-ink font-medium")}>{n.text}</span>
                  <span className="text-[12px] text-faint shrink-0">{ago(n.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </RuntimeShell>
  );
}

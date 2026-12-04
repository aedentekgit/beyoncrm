import { Bell, Mail } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { Section } from "@/components/settings-section";
import { saveNotifications } from "../actions";

export const metadata = { title: "Notifications" };

/** Only alerts the app really sends are listed here. Security emails can't be turned off. */
export default async function Notifications() {
  const user = await requireUser("/app/settings/notifications");
  return (
    <>
      <Section title="Email notifications" icon={<Mail />} description={<>Sent to {user.email}.</>}>
        <ActionForm action={saveNotifications} submit="Save notification settings">
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" name="emailOnTask" defaultChecked={user.prefs?.emailOnTask !== false} className="size-5 mt-0.5 accent-[#3355ff]" />
            <span>
              <span className="font-medium block">Task assigned to me</span>
              <span className="text-sm text-muted">When a teammate assigns you a task in any CRM, with the record and due date.</span>
            </span>
          </label>
        </ActionForm>
      </Section>

      <Section title="Always on" icon={<Bell />} description="These keep your account safe or let your team reach you, so they can't be turned off.">
        <ul className="text-sm text-ink-2 space-y-2">
          <li><b className="font-medium">In-app notifications</b> <span className="text-muted">for tasks assigned to you, in each CRM&rsquo;s Notifications page.</span></li>
          <li><b className="font-medium">Security emails</b> <span className="text-muted">when your password or email changes, and password reset links.</span></li>
          <li><b className="font-medium">Invites</b> <span className="text-muted">when someone adds you to their CRM.</span></li>
        </ul>
      </Section>
    </>
  );
}

import { AtSign, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { userLocale } from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui";
import { ActionForm } from "@/components/form";
import { Section } from "@/components/settings-section";
import { resendVerification } from "../actions";
import { requestEmailChange, updateProfile } from "./actions";

// The Settings layout's title template only applies to its sub-pages, so this one spells it out.
export const metadata = { title: { absolute: "Profile · Settings · BeyonCRM" } };

export default async function Profile() {
  const user = await requireUser("/app/settings");
  return (
    <>
      <Section title="Profile" icon={<UserRound />} description="Your name appears to your teammates on notes, tasks, files and invites.">
        <div className="flex flex-wrap items-end gap-5">
          <span className="size-14 rounded-full bg-ink text-white grid place-items-center text-[22px] font-semibold shrink-0" aria-hidden>
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <ActionForm action={updateProfile} submit="Save name" inline className="flex-1 min-w-[260px]">
            <div className="flex-1 min-w-[220px]">
              <label className="label" htmlFor="name">Full name</label>
              <input id="name" name="name" defaultValue={user.name} required minLength={2} maxLength={80} autoComplete="name" className="field" />
            </div>
          </ActionForm>
        </div>
        <p className="text-[12.5px] text-faint mt-4">Member since {formatDate(user.createdAt, userLocale(user))}</p>
      </Section>

      <Section title="Email address" icon={<AtSign />}
        badge={user.emailVerified === false ? <Badge tone="amber">Not confirmed</Badge> : <Badge tone="mint">Confirmed</Badge>}
        description={<>You sign in with <b className="text-ink-2 font-medium">{user.email}</b>. Invites, password resets and task alerts go here.</>}>
        {user.emailVerified === false && (
          <div className="mb-5"><ActionForm action={resendVerification} submit="Resend confirmation link" variant="secondary" inline /></div>
        )}
        <ActionForm action={requestEmailChange} submit="Change email" variant="secondary">
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="label" htmlFor="new-email">New email</label>
              <input id="new-email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="email-password">Current password</label>
              <input id="email-password" name="password" type="password" required autoComplete="current-password" className="field" />
            </div>
          </div>
          <p className="text-[12.5px] text-muted">We send a link to the new address. Your email changes only when you open it, and your current address gets a heads-up.</p>
        </ActionForm>
      </Section>
    </>
  );
}

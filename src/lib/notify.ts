import "server-only";
import { id, mutate, now } from "./db";
import { appUrl, sendMail } from "./mail";
import type { Crm } from "./types";

const KEEP_PER_PERSON = 200;

/**
 * In-app notification for one team member of a CRM, plus an email when `email` is given.
 * `path` is inside the CRM (e.g. "/m/leads/rec_x"); the app adds the CRM's base when showing it.
 */
export async function notify(crm: Crm, to: string, text: string, path: string, email?: { subject: string; body: string }) {
  const recipient = to.toLowerCase();
  await mutate((db) => {
    db.notifications.push({ id: id("ntf_"), crmId: crm.id, email: recipient, text: text.slice(0, 300), href: path, at: now() });
    const mine = db.notifications.filter((n) => n.crmId === crm.id && n.email === recipient);
    if (mine.length > KEEP_PER_PERSON) {
      const drop = new Set(mine.slice(0, mine.length - KEEP_PER_PERSON).map((n) => n.id));
      db.notifications = db.notifications.filter((n) => !drop.has(n.id));
    }
  });
  if (email) {
    const link = `${await appUrl()}/s/${crm.slug}${path}`;
    await sendMail({ to: recipient, subject: email.subject, text: `${email.body}\n\n${link}\n\nYou get this because you're on the ${crm.name} team.` });
  }
}

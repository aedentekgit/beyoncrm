import "server-only";
import { issueToken } from "./auth";
import { appUrl, isDev, sendMail } from "./mail";
import type { User } from "./types";

/**
 * Emails a verification link. Server-only on purpose (not a server action), so a client can't
 * trigger it for someone else's account. Returns the link when it couldn't be sent in development.
 */
export async function sendVerification(user: Pick<User, "id" | "email" | "name">): Promise<{ sent: boolean; devLink?: string }> {
  const token = await issueToken(user.id, "verify", 24 * 60);
  const link = `${await appUrl()}/verify?token=${token}`;
  const r = await sendMail({
    to: user.email,
    subject: "Confirm your email for BeyonCRM",
    text: `Hi ${user.name.split(" ")[0]},\n\nConfirm this is your email address so we can send you invites, password resets and alerts.\n\n${link}\n\nThe link expires in 24 hours. If you didn't create a BeyonCRM account, ignore this email.`,
  });
  return { sent: r.sent, devLink: !r.sent && isDev() ? link : undefined };
}

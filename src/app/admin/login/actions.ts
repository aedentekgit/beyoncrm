"use server";
import { redirect } from "next/navigation";
import { adminAudit, adminConfigured, checkAdminLogin, endAdminSession, startAdminSession } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { clearFailures, clientIp, recordFailure, throttled } from "@/lib/auth";

/** email: echoed back so a failed attempt doesn't make the owner type it again. */
export type AdminLoginState = { error?: string; email?: string } | undefined;

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/admin") && !s.startsWith("/admin/login") && !s.includes("//") ? s : "/admin";
};

export async function adminLogin(_: AdminLoginState, fd: FormData): Promise<AdminLoginState> {
  if (!adminConfigured()) return { error: "Admin sign-in isn't set up on this server." };
  const ip = await clientIp();
  // 5 wrong tries from one address locks admin sign-in there for 15 minutes.
  const key = `admin-login|${ip}`;
  const email = String(fd.get("email") || "").slice(0, 200);
  if (throttled(key)) return { error: "Too many attempts. Wait 15 minutes and try again.", email };
  const err = checkAdminLogin(email, String(fd.get("password") || ""), String(fd.get("code") || ""));
  if (err) {
    await recordFailure(key);
    await audit(null, email.trim().toLowerCase().slice(0, 120) || "unknown", "admin.login_failed");
    return { error: err, email };
  }
  await clearFailures(key);
  await startAdminSession(email);
  await adminAudit({ email: email.trim().toLowerCase() }, "login");
  redirect(safeNext(fd.get("next")));
}

export async function adminLogout() {
  await endAdminSession();
  redirect("/admin/login");
}

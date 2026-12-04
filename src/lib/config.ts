import "server-only";
import { mutate, now, read } from "./db";
import { decryptField, encryptField, isEncrypted } from "./crypto";

/**
 * Platform settings that the owner can manage from the admin dashboard instead of editing .env.
 * A value set in the environment always wins (and shows as read-only in the dashboard), so a
 * deployment that manages secrets in its host keeps working unchanged. Secret values are stored
 * AES-256-GCM encrypted with the master key and are never sent to the browser in full.
 */
export const SETTINGS = [
  { key: "GEMINI_API_KEY", group: "gemini", label: "API key", secret: true, placeholder: "AIza…" },
  { key: "GEMINI_MODEL", group: "gemini", label: "Model", secret: false, placeholder: "gemini-2.5-flash" },
  { key: "ANTHROPIC_API_KEY", group: "anthropic", label: "API key", secret: true, placeholder: "sk-ant-…" },
  { key: "BEYONCRM_AI_MODEL", group: "anthropic", label: "Model", secret: false, placeholder: "claude-opus-5-5" },
  { key: "RESEND_API_KEY", group: "resend", label: "API key", secret: true, placeholder: "re_…" },
  { key: "MAIL_FROM", group: "resend", label: "Send from", secret: false, placeholder: "BeyonCRM <no-reply@yourdomain.com>" },
  { key: "PADDLE_API_KEY", group: "paddle", label: "API key", secret: true, placeholder: "pdl_sdbx_apikey_… or pdl_live_apikey_…" },
  { key: "PADDLE_CLIENT_TOKEN", group: "paddle", label: "Client-side token", secret: false, placeholder: "test_… or live_…" },
  { key: "PADDLE_WEBHOOK_SECRET", group: "paddle", label: "Webhook secret key", secret: true, placeholder: "pdl_ntfset_…" },
  { key: "PADDLE_PRICE_STARTER", group: "paddle", label: "Starter price ID", secret: false, placeholder: "pri_…" },
  { key: "PADDLE_PRICE_PRO", group: "paddle", label: "Pro price ID", secret: false, placeholder: "pri_…" },
  { key: "PADDLE_PRICE_BUSINESS", group: "paddle", label: "Business price ID", secret: false, placeholder: "pri_…" },
  { key: "STRIPE_SECRET_KEY", group: "stripe", label: "Secret key", secret: true, placeholder: "sk_live_… or sk_test_…" },
  { key: "STRIPE_WEBHOOK_SECRET", group: "stripe", label: "Webhook signing secret", secret: true, placeholder: "whsec_…" },
  { key: "STRIPE_PRICE_STARTER", group: "stripe", label: "Starter price ID", secret: false, placeholder: "price_…" },
  { key: "STRIPE_PRICE_PRO", group: "stripe", label: "Pro price ID", secret: false, placeholder: "price_…" },
  { key: "STRIPE_PRICE_BUSINESS", group: "stripe", label: "Business price ID", secret: false, placeholder: "price_…" },
  { key: "TOTALUM_VCAAS_API_KEY", group: "totalum", label: "API key", secret: true, placeholder: "" },
  { key: "TOTALUM_API_URL", group: "totalum", label: "API URL", secret: false, placeholder: "https://builder-api.totalum.app" },
  { key: "BEYONCRM_CODE_STUDIO", group: "totalum", label: "Show Code Studio and Custom CRM to customers (on / off)", secret: false, placeholder: "off" },
] as const;

export type SettingKey = (typeof SETTINGS)[number]["key"];
export type SettingGroup = (typeof SETTINGS)[number]["group"];

const PLATFORM = "__platform";

export const settingDef = (key: string) => SETTINGS.find((s) => s.key === key);

/** The value to use: environment first, then the value saved in the dashboard. */
export function config(key: SettingKey): string | undefined {
  const env = process.env[key];
  if (env) return env;
  const stored = read().settings?.[key];
  if (!stored) return undefined;
  if (!isEncrypted(stored)) return stored;
  const plain = decryptField(PLATFORM, stored);
  return plain === "[unreadable]" ? undefined : plain;
}

export type SettingStatus = { key: SettingKey; source: "env" | "saved" | null; preview?: string; updatedAt?: string };

/** What the dashboard may show: where a value comes from and, for secrets, only the last 4 characters. */
export function settingStatus(key: SettingKey): SettingStatus {
  const def = settingDef(key)!;
  const source = process.env[key] ? "env" : read().settings?.[key] ? "saved" : null;
  const value = source ? config(key) : undefined;
  const preview = value ? (def.secret ? `••••${value.slice(-4)}` : value) : undefined;
  return { key, source, preview, updatedAt: read().settings?.[`${key}__at`] };
}

/** Saves (or with null, removes) a dashboard value. Environment values can't be changed here. */
export async function saveSetting(key: SettingKey, value: string | null) {
  const def = settingDef(key)!;
  await mutate((db) => {
    db.settings ??= {};
    if (value === null || value === "") {
      delete db.settings[key];
      delete db.settings[`${key}__at`];
    } else {
      db.settings[key] = def.secret ? encryptField(PLATFORM, value) : value;
      db.settings[`${key}__at`] = now();
    }
  });
}

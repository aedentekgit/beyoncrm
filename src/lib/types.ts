import type { CurrencyCode, DateFormat } from "./format";

export type FieldType =
  | "text"
  | "longtext"
  | "email"
  | "phone"
  | "number"
  | "currency"
  | "date"
  | "select"
  | "checkbox"
  | "url"
  | "relation"
  /** Several of the options (stored as a string array). */
  | "multiselect"
  /** 1 to 5 stars. */
  | "rating"
  /** A teammate on this CRM (stored as their email). */
  | "user";

export interface Field {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Encrypted at rest (AES-256-GCM) and masked in lists. */
  sensitive?: boolean;
  options?: string[];
  /** For relation fields: key of the target module. */
  relation?: string;
  showInTable?: boolean;
  /** Who can see this field in the hosted CRM. Owners and admins always can. Default: everyone. */
  visibleTo?: FieldAccess;
}

export type FieldAccess = "everyone" | "editors" | "admins";

export interface Module {
  id: string;
  key: string;
  name: string;
  singular: string;
  icon: string;
  fields: Field[];
  /** Key of a select field whose options are the kanban stages. */
  pipelineField?: string;
  /** Key of a currency/number field summed per stage. */
  valueField?: string;
}

export interface CrmSchema {
  modules: Module[];
}

export type PlanId = "free" | "starter" | "pro" | "business";

export interface SecuritySettings {
  requireMfa: boolean;
  ipAllowlist: string[];
  sessionTimeoutMin: number;
  maskSensitive: boolean;
  auditLog: boolean;
  dataRegion: "eu" | "us" | "in";
  retentionDays: number;
  consentTracking: boolean;
}

export interface Domain {
  host: string;
  token: string;
  status: "pending" | "verified" | "failed";
  checkedAt?: string;
  verifiedAt?: string;
  lastError?: string;
}

export interface Member {
  email: string;
  role: "admin" | "editor" | "viewer";
  addedAt: string;
}

export interface CrmVersion {
  version: number;
  publishedAt: string;
  publishedBy: string;
  schema: CrmSchema;
  /** Set when this version was created by rolling back to an older one. */
  restoredFrom?: number;
}

export interface Crm {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  template: string;
  plan: PlanId;
  status: "draft" | "live";
  schema: CrmSchema;
  published?: CrmSchema;
  versions: CrmVersion[];
  domains: Domain[];
  members: Member[];
  security: SecuritySettings;
  totalum?: { projectId: string; status: string; previewUrl?: string; startedAt: string };
  /** File id of the uploaded logo (see FileMeta). */
  logo?: string;
  /** Paid plans: show "Built with BeyonCRM" in the hosted CRM. Always shown on Free. */
  showBranding?: boolean;
  /** Currency, date format and time zone the team sees. Missing = DEFAULT_LOCALE (lib/format). */
  locale?: { currency: CurrencyCode; dateFormat: DateFormat; timeZone: string };
  /** Set by a platform admin: the hosted CRM is closed to its team until lifted. */
  suspended?: { at: string; by: string; reason?: string };
  /** The paid subscription behind this CRM's plan, kept in sync by the provider's webhooks. */
  billing?: {
    provider: "paddle" | "stripe";
    subscriptionId?: string;
    customerId?: string;
    /** active, trialing, past_due, paused or canceled */
    status?: string;
    /** Set when a cancellation takes effect at the end of the period. */
    cancelsAt?: string;
    updatedAt: string;
  };
  /** The AI builder conversation for this CRM (newest last, capped). */
  chat?: ChatMessage[];
  /** Code Studio apps built for this CRM with Totalum (Pro and Business). */
  studio?: StudioApp[];
  /**
   * "custom": the whole CRM is an app Totalum's AI writes (see crm.app); BeyonCRM keeps the account,
   * plan and billing, and its address forwards to the app. Missing or "quick": the CRM runs in BeyonCRM.
   */
  kind?: "quick" | "custom";
  /** Public web forms that create records (see /f/[formId]). */
  forms?: WebForm[];
  /** REST API keys (only the SHA-256 of each key is kept). */
  apiKeys?: ApiKey[];
  /** URLs told about record changes. */
  webhooks?: Webhook[];
  /** The Custom CRM's app (kind "custom" only). */
  app?: StudioApp;
  createdAt: string;
  updatedAt: string;
}

export interface WebForm {
  /** Also the public address: /f/<id>. */
  id: string;
  module: string;
  title: string;
  intro?: string;
  /** Field keys shown, in order. */
  fields: string[];
  submitLabel: string;
  successMessage: string;
  /** Teammate who owns new records and is notified. */
  owner: string;
  enabled: boolean;
  submissions?: number;
  createdAt: string;
  createdBy: string;
}

export interface ApiKey {
  id: string;
  name: string;
  /** First characters of the key, to recognise it in the list. */
  prefix: string;
  hash: string;
  createdAt: string;
  createdBy: string;
  lastUsedAt?: string;
}

export type WebhookEvent = "record.created" | "record.updated" | "record.deleted";

export interface Webhook {
  id: string;
  url: string;
  events: WebhookEvent[];
  /** Signs each delivery (HMAC-SHA256), shown once to the owner. */
  secret: string;
  enabled: boolean;
  lastStatus?: number | "error";
  lastAt?: string;
  createdAt: string;
}

/** One line in the AI builder chat. tone "upgrade" shows an upgrade button with the message. */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  tone?: "upgrade" | "error";
}

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  mfaSecret?: string;
  mfaEnabled: boolean;
  /** Set by a platform admin: the person can't sign in until lifted. */
  suspended?: { at: string; by: string; reason?: string };
  /** Undefined for accounts created before verification existed. */
  emailVerified?: boolean;
  /** Personal settings. Missing values fall back to defaults. */
  prefs?: UserPrefs;
  createdAt: string;
}

export interface UserPrefs {
  /** How the dashboard shows dates and times for this person. */
  dateFormat?: DateFormat;
  timeZone?: string;
  /** Email me when someone assigns me a task (in-app notifications always show). Default on. */
  emailOnTask?: boolean;
}

/** One-time link for password reset, email verification or an email change. Only the SHA-256 of the token is stored. */
export interface AuthToken {
  hash: string;
  userId: string;
  kind: "reset" | "verify" | "email";
  /** For "email": the new address being confirmed. */
  data?: string;
  createdAt: string;
  expiresAt: string;
}

/** A note or task attached to a record. */
export interface Activity {
  id: string;
  module: string;
  recordId: string;
  kind: "note" | "task" | "email";
  body: string;
  /** Emails only: recipient and subject. */
  to?: string;
  subject?: string;
  /** Tasks only: due date (YYYY-MM-DD), assignee email, completion. */
  due?: string;
  assignee?: string;
  done?: boolean;
  doneAt?: string;
  /** The due date a reminder was last sent for (so each due date is reminded once). */
  reminded?: string;
  by: string;
  at: string;
}

/** An uploaded file. recordId "__logo" is the CRM logo. Bytes live in DATA_DIR/files/<crmId>/<id>. */
export interface FileMeta {
  id: string;
  crmId: string;
  module: string;
  recordId: string;
  name: string;
  type: string;
  size: number;
  by: string;
  at: string;
}

export interface Notification {
  id: string;
  crmId: string;
  /** Recipient, lower-case. */
  email: string;
  text: string;
  href: string;
  at: string;
  read?: boolean;
}

/** A saved search/filter/sort for one module. */
export interface SavedView {
  id: string;
  crmId: string;
  module: string;
  name: string;
  /** Query string without "?" (q, view, sort, dir, f_<field>). */
  query: string;
  /** Creator email. Shared views are visible to the whole team. */
  by: string;
  shared: boolean;
  createdAt: string;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  mfaPassed: boolean;
  ip?: string;
  userAgent?: string;
}

export interface CrmRecord {
  id: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  /** The teammate responsible for this record (email). Missing = whoever created it. */
  owner?: string;
  /** Consent tracking (CRM security setting): when and how this person agreed to be contacted. */
  consent?: { at: string; source: string; by: string };
}

export interface AuditEvent {
  id: string;
  crmId: string | null;
  actor: string;
  action: string;
  target?: string;
  ip?: string;
  at: string;
  meta?: Record<string, unknown>;
}

export interface Database {
  users: User[];
  sessions: Session[];
  crms: Crm[];
  records: Record<string, Record<string, CrmRecord[]>>;
  audit: AuditEvent[];
  tokens: AuthToken[];
  activities: Record<string, Activity[]>;
  files: FileMeta[];
  notifications: Notification[];
  views: SavedView[];
  /** Platform settings saved from the admin dashboard (API keys are encrypted). See lib/config. */
  settings: Record<string, string>;
  /** Failed sign-in attempts per "ip|email" key, kept across restarts (see lib/auth throttled()). */
  throttle: Record<string, { n: number; until: number }>;
  /** Automation rules per CRM id (see lib/automations). */
  automations: Record<string, Automation[]>;
  /** Delayed automation runs, oldest first (see lib/jobs). */
  queue: QueuedRun[];
}

export interface AutomationCondition {
  field: string;
  op: "is" | "not" | "empty" | "filled";
  value?: string;
}

export interface QueuedRun {
  id: string;
  crmId: string;
  ruleId: string;
  module: string;
  recordId: string;
  actor: string;
  runAt: string;
}

/** "When this happens in a module, do that." Runs on record changes in the hosted CRM. */
export interface Automation {
  id: string;
  name: string;
  module: string;
  enabled: boolean;
  trigger:
    | { kind: "created" }
    | { kind: "field"; field: string; /** Empty = any change. */ value?: string };
  /** All must hold (on the record after the change) for the rule to run. */
  conditions?: AutomationCondition[];
  /** Wait this long before acting; the conditions are checked again then. */
  delayMinutes?: number;
  action:
    | { kind: "task"; body: string; /** Empty = the person who made the change; "__owner" = the record's owner. */ assignee?: string; dueInDays?: number }
    | { kind: "notify"; /** An email, "__actor" or "__owner". */ to: string; text: string }
    | { kind: "set"; field: string; value: string };
  runs?: number;
  lastRunAt?: string;
  createdBy: string;
  createdAt: string;
}

/** One Code Studio app: a hosted web app Totalum builds and changes from the customer's chat. */
export interface StudioApp {
  projectId: string;
  label: string;
  createdAt: string;
  createdBy: string;
  /** building: the agent is working; ready: the preview shows the latest change; error: the last run failed. */
  agent: "building" | "ready" | "error";
  /** The agent's current step while building (thinking, working, build, …). */
  stage?: string;
  runId?: string;
  previewUrl?: string;
  liveUrl?: string;
  deploy?: { status: "deploying" | "success" | "error"; at: string; error?: string };
  creditsSpent?: number;
  /** Custom CRMs on Free: change requests sent so far (Free includes a few). */
  changes?: number;
  /** A restore to an older version that is running (Totalum takes a few minutes). */
  restoring?: { versionId: string; label: string; at: string };
  chat: StudioMessage[];
  updatedAt: string;
}

export interface StudioMessage { id: string; role: "user" | "agent"; text: string; at: string; tone?: "error" | "live" }

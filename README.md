# BeyonCRM

Build your own CRM by describing it, shape it in a visual builder, and host it on your own domain with encryption, audit logs and MFA built in.

## What's in v0.1

| Area | What works |
| --- | --- |
| **Landing** | Marketing site: hero, how it works, security pack, hosting, comparison, pricing (USD and INR). |
| **Accounts** | Sign up / sign in, scrypt password hashing, signed HTTP-only sessions, login throttling, authenticator-app MFA (TOTP, QR code). Password reset and email verification by one-time link, active sessions with sign-out per device or "all others", team invites by email. Email via Resend (`RESEND_API_KEY`); in development links are shown on screen instead. |
| **Create a CRM** | Describe it in words (Claude drafts modules, fields and pipeline; falls back to the closest template without an API key) or pick one of 6 templates: Sales, Real estate, Agency, Support desk, Admissions, Blank. |
| **Builder** | Modules, 14 field types (including multiple choice, rating and teammate), required / encrypted / show-in-list toggles, per-field visibility (everyone / hide from viewers / admins only), choice options, links between modules, kanban pipeline + value sum, brand colour, live preview. "Ask AI to change this CRM" edits the draft by chat (review, undo, then save). Save draft, publish, versions with one-click rollback. |
| **Branding** | Logo upload (PNG/JPG/WebP, checked by file signature), brand colour, white-label (hide "Built with BeyonCRM" on Starter and up); hosted CRMs use the CRM's name and logo in the browser tab. |
| **Hosted CRM** | The tenant app your customer's team uses: dashboard with pipeline breakdown and "My tasks", Reports (periods, records per month, breakdowns, tasks by person, CSV export), calendar of tasks and record dates, automations (on create or field change, with conditions and delays: create a task, notify a teammate or set a field), record owners, duplicate check on create and import, email to contacts from a record (Resend), due-task reminders, consent tracking, public web forms (link or iframe embed), table and drag-and-drop kanban views, search across all modules, filters, column sorting, pagination, saved views (personal or shared), bulk delete and bulk field changes, CSV import (header matching, DD/MM dates, ₹ amounts, row-level error report) and CSV export, notes, tasks with due dates and assignees, file attachments, notifications (in-app + email), roles (owner, admin, editor, viewer). Served at `/s/<slug>`, at `<slug>.beyoncrm.app`, or on a verified custom domain. |
| **Security pack** | AES-256-GCM field encryption (key per CRM), masking in lists, audit log of every change and every reveal of sensitive data, enforce MFA for the team, IP allowlist (IPv4/CIDR), idle session timeout, data retention purge, full JSON export, erase-a-person (right to be forgotten). |
| **API** | Pro+: REST API with per-CRM keys and signed webhooks. See [docs/API.md](docs/API.md). |
| **Domains** | Free subdomain; custom domains with CNAME + TXT verification against real DNS; Caddy on-demand TLS approved by `/api/tls/ask`. |
| **Plans & billing** | Free / Starter $19 / Pro $59 / Business $199 per CRM, with limits enforced (modules, records, seats, features). Stripe Checkout + signed webhook; demo mode when Stripe isn't configured. |
| **Code Studio** | Pro+: generate a custom code extension for a CRM through the Totalum API (the engine behind `totalumlabs/ai-app-builder-open`). Hidden from customers until `BEYONCRM_CODE_STUDIO=on` (it spends your Totalum credits). |
| **Related lists** | A record page lists the records in other modules that link to it (a Company shows its Deals), with "Add" pre-linked. |
| **Publish preview** | Before a live CRM is republished, the owner sees every change and which ones touch existing data. |
| **Build from a spreadsheet** | Upload a CSV: columns become fields (types guessed from the values) and rows become records. |

## Run locally

```bash
cp .env.example .env.local      # fill BEYONCRM_MASTER_KEY at least
npm install
npm run dev                      # http://localhost:3000
```

`npm run dev` is for editing code: it compiles each page the first time you open it (about 1–2 s) and renders in React's slow development build (about 0.3 s per page). To **use** the app at full speed, run the production build instead, where pages load in about 25 ms and links preload:

```bash
npm run fast                     # build, then serve on http://localhost:3001
```

Production mode needs `BEYONCRM_MASTER_KEY` in `.env.local` and refuses to start pages without it. Don't change the key once real data exists: encrypted fields and sign-in cookies depend on it.

Data is stored in `data/beyoncrm.json` (see *Storage* below). `npm test` runs the crypto checks, `npm run typecheck` the type check.

## Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md). Short version: a VPS managed with **Coolify**, this repo deployed with its Dockerfile (Coolify's proxy) or as a Docker Compose app (`app` + `caddy`), DNS `A beyoncrm.app`, `A *.beyoncrm.app` and `A cname.beyoncrm.app` pointing at it.

## Secrets

Keep keys in `.env` (never committed) or in Coolify's environment variables:
`BEYONCRM_MASTER_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `TOTALUM_VCAAS_API_KEY`, `RESEND_API_KEY`, `PADDLE_*`, `STRIPE_*`. Never paste them into chat, issues or code.

## Storage

v0.1 uses one JSON file with atomic writes so it runs with zero infrastructure. All access goes through `src/lib/db.ts` (`read` / `mutate`), which is where the Postgres adapter goes next (schema per tenant on Starter/Pro, own database on Business). Don't put real customer data on the JSON store beyond a pilot.

Background jobs (`src/lib/jobs.ts`, started from `src/instrumentation.ts`) run hourly: task reminders for due and overdue tasks, data-retention purges for every CRM, and one copy of the data file per day in `data/backups/` (newest 14 kept).

## Project layout

```
src/app/page.tsx              landing
src/app/(auth)/               sign up, sign in, MFA
src/app/app/                  owner dashboard: CRMs, builder, domains, security, team, audit, billing, studio
src/app/s/[slug]/             the hosted CRM your customers' teams use
src/app/api/                  export, Stripe webhook, TLS ask, health
src/middleware.ts             host-based routing for subdomains and custom domains
src/lib/                      auth, crypto, storage, templates, AI, integrations, plans
deploy/Caddyfile              TLS edge
```

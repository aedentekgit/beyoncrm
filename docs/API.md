# BeyonCRM REST API and webhooks

Available on the **Pro** and **Business** plans, for published CRMs. Create keys and webhooks in
**CRM › API**. A key belongs to one CRM and acts like an admin of it: it reads every field
(encrypted fields are returned decrypted) and can create, change and delete records.

## Authentication

```
Authorization: Bearer bcrm_…
```

Each key can make 120 requests a minute (`429 rate_limited` above that). Only a SHA-256 of the key
is stored, so a lost key can't be shown again: revoke it and create a new one.

## Endpoints

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/v1/modules` | The CRM's modules and fields (key, label, type, options) |
| GET | `/api/v1/records/:module` | Records, newest first. `?limit=1-100&page=1&updated_since=ISO&q=text` |
| POST | `/api/v1/records/:module` | Create a record. `?allow_duplicate=1` skips the email/phone check |
| GET | `/api/v1/records/:module/:id` | One record |
| PATCH | `/api/v1/records/:module/:id` | Change only the fields sent |
| DELETE | `/api/v1/records/:module/:id` | Delete a record with its notes, tasks and files |

Bodies are `{ "data": { "<field key>": value } }` (the fields at the top level also work).
Multiple-choice fields take an array, yes/no fields a boolean, teammate fields an email.
Send `"_owner": "teammate@company.com"` to set the record's owner.

Records come back as:

```json
{ "id": "rec_…", "data": { "name": "Asha Rao", "email": "asha@example.com" }, "owner": "you@company.com",
  "createdAt": "…", "updatedAt": "…", "createdBy": "api" }
```

Errors are `{ "error": { "code": "…", "message": "…" } }`: `401 unauthorized`, `403 plan | not_live | suspended | limit`,
`404 not_found`, `400 bad_json | unknown_fields`, `409 duplicate` (with the existing record's `id`), `422 invalid` (with `fields`).

Creating, changing and deleting through the API runs the CRM's automations and webhooks and is written to the audit log.

## Webhooks

BeyonCRM sends a `POST` with JSON to your https URL when a record is created, updated or deleted:

```json
{ "event": "record.created", "crm": { "id": "crm_…", "slug": "acme" }, "at": "…",
  "data": { "module": "leads", "record": { "id": "rec_…", "data": { … } } } }
```

Headers: `X-BeyonCRM-Event` and `X-BeyonCRM-Signature: sha256=<hex>`, the HMAC-SHA256 of the raw
body with the webhook's signing secret. Check it before trusting a delivery:

```js
const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
const ok = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(req.headers["x-beyoncrm-signature"]));
```

Deliveries time out after 8 seconds and aren't retried; the CRM › API page shows each webhook's last status.
Webhook URLs must be public https addresses (private networks and localhost are refused).

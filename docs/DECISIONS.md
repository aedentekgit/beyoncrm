# Decisions and guesses (v0.1)

Marked **guess** where AEDEN hasn't confirmed yet.

## Hosting stack: Coolify (recommended), not CapRover or Dokploy
From the lists shared (Awesome-Web-Hosting, the `vps-server` and `freevps` topics), the realistic open-source PaaS options are Coolify, Dokploy and CapRover.

- **Coolify** (Apache-2.0): the most active and widely used; deploys from GitHub, manages env secrets, scheduled database backups to S3, multiple servers from one dashboard, and has an API. That covers running our platform today and provisioning dedicated servers for Business-plan customers later.
- **Dokploy**: lighter and good, but younger, with a smaller ecosystem for multi-server and backups.
- **CapRover**: stable but slower-moving; its one-app-per-container model doesn't add anything for us.
- The `freevps` lists are free-tier VPS offers. Fine for a demo, not for hosting customer data.

We don't deploy one container per customer CRM. Every CRM is data (a versioned schema) served by one shared runtime, routed by hostname. That keeps hosting cheap and makes the security pack apply to every tenant equally. Coolify hosts the platform; Caddy terminates TLS for all tenant hosts.

## Totalum (ai-app-builder-open)
Used as an optional **Code Studio** (Pro+) for custom code extensions, not as the core. Reason: the open repo is a UI over the paid Totalum API (code generation and hosting happen on Totalum's servers), so building the core on it would put every customer's CRM on a third party's infrastructure and cost per build. Our own engine keeps data, hosting margin and security under our control.

## Product guesses
- **Guess:** first customer is SMBs (sales, real estate, agencies, education), with agencies reselling later.
- **Guess:** India and global both: USD pricing with INR shown; India data region on Business.
- **Guess:** no-code first; developers get Code Studio and, later, a public API.
- **Guess:** prices $19 / $59 / $199 per CRM per month (₹1,499 / ₹4,499 / ₹14,999).
- **Guess:** root domain `beyoncrm.app`. Configurable with `BEYONCRM_ROOT_DOMAIN`.

## Next
1. Postgres adapter behind `src/lib/db.ts`, with backups.
2. Email: invites, password reset, verification.
3. Razorpay alongside Stripe if India is a priority.
4. Public REST API + webhooks per CRM, then SSO (SAML/OIDC) for Business.
5. Consent tracking fields (setting is in the UI, marked "coming soon").

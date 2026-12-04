# Deploying BeyonCRM with Coolify

1. **Server.** A VPS with 2 vCPU / 4 GB RAM (Hetzner, DigitalOcean, AWS Lightsail…). Install Coolify: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash`.
2. **DNS** at your registrar, all pointing to the server IP:
   - `A beyoncrm.app`, `A www.beyoncrm.app`, `A app.beyoncrm.app`
   - `A *.beyoncrm.app` (tenant subdomains)
   - `A cname.beyoncrm.app` (customers CNAME their own domains here)
3. **App.** Pick one:
   - **A. Simple (Coolify's own proxy).** New resource → your GitHub repo → **Dockerfile** build pack. Port `3000`, persistent storage mounted at `/data`, domains `https://beyoncrm.app,https://app.beyoncrm.app` and a wildcard `https://*.beyoncrm.app` (needs a DNS-challenge certificate in Coolify). Customer custom domains are added to the app's domain list by hand in this mode.
   - **B. Full (bundled Caddy).** New resource → **Docker Compose**, using `docker-compose.yml`. Caddy issues certificates for every verified customer domain automatically (on-demand TLS, approved by `/api/tls/ask`). Because it serves ports 80/443 itself, run this stack on its own server or stop Coolify's proxy on that server (Servers → Proxy → Stop).
4. **Environment.** Add the variables from `.env.example` in Coolify's environment tab (at least `BEYONCRM_MASTER_KEY`, generated with `openssl rand -base64 48`, plus `ACME_EMAIL`). Set `BEYONCRM_REGION` (`eu`, `us` or `in`) to where the server is. Keep the Totalum, Gemini, Anthropic, Paddle and Stripe keys here, never in the repo.
5. **Volumes.** `/data` (the `beyoncrm-data` volume) holds the data file, uploaded files and `backups/`, where the app keeps a copy of the data file from each of the last 14 days. Those copies sit on the same disk, so also turn on your provider's server snapshots or copy `/data` off the server on a schedule.
6. **Stripe.** Create three recurring prices, set `STRIPE_PRICE_*`, and point a webhook at `https://app.beyoncrm.app/api/stripe/webhook` for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
7. **Check.** `https://app.beyoncrm.app/api/health` returns `{"ok":true}`.

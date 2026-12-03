# Operations and security

## Resources

Cloudflare Workers serves the application. D1 stores application data and private R2 stores media. Deployment bindings are configured in `wrangler.jsonc`.

Compatibility was verified against installed Astro 7.4.2, adapter 14.4.2 and Wrangler 4.152.0. The adapter uses `@astrojs/cloudflare/entrypoints/server`; its generated deployment config lives under `dist/server`. Astro's built-in sessions are disabled because this app uses D1 sessions.

## Secrets

Set with `npx wrangler secret put NAME` (interactive stdin):

| Name | Purpose |
| --- | --- |
| `PASSWORD_PEPPER` | Random 48-byte server secret used with password hashing. Losing/changing it requires owner password reset. |
| `SETUP_TOKEN` | Random 32-byte one-time bootstrap token. Remove after owner setup. |
| `TURNSTILE_SECRET` | Server-side verification key; never use the public site key here. |

Nonsecret configuration: `SITE_URL`, `TURNSTILE_SITE_KEY`, `LAUNCH_READY`. The development `.dev.vars` uses independent random credentials and is ignored by Git. Production secrets are not recoverable from the repository. Store recovery material in the owner's password manager.

## Security design and limits

- Parameterized SQL; Zod validation; escaped Astro templates.
- Single owner, no registration. Setup requires a high-entropy token and a database constraint prevents two owners.
- Passwords: salted PBKDF2-SHA256 with 100,000 iterations plus independent server pepper, using Workers WebCrypto. This uses Workers' supported iteration ceiling, below OWASP's general 600,000-iteration PBKDF2 recommendation. Strong owner passwords, pepper, and login rate limits are required compensating controls; evaluate an external identity provider or a revised password KDF if the security requirements grow. Do not weaken it to meet CPU budgets.
- Sessions use random 256-bit tokens; only SHA-256 token hashes are stored in D1. Secure, HttpOnly, SameSite=Strict `__Host-` cookie, eight-hour expiry, server revocation.
- Administrative mutations require authentication, exact same-origin `Origin`, rejection of cross-site fetch metadata, and session-bound HMAC CSRF tokens, alongside JSON or multipart encoding and SameSite cookies. Login/setup require same-origin JSON requests. No CORS API access.
- Login/setup: eight attempts per IP per 15 minutes. Public enquiries: five attempts per IP per hour, Turnstile action and hostname validation, consent and honeypot.
- CSP rejects inline scripts and script attributes; compiled scripts are external. Inline styles remain supported. No arbitrary user HTML is rendered. PDFs receive a separate sandbox CSP. All responses use MIME sniffing protection. The Worker enforces HTTPS before static asset handling and applies HSTS; errors remain generic.
- Public HTML uses revision-keyed edge caching. Every listing/media/settings/plot mutation increments D1 revision transactionally. HTML requests check revision before cache lookup. Search/filter pages are not cached.
- R2 object bytes use edge cache after checking current D1 publication state. Browser responses require revalidation. Drafts and unpublished assets remain inaccessible even if bytes exist in edge cache.
- WebP/PDF content signatures and size are checked server-side; SVG and arbitrary HTML are rejected. These checks are not malware scanning. Only the owner can upload; use trusted PDFs.
- Pending media rows are written before R2 objects. Failures remain trackable. Maintenance removes pending objects older than one day. Upload limits: 10 MB input/PDF, 2.5 MB optimized photo, 300 KB thumbnail, 3 GB total application storage budget. Concurrent uploads can slightly exceed the budget; monitor the provider dashboard.
- Enquiry retention review is manual. Run dashboard cleanup periodically for expired sessions/rate limits and interrupted uploads.

## Budget (verified 24 October 2026)

| Service | Included free allowance | Operational caution |
| --- | --- | --- |
| Workers Free | 100,000 requests/day; 10 ms CPU/invocation | Limits can cause failures; don't enable paid upgrade without approval. |
| D1 Free | 5M rows read/day; 100K rows written/day; 5 GB total account storage | Indexed queries and revision reads consume quotas. |
| R2 Standard | 10 GB-month; 1M Class A and 10M Class B operations/month; no egress charge | R2 subscription has usage-based overages; this is not a guaranteed spending cap. |
| Turnstile Free | Free plan widget service | Keep allowed hostnames restricted to this site. |

Check Workers usage, D1 Metrics, and R2 usage/billing at least monthly, and more frequently after promotion or unusual traffic. Configure account billing alerts if available; alerts do not enforce a spending cap. Account-wide usage from other applications also counts. Under-3-GB media alone does not guarantee zero cost because operation counts matter.

Official references:
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/r2/pricing/
- https://developers.cloudflare.com/r2/get-started/
- https://docs.astro.build/en/guides/integrations-guide/cloudflare/

## Launch content gate

Keep `LAUNCH_READY=false` until actual listings and photos are entered, business text/privacy practices are reviewed, office hours/location link are confirmed, and owner access is established. Then set true, bump `site_settings.revision`, build and deploy. Indexing is intentionally disabled on the unfinished collection; Lighthouse SEO reflects this. Do not publish sample property claims.

## Recovery of owner access

With authenticated Wrangler access, back up D1 first, remove only the single owner and sessions, set a fresh `SETUP_TOKEN`, and have the owner create a new password through `/admin/setup`. Removing the owner cascades sessions; it does not remove listings or enquiries. This is an administrative recovery operation, not a public endpoint. Remove the setup secret again afterward.

Cloudflare analytics auto-injection is suppressed with `Cache-Control: no-transform` on cached public pages. Reference: https://developers.cloudflare.com/web-analytics/get-started/

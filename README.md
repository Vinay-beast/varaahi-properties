# Varaahi Associates

Land and plot website for **varaahiproperties.com**. Astro 7 + TypeScript + Tailwind CSS, deployed on Cloudflare Workers with D1, private R2 Standard storage, and Turnstile.

## Run locally

Requires Node 22.12+ and npm. Versions are locked in `package-lock.json`.

```sh
npm ci
npx wrangler d1 migrations apply DB --local
# Create .dev.vars with random PASSWORD_PEPPER and SETUP_TOKEN (see docs/OPERATIONS.md).
npm run dev
```

Local Workers emulation keeps data in `.wrangler/`; it does not upload to production. R2 is emulated locally. Open `/admin/setup`, enter the local setup token and choose your own username/password. No default credentials exist.

## Validate

```sh
npm run check
npm run lint
npm test
python tests/database.py
npm run build
npx playwright install chromium
# With local server running:
npm run test:e2e
```

`scripts/qa-admin.mjs` is an opt-in destructive QA fixture runner for a **new, unprovisioned** installation. It creates explicitly labelled temporary records, verifies media and admin behavior, then removes them and its own owner account. Do not run after the real owner has provisioned an account. It never deletes an existing owner.

## Deploy

```sh
npx wrangler login
npx wrangler d1 migrations apply DB --remote
npm run deploy
```

Deploy uses existing Cloudflare resources in `wrangler.jsonc`; it does not activate subscriptions. Never replace the database ID with a different live database or run initial provisioning scripts again without checking existing state. Keep secrets out of Git and shell arguments.

## Guides

- [Owner guide](docs/OWNER-GUIDE.md)
- [Operations, budget and security](docs/OPERATIONS.md)
- [Backup and recovery](docs/BACKUPS.md)
- [Delivery checklist and verification](docs/STATUS.md)

No actual property inventory, prices, approvals or photographs have been supplied. The empty collection and labelled illustration are intentional. Search-engine indexing remains disabled (`LAUNCH_READY=false`) until genuine content and owner review are complete.

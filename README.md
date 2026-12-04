# Varaahi Associates

Land and plot website for **varaahiproperties.com**. Astro 7 + TypeScript + Tailwind CSS, deployed on Cloudflare Workers with D1, private R2 Standard storage, and Turnstile.

## Where the code lives

This is one full-stack Astro application. Astro discovers routes from `src/pages`, so keep that directory instead of moving routes into a separate backend project.

| Folder or file | Purpose |
| --- | --- |
| `src/pages/*.astro` and page subfolders | Public website pages and owner admin screens (frontend rendered on the server) |
| `src/frontend/components`, `src/frontend/layouts`, `src/frontend/styles` | Reusable interface, page shells and CSS |
| `src/frontend/scripts` | Browser interactions, forms and animations |
| `src/pages/api` | Astro HTTP entrypoints; larger handlers are in `src/backend/routes` |
| `src/pages/media` | Authorized media delivery |
| `src/backend/services`, `src/backend/db` | Content/catalogue operations and database helpers |
| `src/backend/auth.ts`, `security.ts`, `validation.ts`, `upgrade.ts` | Authentication, request security and active feature validation |
| `src/middleware.ts` | Request, session and CSRF checks |
| `src/worker.ts` | Cloudflare entrypoint and response controls |
| `public` | Static assets |
| `migrations` | Ordered database schema changes; keep earlier migrations for clean installs and recovery |
| `tests` | Regression checks; not shipped as website pages |
| `scripts` | Maintenance, backup and explicit QA commands |
| `docs` | Owner instructions, operations and recovery |

`README.md` is the starting guide. Tests such as `categories.test.ts` and `database.py` check behavior and database changes; deleting them would remove verification, not make the website faster.

Local-only folders include `node_modules` (installed packages), `dist` and `.astro` (generated build files), `.wrangler` (local Cloudflare state), `.tools` (local tool binaries/helpers), `backups` and `graphify-out` (code map). Do not reorganize dependency folders or delete local database state as routine cleanup. `.dev.vars` contains local secrets and must stay out of Git.

VS Code hides generated files, installed tools and backups for navigation only; the files remain on disk. Graphify remains visible and is preserved as a pre-refactor snapshot, so its stored source paths may be historical. Maintenance reports go to ignored `.tools/reports/`; backup verification stays with its dated backup.

## GitHub and deployment

Saving a file does not create a commit, pushing does not automatically deploy this project, and a Cloudflare deployment does not update GitHub. Commit coherent, reviewed changes, then push them to keep GitHub current; there is no need to commit every individual edit. No automatic deployment workflow is currently configured.

Before committing, inspect `git status` and `git diff`. Keep credentials, backups, tool binaries and generated test reports out of commits. Deployment is a separate explicit action described below.

## Run locally

Requires Node 22.12+ and npm. Versions are locked in `package-lock.json`.

```sh
npm ci
npx wrangler d1 migrations apply DB --local
# Create .dev.vars with random PASSWORD_PEPPER and SETUP_TOKEN (see docs/OPERATIONS.md).
npm run dev
```

Local Workers emulation keeps data in `.wrangler/`; it does not upload to production. R2 is emulated locally. Open `/admin/setup`, enter the local setup token and choose your own username/password. No default credentials exist.

### Preview the live catalogue

To review UI changes against the production listings and photos, stop the regular dev server, sign in to Cloudflare, and start the opt-in preview. In PowerShell:

```powershell
npx.cmd wrangler login
$env:VARAAHI_LIVE_CATALOGUE = '1'
npm.cmd run dev -- --port 4323
```

Open `http://127.0.0.1:4323`. The app uses the live D1 and R2 bindings, accepts only public browsing requests, and blocks admin pages and submissions. The app enforces read-only access because Cloudflare remote bindings themselves can write. Stop the server and run `Remove-Item Env:VARAAHI_LIVE_CATALOGUE` before starting a regular local development session in the same shell.

## Validate

```sh
npm run check
npm run lint
npm test
python tests/database.py
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite starts a local server with its own database, owner and property fixture. Set TEST_URL to use an existing server without creating fixtures.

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

No actual property inventory, prices, approvals or photographs have been supplied. The empty collection and labelled illustration are intentional. Search-engine indexing remains disabled (`LAUNCH_READY=false`) until genuine content and owner review are complete.

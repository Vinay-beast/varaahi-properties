# Backup and recovery

Backups contain customer data and session hashes. Keep them private and encrypted. `backups/` is excluded from Git. Store an encrypted copy outside this computer; GitHub is a source backup, not a database/media backup.

## Database

Before schema changes and regularly during use:

```sh
npx wrangler d1 export DB --remote --output backups/database.sql
```

D1 Free includes seven days of Time Travel, subject to the current plan. Use `wrangler d1 time-travel info DB` and the dashboard to inspect available recovery points; do not assume a point exists. A manual SQL export is portable and independent of that window.

Restore into a **new empty test database first**, never overwrite production as the first recovery step:

```sh
npx wrangler d1 create varaahi-recovery-test
npx wrangler d1 execute varaahi-recovery-test --remote --file backups/database.sql
```

Verify table counts, foreign keys, settings and representative listings. Revoke sessions after a restore. Point a test Worker at the restored database and restored media bucket, exercise private login and public listings, then plan a controlled binding switch. DNS records do not need to change for a Worker binding switch.

## R2 files

R2 is durable storage, not protection against accidental deletion. Keep original photographs and brochures locally. The backup helper `scripts/backup.mjs` exports D1, reads the media manifest through D1, downloads each referenced ready R2 object through authenticated Wrangler and writes SHA-256 checksums. It also validates a SQLite restore locally. It requires Python and authenticated Wrangler. Run it while uploads/edits are paused for a consistent manifest.

```sh
node scripts/backup.mjs
```

Use a new empty R2 Standard bucket for recovery. Upload files with the exact keys recorded in the manifest using `wrangler r2 object put BUCKET/KEY --file PATH --content-type MIME`. Compare checksums before switching the `MEDIA` binding. Never publish the backup bucket or commit R2 API credentials.

## Source and configuration

Source and lockfile are stored in GitHub. Clone it, `npm ci`, restore D1/R2, configure the three secrets from the password manager, set resource bindings, build and deploy. `.dev.vars`, local bootstrap token, test/browser tools and backups are deliberately excluded.

## Verification limits

The backup helper writes `verification.json` inside each new dated backup directory, alongside the database/media manifest. Historical delivery reports are not current recovery verification. Repeat the backup and restore rehearsal after adding genuine listings and periodically thereafter. No automatic scheduled backup is implied by this manual procedure.

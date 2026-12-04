/// <reference types="astro/client" />
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    MEDIA?: R2Bucket;
    LIVE_CATALOGUE_DB?: D1Database;
    LIVE_CATALOGUE_MEDIA?: Pick<R2Bucket, 'get'>;
    SITE_URL: string;
    LAUNCH_READY: string;
    TURNSTILE_SITE_KEY: string;
    TURNSTILE_SECRET?: string;
    SETUP_TOKEN?: string;
    PASSWORD_PEPPER?: string;
  }
}
declare namespace App {
  interface Locals { admin?: { id: string; username: string; tokenHash: string }; csrfToken?: string; }
}

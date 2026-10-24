import type { APIRoute } from 'astro';import { env } from 'cloudflare:workers';
export const GET:APIRoute=()=>new Response(env.LAUNCH_READY==='true'?`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nSitemap: ${env.SITE_URL}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}});

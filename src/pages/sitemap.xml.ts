import type { APIRoute } from 'astro';import { env } from 'cloudflare:workers';import { listings } from '../lib/data';
export const GET:APIRoute=async()=>{
 const paths=['/','/properties','/about','/contact','/privacy',...(await listings()).map(p=>`/properties/${p.slug}`)];
 const escape=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path=>`<url><loc>${escape(new URL(path,env.SITE_URL).href)}</loc></url>`).join('')}</urlset>`,{headers:{'Content-Type':'application/xml'}});
};

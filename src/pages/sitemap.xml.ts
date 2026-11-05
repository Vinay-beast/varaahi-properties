import type { APIRoute } from 'astro';import { env } from 'cloudflare:workers';import { db } from '../backend/db/data';
export const GET:APIRoute=async()=>{
 const blogs=(await db().prepare('SELECT slug FROM blog_posts WHERE published=1').all<{slug:string}>()).results,programmes=(await db().prepare('SELECT slug FROM programmes WHERE enabled=1').all<{slug:string}>()).results;
 const paths=['/','/properties','/about','/contact','/privacy','/blog','/site-visit',...blogs.map(p=>`/blog/${p.slug}`),...programmes.map(p=>`/programmes/${p.slug}`),...(await db().prepare('SELECT slug FROM properties WHERE published=1 AND archived=0').all<{slug:string}>()).results.map(p=>`/properties/${p.slug}`)];
 const escape=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path=>`<url><loc>${escape(new URL(path,env.SITE_URL).href)}</loc></url>`).join('')}</urlset>`,{headers:{'Content-Type':'application/xml'}});
};

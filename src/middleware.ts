import { defineMiddleware } from 'astro:middleware';
import { env } from 'cloudflare:workers';
import { session, sameOrigin, randomToken } from './lib/auth';
import { db } from './lib/data';
declare const __SITE_BUILD_ID__:string;
export const onRequest=defineMiddleware(async(context,next)=>{
 const path=context.url.pathname;
 context.locals.nonce=randomToken();
 const configured=new URL(env.SITE_URL||context.url.origin);
 if(context.url.hostname===`www.${configured.hostname}`)return context.redirect(configured.origin+path+context.url.search,308);
 if(!['GET','HEAD','OPTIONS'].includes(context.request.method)&&!sameOrigin(context.request))return new Response('Request origin rejected',{status:403});
 const privatePath=path.startsWith('/admin')||path.startsWith('/api/admin');
 if(privatePath||path.startsWith('/media/'))context.locals.admin=await session(context);
 if(privatePath&&!['/admin/login','/admin/setup','/api/admin/login','/api/admin/setup'].includes(path)&&!context.locals.admin){
  return path.startsWith('/api/')?Response.json({error:'Please sign in'},{status:401}):context.redirect('/admin/login');
 }
 // A database revision makes stale HTML unreachable immediately after every mutation.
 const cacheable=context.request.method==='GET'&&!privatePath&&!path.startsWith('/api/')&&!path.startsWith('/media/')&&!context.url.search;
 let cache:Cache|undefined,key:Request|undefined;
 if(cacheable){
  const revision=await db().prepare("SELECT value FROM site_settings WHERE key='revision'").first<{value:string}>();
  cache=await caches.open(`public-pages-${__SITE_BUILD_ID__}`);const url=new URL(context.url);url.searchParams.set('__revision',revision?.value||'0');key=new Request(url);
  const hit=await cache.match(key);if(hit)return hit;
 }
 let response:Response;
 try { response=await next(); } catch { response=new Response('Something went wrong. Please try again or call +91 94900 68400.',{status:503}); }
 if(response.headers.get('Content-Type')?.startsWith('text/html'))response.headers.set('Content-Type','text/html; charset=utf-8');
 response.headers.set('X-Content-Type-Options','nosniff');
 response.headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 response.headers.set('X-Frame-Options','DENY');
 response.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 response.headers.set('Strict-Transport-Security','max-age=31536000');
 if(!response.headers.has('Content-Security-Policy'))response.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
 if(privatePath||path.startsWith('/api/')) { response.headers.set('Cache-Control','no-store, no-transform');response.headers.set('X-Robots-Tag','noindex, nofollow'); }
 if(env.LAUNCH_READY!=='true')response.headers.set('X-Robots-Tag','noindex, nofollow');
 if(cache&&key&&response.status===200){response.headers.set('Cache-Control','public, max-age=0, s-maxage=300, no-transform');await cache.put(key,response.clone());}
 return response;
});

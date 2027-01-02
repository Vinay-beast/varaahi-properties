import { defineMiddleware } from 'astro:middleware';
import { env } from 'cloudflare:workers';
import { session, sameOrigin, csrfToken, equal } from './backend/auth';
import { db } from './backend/db/data';
import { secureResponse, httpsRedirect } from './backend/security';
declare const __SITE_BUILD_ID__:string;
export const onRequest=defineMiddleware(async(context,next)=>{
 const path=context.url.pathname;
 const privatePath=[path,context.routePattern].some(route=>route?.startsWith('/admin')||route?.startsWith('/api/admin'));
 const liveCatalogue=!!env.LIVE_CATALOGUE_DB;
 const finish=(response:Response)=>{
  const secured=secureResponse(response,privatePath||path.startsWith('/api/'));
  if(liveCatalogue||env.LAUNCH_READY!=='true'||context.url.origin!==env.SITE_URL)secured.headers.set('X-Robots-Tag','noindex, nofollow');
  return secured;
 };
 try {
 const https=httpsRedirect(context.url);if(https)return finish(context.redirect(https,308));
 if(liveCatalogue){
  if(!['GET','HEAD'].includes(context.request.method))return finish(new Response('Live catalogue preview is read-only.',{status:405,headers:{Allow:'GET, HEAD'}}));
  if(privatePath)return finish(new Response('Owner pages are unavailable in the live catalogue preview.',{status:403}));
 }
 const configured=new URL(env.SITE_URL||context.url.origin);
 if(context.url.hostname===`www.${configured.hostname}`)return finish(context.redirect(configured.origin+path+context.url.search,308));
 const mutation=!['GET','HEAD','OPTIONS'].includes(context.request.method);
 if(mutation&&(!sameOrigin(context.request)||context.request.headers.get('sec-fetch-site')==='cross-site'))return finish(Response.json({error:'Request origin rejected'},{status:403}));
 if(!liveCatalogue&&(privatePath||path.startsWith('/media/')))context.locals.admin=await session(context);
 if(privatePath&&!['/admin/login','/admin/setup','/api/admin/login','/api/admin/setup'].includes(path)&&!context.locals.admin){
  return finish(path.startsWith('/api/')?Response.json({error:'Please sign in'},{status:401}):context.redirect('/admin/login'));
 }
 if(privatePath&&context.locals.admin){
  context.locals.csrfToken=await csrfToken(context.locals.admin.tokenHash);
  if(mutation&&!['/api/admin/login','/api/admin/setup'].includes(path)&&!equal(context.request.headers.get('x-csrf-token')||'',context.locals.csrfToken))return finish(Response.json({error:'Session verification failed. Reload the page and try again.'},{status:403}));
 }
 // A database revision makes stale HTML unreachable immediately after every mutation.
 const cacheable=!liveCatalogue&&!import.meta.env?.DEV&&context.request.method==='GET'&&!privatePath&&!path.startsWith('/api/')&&!path.startsWith('/media/')&&!context.url.search;
 let cache:Cache|undefined,key:Request|undefined;
 if(cacheable)try{
  const revision=await db().prepare("SELECT value FROM site_settings WHERE key='revision'").first<{value:string}>();
  cache=await caches.open(`public-pages-${__SITE_BUILD_ID__}`);const url=new URL(context.url);url.searchParams.set('__revision',revision?.value||'0');key=new Request(url);
  const hit=await cache.match(key);if(hit)return finish(hit);
 }catch{console.warn('Public page cache lookup failed');cache=undefined;}
 let response:Response;
 try { response=await next(); } catch { response=new Response('Something went wrong. Please try again or call +91 94900 68400.',{status:503}); }
 if(response.headers.get('Content-Type')?.startsWith('text/html'))response.headers.set('Content-Type','text/html; charset=utf-8');
 response=finish(response);
 // Public HTML can be compressed by Cloudflare; private responses retain no-transform.
 if(cache&&key&&response.status===200){
  response.headers.set('Cache-Control','public, max-age=0, s-maxage=300');
  try{await cache.put(key,response.clone());}
  catch{console.warn('Public page cache write failed');}
 }
 return response;
 } catch { return finish(new Response('Service temporarily unavailable. Please try again.',{status:503})); }
});

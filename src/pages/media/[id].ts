import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { db } from '../../backend/db/data';
export const GET:APIRoute=async({params,url,locals,request})=>{
 const storage=env.LIVE_CATALOGUE_DB?env.LIVE_CATALOGUE_MEDIA:env.MEDIA;
 if(!storage)return new Response('Media unavailable',{status:404});
 let row=await db().prepare('SELECT m.file_key,m.thumb_key,m.mime_type,(p.published=1 AND p.archived=0) published FROM property_media m JOIN properties p ON p.id=m.property_id WHERE m.id=? AND m.ready=1').bind(params.id).first<{file_key:string;thumb_key:string|null;mime_type:string;published:number}>();
 if(!row)row=await db().prepare(`SELECT m.file_key,m.thumb_key,m.mime_type,CASE WHEN m.owner_type='blog' THEN COALESCE(b.published,0) ELSE COALESCE(t.published*t.consent_confirmed,0) END published FROM content_media m LEFT JOIN blog_posts b ON m.owner_type='blog' AND b.id=m.owner_id LEFT JOIN testimonials t ON m.owner_type='testimonial' AND t.id=m.owner_id WHERE m.id=? AND m.ready=1`).bind(params.id).first<{file_key:string;thumb_key:string|null;mime_type:string;published:number}>();
 if(!row||(!row.published&&!locals.admin))return new Response('Not found',{status:404});
 const key=url.searchParams.get('size')==='640'&&row.thumb_key?row.thumb_key:row.file_key;
 const cacheKey=new Request(new URL('/_cached_media/'+key,url.origin));
 let cache:Cache|undefined;
 let cached:Response|undefined;
 try{cache=await caches.open('media-objects');cached=await cache.match(cacheKey);}
 catch{console.warn('Media cache lookup failed');}
 if(!cached){
  const object=await storage.get(key);if(!object)return new Response('Not found',{status:404});
  cached=new Response(object.body,{headers:{'Content-Type':row.mime_type,'ETag':object.httpEtag,'Cache-Control':'public, max-age=86400'}});
  if(cache)try{await cache.put(cacheKey,cached.clone());}
  catch{console.warn('Media cache write failed');}
 }
 const headers=new Headers(cached.headers);headers.set('Cache-Control',row.published?'public, no-cache':'private, no-store');headers.set('X-Content-Type-Options','nosniff');
 // Authorization is rechecked on every request so unpublishing revokes media access.
 if(row.mime_type==='application/pdf'){headers.set('Content-Disposition',`${url.searchParams.has('download')?'attachment':'inline'}; filename="property-brochure.pdf"`);headers.set('Content-Security-Policy',"sandbox; default-src 'none'");}
 if(request.headers.get('if-none-match')===headers.get('ETag'))return new Response(null,{status:304,headers});
 return new Response(cached.body,{headers});
};

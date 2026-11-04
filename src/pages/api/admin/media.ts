import type { APIRoute } from 'astro';
import {boundedBody,RequestError} from '../../../lib/security';
import { env } from 'cloudflare:workers';
import { db, revisionSQL } from '../../../lib/data';
import { fileKind } from '../../../lib/validation';
const fail=(error:string,status=400)=>Response.json({error},{status});
export const POST:APIRoute=async({request,locals})=>{
 if(!locals.admin)return fail('Please sign in',401);
 if(!env.MEDIA)return fail('Photo and brochure storage is not connected yet',503);
 try {
  const contentType=request.headers.get('content-type')||'';
  if(!contentType.toLowerCase().startsWith('multipart/form-data;'))return fail('Use multipart/form-data',415);
  const bytesBody=await boundedBody(request,12582912);
  const form=await new Response(bytesBody as Uint8Array<ArrayBuffer>,{headers:{'Content-Type':contentType}}).formData(),action=String(form.get('action')||'upload');
  if(!['upload','update','delete'].includes(action))return fail('Invalid media action');
  for(const key of ['id','owner_id','property_id']){const value=form.get(key);if(value!==null&&(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(value)))return fail('Invalid record identifier');}
  const ownerType=String(form.get('owner_type')||'property');
  if(!['property','blog','testimonial'].includes(ownerType))return fail('Invalid media destination');
  const content=ownerType!=='property',table=content?'content_media':'property_media',ownerColumn=content?'owner_id':'property_id';
  if(action==='delete'){
   const m=await db().prepare(`SELECT file_key,thumb_key FROM ${table} WHERE id=?`).bind(String(form.get('id'))).first<{file_key:string;thumb_key:string|null}>();
   if(!m)return fail('File not found',404);
   await db().batch([db().prepare(`UPDATE ${table} SET ready=0 WHERE id=?`).bind(String(form.get('id'))),db().prepare(revisionSQL)]);
   await env.MEDIA.delete([m.file_key,...(m.thumb_key?[m.thumb_key]:[])]);
   await db().prepare(`DELETE FROM ${table} WHERE id=?`).bind(String(form.get('id'))).run();return Response.json({reload:true});
  }
  if(action==='update'){
   const id=String(form.get('id')),alt=String(form.get('alt_text')||'').trim(),order=Number(form.get('display_order')||0),cover=form.get('is_cover')==='on';
   if(alt.length>300||!Number.isInteger(order)||order<0||order>1000)return fail('Check caption and order');
   const m=await db().prepare(`SELECT ${ownerColumn} property_id,${content?"'image'":'file_type'} file_type FROM ${table} WHERE id=?`).bind(id).first<{property_id:string;file_type:string}>();if(!m)return fail('Not found',404);
   const batch=[];if(cover&&m.file_type==='image')batch.push(db().prepare(`UPDATE ${table} SET is_cover=0 WHERE ${ownerColumn}=?`).bind(m.property_id));
   batch.push(db().prepare(`UPDATE ${table} SET alt_text=?,display_order=?,is_cover=? WHERE id=?`).bind(alt,order,cover&&m.file_type==='image'?1:0,id),db().prepare(revisionSQL));await db().batch(batch);return Response.json({reload:true});
  }
  const propertyId=String(form.get(content?'owner_id':'property_id')),file=form.get('file'),thumb=form.get('thumbnail');
  if(!(file instanceof File)||!file.size||file.size>10485760)return fail('Choose a file up to 10 MB');
  if(!await db().prepare(`SELECT id FROM ${ownerType==='blog'?'blog_posts':ownerType==='testimonial'?'testimonials':'properties'} WHERE id=?`).bind(propertyId).first())return fail('Save the listing before uploading',404);
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=fileKind(bytes);if(!mime||mime!==file.type)return fail('Upload an optimized WebP photo or valid PDF');
  if(content&&mime!=='image/webp')return fail('Blog and testimonial uploads must be photos');
  if(mime==='image/webp'&&file.size>2500000)return fail('Optimized photos must be below 2.5 MB');
  let thumbnail:Uint8Array|undefined;
  if(mime==='image/webp'){
   if(!(thumb instanceof File)||thumb.size>300000)return fail('A thumbnail up to 300 KB is required');
   thumbnail=new Uint8Array(await thumb.arrayBuffer());if(fileKind(thumbnail)!=='image/webp')return fail('Invalid thumbnail');
  }
  const alt=String(form.get('alt_text')||'').trim();if(!alt||alt.length>300)return fail('Add a description of this file');
  const total=await db().prepare('SELECT (SELECT COALESCE(SUM(bytes),0) FROM property_media)+(SELECT COALESCE(SUM(bytes),0) FROM content_media) bytes').first<{bytes:number}>();
  if((total?.bytes||0)+file.size+(thumbnail?.length||0)>3000000000)return fail('The 3 GB site storage budget has been reached');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(await db().prepare(`SELECT id FROM ${table} WHERE ${ownerColumn}=? AND digest=?`).bind(propertyId,digest).first())return fail('This file already exists on the listing');
  const id=crypto.randomUUID(),key=`${content?'content/':''}${propertyId}/${id}.${mime==='application/pdf'?'pdf':'webp'}`,thumbKey=thumbnail?`${content?'content/':''}${propertyId}/${id}-640.webp`:null;
  const type=mime==='application/pdf'?'pdf':form.get('file_type')==='layout'?'layout':'image';
  if(content)await db().prepare('INSERT INTO content_media(id,owner_type,owner_id,file_key,thumb_key,mime_type,alt_text,bytes,digest) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,ownerType,propertyId,key,thumbKey,mime,alt,file.size+(thumbnail?.length||0),digest).run();
  else await db().prepare('INSERT INTO property_media(id,property_id,file_key,thumb_key,file_type,mime_type,alt_text,bytes,digest) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,propertyId,key,thumbKey,type,mime,alt,file.size+(thumbnail?.length||0),digest).run();
  // Pending row records every key before upload. Interrupted uploads are recoverable.
  await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:mime},storageClass:'Standard'});
  if(thumbnail&&thumbKey)await env.MEDIA.put(thumbKey,thumbnail,{httpMetadata:{contentType:'image/webp'},storageClass:'Standard'});
  await db().batch([db().prepare(`UPDATE ${table} SET ready=1 WHERE id=?`).bind(id),db().prepare(revisionSQL)]);
  return Response.json({reload:true});
 }catch(error){if(error instanceof RequestError)return fail(error.message,error.status);return fail('Upload could not be completed. Retry, or use maintenance cleanup for interrupted uploads.',503);}
};

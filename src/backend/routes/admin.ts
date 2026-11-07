import type { APIRoute } from 'astro';
import { jsonBody, RequestError } from '../security';
import { env } from 'cloudflare:workers';
import { manageContent } from './admin-content';
import { propertyCategories } from '../services/categories';
import { db, revisionSQL } from '../db/data';
import { COOKIE, equal, hash, passwordHash, randomToken, rateLimit, sessionCookieOptions } from '../auth';
import { propertySchema, plotSchema, safeUrl, mapsUrl, ownerIdentifierSchema } from '../validation';
const fail=(error:string,status=400)=>Response.json({error},{status});
export const POST:APIRoute=async(ctx)=>{
 try {
  const body=await jsonBody(ctx.request,100000);const action=ctx.params.action;
  const idPattern=/^[a-zA-Z0-9_-]{1,80}$/;
  for(const key of ['id','property_id'])if(body[key]!==undefined&&body[key]!==''&&(typeof body[key]!=='string'||!idPattern.test(body[key] as string)))return fail('Invalid record identifier');
  const requiresId=['delete-property','save-details','archive-property','delete-blog','delete-testimonial','enquiry','delete-enquiry','delete-plot','lead','visit'];
  if(requiresId.includes(action||'')&&!body.id)return fail('A record identifier is required');
  if(action==='save-plot'&&!body.property_id)return fail('A parent property is required');
  if(action==='archive-property'&&![0,1].includes(body.archived as number))return fail('Invalid archive state');
  if(action==='save-details'&&![0,1].includes(body.investor_featured as number))return fail('Invalid featured state');
  const ip=ctx.request.headers.get('cf-connecting-ip')||'local';
  if(action==='login'||action==='setup'){
   if(!await rateLimit(`auth:${ip}`,8,900))return fail('Too many attempts. Try again in 15 minutes.',429);
   if(typeof body.username!=='string'||typeof body.password!=='string')return fail('Enter an email or username and password');
   const username=body.username.trim().toLowerCase(), password=body.password;
   if(!ownerIdentifierSchema.safeParse(username).success||password.length<14||password.length>128)return fail('Use a valid email or username and a password of 14–128 characters');
   if(action==='setup'){
    if(!env.SETUP_TOKEN||!equal(String(body.token||''),env.SETUP_TOKEN))return fail('Setup is not available',403);
    const exists=await db().prepare('SELECT id FROM admin_users LIMIT 1').first();if(exists)return fail('Owner already configured',409);
    await db().prepare('INSERT INTO admin_users(id,username,password_hash) VALUES (?,?,?)').bind('owner',username,await passwordHash(password)).run();
   } else {
    const user=await db().prepare('SELECT password_hash FROM admin_users WHERE username=?').bind(username).first<{password_hash:string}>();
    const computed=await passwordHash(password,user?.password_hash.split('$')[2]||'invalid-user-salt');
    if(!user||!equal(computed,user.password_hash))return fail('Incorrect username or password',401);
   }
   const token=randomToken();await db().prepare('INSERT INTO admin_sessions(token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await hash(token),'owner',Math.floor(Date.now()/1000)+28800).run();
   ctx.cookies.set(COOKIE,token,sessionCookieOptions);
   return Response.json({redirect:'/admin'});
  }
  if(!ctx.locals.admin)return fail('Please sign in',401);
  const managed=await manageContent(action||'',body);if(managed)return managed;
  if(action==='appearance'){
   if(!['classic','signature'].includes(body.design as string))return fail('Choose Classic or Signature');
   await db().batch([db().prepare('INSERT INTO site_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('website_design',body.design),db().prepare(revisionSQL)]);
   return Response.json({message:body.design==='classic'?'Classic appearance restored. Your properties and uploads are unchanged.':'Signature appearance enabled. Your properties and uploads are unchanged.'});
  }
  if(action==='logout'||action==='revoke'){
   await db().prepare(action==='revoke'?'DELETE FROM admin_sessions WHERE user_id=?':'DELETE FROM admin_sessions WHERE token_hash=?').bind(action==='revoke'?ctx.locals.admin.id:ctx.locals.admin.tokenHash).run();
   ctx.cookies.delete(COOKIE,{path:'/',secure:true,httpOnly:true,sameSite:'strict'});return Response.json({redirect:'/admin/login'});
  }
  if(action==='save-property'){
   const parsed=propertySchema.safeParse(body.property);if(!parsed.success)return fail(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
   const p=parsed.data,id=body.id?String(body.id):crypto.randomUUID();
   const columns=Object.keys(p);const values=Object.values(p);
   await db().batch([db().prepare(`INSERT INTO properties(id,${columns.join(',')}) VALUES (?,${columns.map(()=>'?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${columns.map(c=>`${c}=excluded.${c}`).join(',')},updated_at=CURRENT_TIMESTAMP`).bind(id,...values),db().prepare(revisionSQL)]);
   return Response.json({redirect:`/admin/properties/${id}${body.id?'':'#media'}`,id});
  }
  if(action==='delete-property'){
   const files=(await db().prepare('SELECT file_key,thumb_key FROM property_media WHERE property_id=?').bind(body.id).all<{file_key:string;thumb_key:string|null}>()).results;
   // Hide first. Keep DB references until storage deletion succeeds, so retry is safe.
   await db().batch([db().prepare('UPDATE properties SET published=0 WHERE id=?').bind(body.id),db().prepare(revisionSQL)]);
   if(files.length&&!env.MEDIA)return fail('Media storage must be connected before deleting this listing',503);
   for(const f of files)await env.MEDIA!.delete([f.file_key,...(f.thumb_key?[f.thumb_key]:[])]);
   await db().prepare('DELETE FROM properties WHERE id=?').bind(body.id).run();return Response.json({redirect:'/admin'});
  }
  if(action==='settings'){
   const allowed=['business_name','phone','whatsapp','email','address','hours','heading','about','categories','social_url','office_maps_url','hero_media_id'];
   if(allowed.some(k=>body[k]!==undefined&&typeof body[k]!=='string'))return fail('Business details must be text');
   const values=Object.fromEntries(allowed.map(k=>[k,String(body[k]||'').trim()]));
   values.categories=propertyCategories(values.categories).join('\n');
   if(!values.categories)return fail('Add at least one property category');
   if(Object.values(values).some(v=>v.length>4000)||!values.business_name)return fail('Check the business details');
   if(!/^\+?[\d ()-]{8,20}$/.test(values.phone)||!/^\d{10,15}$/.test(values.whatsapp)||!/^\S+@\S+\.\S+$/.test(values.email))return fail('Check phone, WhatsApp and email');
   if(!safeUrl.safeParse(values.social_url).success||!mapsUrl.safeParse(values.office_maps_url).success)return fail('Use valid HTTPS links');
   if(values.hero_media_id&&!await db().prepare("SELECT m.id FROM property_media m JOIN properties p ON p.id=m.property_id WHERE m.id=? AND m.ready=1 AND m.file_type='image' AND p.published=1").bind(values.hero_media_id).first())return fail('Hero must be a published listing photo');
   await db().batch([...allowed.map(k=>db().prepare('INSERT INTO site_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k,values[k])),db().prepare(revisionSQL)]);
   return Response.json({message:'Business details saved'});
  }
  if(action==='enquiry'){
   if(!['new','contacted','closed'].includes(body.status as string))return fail('Invalid status');
   await db().prepare('UPDATE enquiries SET status=?,lead_status=? WHERE id=?').bind(body.status,body.status,body.id).run();return Response.json({message:'Enquiry updated'});
  }
  if(action==='delete-enquiry'){await db().prepare('DELETE FROM enquiries WHERE id=?').bind(body.id).run();return Response.json({reload:true});}
  if(action==='save-plot'){
   const parsed=plotSchema.safeParse(body.plot);if(!parsed.success)return fail('Check plot details');const p=parsed.data;
   await db().batch([db().prepare('INSERT INTO layout_plots(id,parent_property_id,plot_number,dimensions,area_value,area_unit,price,facing,status) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET plot_number=excluded.plot_number,dimensions=excluded.dimensions,area_value=excluded.area_value,area_unit=excluded.area_unit,price=excluded.price,facing=excluded.facing,status=excluded.status').bind(body.id||crypto.randomUUID(),body.property_id,p.plot_number,p.dimensions,p.area_value,p.area_unit,p.price,p.facing,p.status),db().prepare(revisionSQL)]);return Response.json({reload:true});
  }
  if(action==='delete-plot'){await db().batch([db().prepare('DELETE FROM layout_plots WHERE id=?').bind(body.id),db().prepare(revisionSQL)]);return Response.json({reload:true});}
  if(action==='cleanup'){
   for(const table of ['property_media','content_media']){
    const stale=(await db().prepare(`SELECT id,file_key,thumb_key FROM ${table} WHERE ready=0 AND created_at<datetime('now','-1 day')`).all<{id:string;file_key:string;thumb_key:string|null}>()).results;
    if(stale.length&&!env.MEDIA)return fail('Connect media storage first',503);
    for(const m of stale){await env.MEDIA!.delete([m.file_key,...(m.thumb_key?[m.thumb_key]:[])]);await db().prepare(`DELETE FROM ${table} WHERE id=?`).bind(m.id).run();}
   }
   const now=Math.floor(Date.now()/1000);await db().batch([db().prepare('DELETE FROM admin_sessions WHERE expires_at<?').bind(now),db().prepare('DELETE FROM rate_limits WHERE expires_at<?').bind(now)]);
   return Response.json({message:'Interrupted uploads and expired sessions cleaned up'});
  }
  return fail('Unknown action',404);
 } catch (error) {if(error instanceof RequestError)return fail(error.message,error.status);return fail('Unable to save. Check for duplicate names or slugs and try again.',400);}
};

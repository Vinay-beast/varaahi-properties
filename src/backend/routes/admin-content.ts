import {env} from 'cloudflare:workers';
import {db,revisionSQL} from '../db/data';
import {blogSchema,testimonialSchema,programmeSchema,detailsSchema,faqsSchema,leadStatuses,visitStatuses,validVisitDate} from '../upgrade';
const fail=(error:string,status=400)=>Response.json({error},{status});
export async function manageContent(action:string,body:Record<string,unknown>):Promise<Response|undefined>{
 if(action==='save-details'){
  const parsed=detailsSchema.safeParse(body.details);if(!parsed.success)return fail(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
  const approval=String(body.approval_type||'').trim();if(approval.length>120)return fail('Approval category is too long');
  await db().batch([db().prepare('UPDATE properties SET details_json=?,approval_type=?,investor_featured=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(JSON.stringify(parsed.data),approval,body.investor_featured===1?1:0,String(body.id)),db().prepare(revisionSQL)]);
  return Response.json({message:'Specifications, landmarks and FAQs saved'});
 }
 if(action==='archive-property'){
  await db().batch([db().prepare('UPDATE properties SET archived=?,published=0,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(body.archived===0?0:1,String(body.id)),db().prepare(revisionSQL)]);return Response.json({reload:true});
 }
 if(action==='save-blog'){
  const parsed=blogSchema.safeParse(body);if(!parsed.success)return fail(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
  const id=String(body.id||crypto.randomUUID()),p=parsed.data,columns=Object.keys(p),values=Object.values(p);
  await db().batch([db().prepare(`INSERT INTO blog_posts(id,${columns.join(',')},published_at) VALUES (?,${columns.map(()=>'?').join(',')},CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE NULL END) ON CONFLICT(id) DO UPDATE SET ${columns.map(c=>`${c}=excluded.${c}`).join(',')},published_at=CASE WHEN excluded.published=1 THEN COALESCE(blog_posts.published_at,CURRENT_TIMESTAMP) ELSE blog_posts.published_at END,updated_at=CURRENT_TIMESTAMP`).bind(id,...values,p.published),db().prepare(revisionSQL)]);
  return Response.json({redirect:`/admin/blog/${id}`});
 }
 if(action==='save-testimonial'){
  const parsed=testimonialSchema.safeParse(body);if(!parsed.success)return fail(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
  const id=String(body.id||crypto.randomUUID()),p=parsed.data,columns=Object.keys(p);
  await db().batch([db().prepare(`INSERT INTO testimonials(id,${columns.join(',')}) VALUES (?,${columns.map(()=>'?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${columns.map(c=>`${c}=excluded.${c}`).join(',')}`).bind(id,...Object.values(p)),db().prepare(revisionSQL)]);return Response.json({redirect:`/admin/testimonials?id=${id}`});
 }
 if(action==='delete-blog'||action==='delete-testimonial'){
  const type=action==='delete-blog'?'blog':'testimonial',table=type==='blog'?'blog_posts':'testimonials',id=String(body.id);
  await db().batch([db().prepare(`UPDATE ${table} SET published=0 WHERE id=?`).bind(id),db().prepare(revisionSQL)]);
  const files=(await db().prepare('SELECT file_key,thumb_key FROM content_media WHERE owner_type=? AND owner_id=?').bind(type,id).all<{file_key:string;thumb_key:string|null}>()).results;
  if(files.length&&!env.MEDIA)return fail('Connect storage before deleting this content',503);
  for(const m of files)await env.MEDIA!.delete([m.file_key,...(m.thumb_key?[m.thumb_key]:[])]);
  await db().batch([db().prepare('DELETE FROM content_media WHERE owner_type=? AND owner_id=?').bind(type,id),db().prepare(`DELETE FROM ${table} WHERE id=?`).bind(id)]);
  return Response.json({redirect:type==='blog'?'/admin/blog':'/admin/testimonials'});
 }
 if(action==='save-programme'){
  const parsed=programmeSchema.safeParse(body);if(!parsed.success)return fail(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));const p=parsed.data;
  await db().batch([db().prepare('UPDATE programmes SET title=?,eyebrow=?,introduction=?,body=?,faqs_json=?,enabled=?,display_order=?,seo_description=?,updated_at=CURRENT_TIMESTAMP WHERE slug=?').bind(p.title,p.eyebrow,p.introduction,p.body,JSON.stringify(p.faqs),p.enabled,p.display_order,p.seo_description,p.slug),db().prepare(revisionSQL)]);return Response.json({message:'Programme saved. Only enabled programmes are public.'});
 }
 if(action==='site-content'){
  const allowed=['hero_description','home_sections','about_mission','about_vision','about_values','about_team','about_milestones','about_why','about_approach','about_guidance','about_achievements','footer_text','default_seo_description','blog_categories'];
  const faqs=faqsSchema.safeParse(body.faqs);if(!faqs.success)return fail('Each FAQ needs a question and answer');
  if(allowed.some(k=>body[k]!==undefined&&typeof body[k]!=='string'))return fail('Website content must be text');
  const values=Object.fromEntries(allowed.map(k=>[k,String(body[k]||'').trim()]));
  if(Object.values(values).some(v=>v.length>10000))return fail('A section is too long');
  if(!values.blog_categories)return fail('Add at least one blog category');
  await db().batch([...allowed.map(k=>db().prepare('INSERT INTO site_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k,values[k])),db().prepare("UPDATE site_settings SET value=? WHERE key='home_faqs'").bind(JSON.stringify(faqs.data)),db().prepare(revisionSQL)]);return Response.json({message:'Website content saved'});
 }
 if(action==='lead'){
  if(!leadStatuses.includes(body.lead_status as typeof leadStatuses[number]))return fail('Choose a valid lead status');
  const notes=String(body.notes||'');if(notes.length>8000)return fail('Notes are too long');
  const legacy=body.lead_status==='new'?'new':body.lead_status==='closed'?'closed':'contacted';
  await db().prepare('UPDATE enquiries SET lead_status=?,status=?,notes=? WHERE id=?').bind(String(body.lead_status),legacy,notes,String(body.id)).run();return Response.json({message:'Enquiry status and notes saved'});
 }
 if(action==='visit'){
  if(!visitStatuses.includes(body.status as typeof visitStatuses[number]))return fail('Choose a valid visit status');
  const date=String(body.confirmed_date||''),time=String(body.confirmed_time||''),notes=String(body.notes||'');
  if(time.length>80||notes.length>8000)return fail('Time or notes are too long');
  const scheduled=['confirmed','rescheduled'].includes(String(body.status));
  if(scheduled&&(!date||!time.trim()))return fail('Choose a confirmed date and time');
  const preserveSchedule=scheduled&&!validVisitDate(date);
  const unchanged=preserveSchedule?' AND status=? AND confirmed_date=? AND confirmed_time=?':'';
  const result=await db().prepare('UPDATE site_visits SET status=?,confirmed_date=?,confirmed_time=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?'+unchanged)
   .bind(String(body.status),date,time,notes,String(body.id),...(preserveSchedule?[String(body.status),date,time]:[])).run();
  if(!result.meta.changes)return preserveSchedule?fail('Choose a confirmed date within the next six months and a time'):fail('Visit not found',404);
  return Response.json({message:'Visit updated. Contact the customer to communicate the agreed time.'});
 }
 return undefined;
}

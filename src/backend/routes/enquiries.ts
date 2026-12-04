import type {APIRoute} from 'astro';
import {jsonBody,RequestError} from '../security';
import {env} from 'cloudflare:workers';
import {db} from '../db/data';
import {rateLimit} from '../auth';
import {enquirySchema} from '../validation';
import {internationalPhone} from '../phone';
import {leadExtraSchema,programmeSlugs,validVisitDate} from '../upgrade';
export const POST:APIRoute=async({request,url})=>{
 const fail=(error:string,status=400)=>Response.json({error},{status});
 try{
  if(!env.TURNSTILE_SECRET)return fail('Online enquiries are not available yet. Please call or WhatsApp us.',503);
  const ip=request.headers.get('cf-connecting-ip')||'local';
  if(!await rateLimit(`enquiry:${ip}`,5,3600))return fail('Please call us, or try again in an hour.',429);
  const body=await jsonBody(request,16000);if(body.website)return fail('Invalid submission');
  const extra=leadExtraSchema.safeParse({...body,category:body.category||(body.property_id?'property':'general')});
  if(!extra.success)return fail('Please check the additional enquiry details.');
  const category=extra.data.category;
  const parsed=enquirySchema.safeParse({...body,message:body.message||(['site-visit',...programmeSlugs].includes(category)?'Please contact me about this request.':'')});
  if(!parsed.success)return fail('Please check your contact details, message and consent.');
  const p=parsed.data,x=extra.data;
  if((programmeSlugs as readonly string[]).includes(category)&&!await db().prepare('SELECT slug FROM programmes WHERE slug=? AND enabled=1').bind(category).first())return fail('This enquiry programme is not currently available',404);
  if(p.property_id&&!await db().prepare('SELECT id FROM properties WHERE id=? AND published=1 AND archived=0'+(category==='site-visit'?" AND status<>'sold'":'')).bind(p.property_id).first())return fail('This property is no longer available',404);
  if(category==='site-visit'&&(!p.property_id||!validVisitDate(x.preferred_date)||!x.preferred_time))return fail('Choose a property and a preferred visit date within the next six months.');
  if(category==='landowners'&&(!x.land_location||!x.land_area||!x.land_category))return fail('Enter the land location, area and category.');
  if(category==='channel-partners'&&(!p.email||!x.operating_location))return fail('Enter an email and operating location.');
  if(category==='referrals'&&(!x.referrer_name||!internationalPhone(x.referrer_contact)||x.referral_consent!=='yes'))return fail('Add your name and valid contact number, and confirm the referred customer consented.');
  if(x.submission_key&&await db().prepare('SELECT id FROM enquiries WHERE submission_key=?').bind(x.submission_key).first())return Response.json({message:'Your request has already been received. We will contact you shortly.'});
  const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:String(body['cf-turnstile-response']||''),remoteip:ip})});
  const result=await verification.json() as {success:boolean;hostname:string;action:string};
  if(!result.success||result.hostname!==url.hostname||result.action!=='enquiry')return fail('Please complete the security check again.');
  const id=crypto.randomUUID();
  const metadata={land_location:x.land_location,land_area:x.land_area,land_unit:x.land_unit,land_category:x.land_category,company:x.company,operating_location:x.operating_location,experience:x.experience,referrer_name:x.referrer_name,referrer_contact:x.referrer_contact,referral_consent:x.referral_consent,contact_time:x.contact_time};
  const insert=db().prepare('INSERT INTO enquiries(id,property_id,name,phone,email,message,category,metadata_json,submission_key) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,p.property_id||null,p.name,p.phone,p.email,p.message,category,JSON.stringify(metadata),x.submission_key||null);
  if(category==='site-visit')await db().batch([insert,db().prepare('INSERT INTO site_visits(id,enquiry_id,preferred_date,preferred_time,visitors) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),id,x.preferred_date,x.preferred_time,x.visitors)]);
  else await insert.run();
  return Response.json({message:category==='site-visit'?'Your site visit request has been received. This is not a confirmed appointment; we will contact you to agree a time.':'Thank you. Your enquiry has been received. We will contact you using the details you provided.'});
 }catch(error){if(error instanceof RequestError)return fail(error.message,error.status);return fail('We could not send your enquiry. Please try again or call us.',503);}
};

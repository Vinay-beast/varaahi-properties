import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { db } from '../../lib/data';
import { rateLimit } from '../../lib/auth';
import { enquirySchema } from '../../lib/validation';
export const POST:APIRoute=async({request,url})=>{
 const fail=(error:string,status=400)=>Response.json({error},{status});
 try {
  if(!env.TURNSTILE_SECRET)return fail('Online enquiries are not available yet. Please call or WhatsApp us.',503);
  const ip=request.headers.get('cf-connecting-ip')||'local';
  if(!await rateLimit(`enquiry:${ip}`,5,3600))return fail('Please call us, or try again in an hour.',429);
  const raw=await request.text();if(raw.length>8000)return fail('Message is too long',413);
  const body=JSON.parse(raw);const parsed=enquirySchema.safeParse(body);if(!parsed.success)return fail('Please check your contact details, message and consent.');
  if(body.website)return fail('Invalid submission');
  const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:String(body['cf-turnstile-response']||''),remoteip:ip})});
  const result=await verification.json() as {success:boolean;hostname:string;action:string};
  if(!result.success||result.hostname!==url.hostname||result.action!=='enquiry')return fail('Please complete the security check again.');
  const p=parsed.data;
  if(p.property_id&&!await db().prepare('SELECT id FROM properties WHERE id=? AND published=1').bind(p.property_id).first())return fail('This property is no longer available',404);
  await db().prepare('INSERT INTO enquiries(id,property_id,name,phone,email,message) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),p.property_id||null,p.name,p.phone,p.email,p.message).run();
  return Response.json({message:'Thank you. Your enquiry has been received. We will contact you using the details you provided.'});
 } catch{return fail('We could not send your enquiry. Please try again or call us.',503);}
};

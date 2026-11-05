import {z} from 'zod';
import {mapsUrl,safeUrl} from './validation';
const t=(n=300)=>z.string().trim().max(n).default('');
export const faqSchema=z.object({question:z.string().trim().min(3).max(250),answer:z.string().trim().min(3).max(2000)});
export const faqsSchema=z.array(faqSchema).max(30);
export const landmarkSchema=z.object({name:z.string().trim().min(2).max(150),category:t(80),distance:z.number().nonnegative().max(100000).nullable(),unit:z.enum(['km','m']),travel:t(),maps_url:mapsUrl});
export function videoEmbed(value:string):string|null {
 if(!value)return null;
 try{const url=new URL(value);if(url.protocol!=='https:')return null;let id='';
  if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname))id=url.searchParams.get('v')||url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)$/)?.[1]||'';
  if(url.hostname==='youtu.be')id=url.pathname.slice(1);
  if(/^[\w-]{11}$/.test(id))return `https://www.youtube-nocookie.com/embed/${id}`;
  if(['vimeo.com','www.vimeo.com'].includes(url.hostname)&&/^\/\d+$/.test(url.pathname))return `https://player.vimeo.com/video${url.pathname}`;
 }catch{return null;}return null;
}
export const detailsSchema=z.object({
 dimensions:t(),layout_area:z.number().positive().nullable(),layout_unit:z.enum(['sq ft','cents','acres','grounds']),
 development_status:t(),approval_number:t(),boundary:t(1000),water:t(),electricity:t(),connectivity:t(1000),
 video_url:safeUrl.refine(v=>!v||!!videoEmbed(v),'Use a YouTube or Vimeo video link'),
 faqs:faqsSchema,landmarks:z.array(landmarkSchema).max(30)
});
export type PropertyDetails=z.infer<typeof detailsSchema>;
export const emptyDetails:PropertyDetails={dimensions:'',layout_area:null,layout_unit:'sq ft',development_status:'',approval_number:'',boundary:'',water:'',electricity:'',connectivity:'',video_url:'',faqs:[],landmarks:[]};
export function jsonValue<T>(value:string|undefined,fallback:T):T {try{return value?JSON.parse(value) as T:fallback;}catch{return fallback;}}
export const programmeSlugs=['landowners','channel-partners','referrals','investors','nri','senior-living','corporate','advisory'] as const;
export const leadCategories=['general','property','site-visit',...programmeSlugs] as const;
export const leadStatuses=['new','contacted','follow-up','converted','closed'] as const;
export const visitStatuses=['requested','confirmed','rescheduled','completed','cancelled'] as const;
export const blogSchema=z.object({title:z.string().trim().min(3).max(180),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180),category:z.string().trim().min(2).max(80),excerpt:t(500),body:z.string().trim().min(20).max(60000),author:t(120),seo_title:t(180),seo_description:t(300),published:z.number().int().min(0).max(1),featured:z.number().int().min(0).max(1)});
export const testimonialSchema=z.object({name:z.string().trim().min(2).max(120),location:t(150),quote:z.string().trim().min(10).max(3000),rating:z.number().int().min(1).max(5).nullable(),property_id:z.string().max(80).nullable(),consent_confirmed:z.number().int().min(0).max(1),published:z.number().int().min(0).max(1),display_order:z.number().int().min(0).max(1000)}).refine(v=>!v.published||v.consent_confirmed===1,'Confirm the review is genuine and the customer agreed to publication');
export const programmeSchema=z.object({slug:z.enum(programmeSlugs),title:z.string().trim().min(3).max(160),eyebrow:t(120),introduction:t(1500),body:t(15000),faqs:faqsSchema,enabled:z.number().int().min(0).max(1),display_order:z.number().int().min(0).max(1000),seo_description:t(300)});
export const leadExtraSchema=z.object({category:z.enum(leadCategories).default('general'),submission_key:z.string().uuid().optional(),preferred_date:t(10),preferred_time:t(80),visitors:z.number().int().min(1).max(50).nullable().default(null),land_location:t(),land_area:z.number().positive().max(1e9).nullable().default(null),land_unit:z.enum(['sq ft','cents','acres','grounds']).default('sq ft'),land_category:t(100),company:t(200),operating_location:t(200),experience:t(200),referrer_name:t(120),referrer_contact:t(40),referral_consent:z.enum(['','yes']).default(''),contact_time:t(200)});
export function indiaToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function validVisitDate(value:string,today=indiaToday()) {if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value&&value>=today&&d.getTime()<=new Date(today+'T00:00:00Z').getTime()+180*86400000;}
export function csvCell(value:unknown){let v=String(value??'');if(/^[\s]*[=+@-]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}
export function readingTime(body:string){return Math.max(1,Math.ceil(body.trim().split(/\s+/).length/200));}

import { z } from 'zod';
import { internationalPhone } from './phone';
export const ownerIdentifierSchema=z.union([z.string().regex(/^[a-z0-9_.-]{3,60}$/),z.email().max(254)]);
const text=(max=200)=>z.string().trim().max(max).default('');
export const safeUrl=z.string().trim().max(1000).refine(v=>{if(!v)return true;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}},'Use an HTTPS URL');
export const mapsUrl=safeUrl.refine(v=>{if(!v)return true;try{return /^(www\.)?(google\.(com|co\.in|in)|maps\.google\.(com|co\.in|in)|maps\.app\.goo\.gl|goo\.gl)$/.test(new URL(v).hostname);}catch{return false;}},'Use a Google Maps link');
export const propertySchema=z.object({
 title:z.string().trim().min(3).max(160),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180),listing_type:z.string().trim().min(2).max(80),description:text(12000),
 location:z.string().trim().min(2).max(160),district:text(),state:text(),address:text(500),latitude:z.number().min(-90).max(90).nullable(),longitude:z.number().min(-180).max(180).nullable(),maps_url:mapsUrl,
 area_value:z.number().positive().max(1e9),area_unit:z.enum(['sq ft','cents','acres','grounds']),price:z.number().min(0).max(1e12).nullable(),price_unit:z.enum(['total','sq ft','cent','acre','ground']),
 status:z.enum(['available','on hold','sold']),featured:z.number().int().min(0).max(1),published:z.number().int().min(0).max(1),display_order:z.number().int().min(0).max(10000),
 road_width:text(),road_access:text(500),facing:text(),landmarks:text(2000),approval_details:text(2000),amenities:text(2000),highlights:text(2000)
}).refine(p=>(p.latitude===null)===(p.longitude===null),'Supply both latitude and longitude');
export const enquirySchema=z.object({name:z.string().trim().min(2).max(100),phone:z.string().trim().refine(value=>!!internationalPhone(value),'Enter a valid phone number'),email:z.union([z.literal(''),z.email().max(254)]),message:z.string().trim().min(10).max(2000),property_id:z.string().max(60).optional(),consent:z.literal('yes')});
export const plotSchema=z.object({plot_number:z.string().trim().min(1).max(40),dimensions:text(),area_value:z.number().positive().max(1e9),area_unit:z.enum(['sq ft','cents','acres','grounds']),price:z.number().min(0).max(1e12).nullable(),facing:text(),status:z.enum(['available','on hold','sold'])});
export function fileKind(bytes:Uint8Array):'image/webp'|'application/pdf'|null {
 const s=(a:number,b:number)=>String.fromCharCode(...bytes.slice(a,b));
 if(s(0,4)==='RIFF'&&s(8,12)==='WEBP'&&bytes.length>20) return 'image/webp';
 if(s(0,5)==='%PDF-'&&new TextDecoder().decode(bytes.slice(-1024)).includes('%%EOF')) return 'application/pdf';
 return null;
}

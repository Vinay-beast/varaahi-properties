import { env } from 'cloudflare:workers';
import { propertyCategories } from '../services/categories';
export function db(): Pick<D1Database, 'prepare' | 'batch'> {
 const live = env.LIVE_CATALOGUE_DB;
 if (!live) return env.DB;

 // All public catalogue queries are single SELECT statements.
 return {
  prepare(sql) {
   if (!/^\s*SELECT\b/i.test(sql) || sql.includes(';')) throw new Error('Live catalogue preview only supports individual SELECT queries');
   return live.prepare(sql);
  },
  batch() { throw new Error('Live catalogue preview does not support batches'); },
 };
}
export interface Property {
 archived:number; investor_featured:number; approval_type:string; details_json:string; created_at:string; id:string; title:string; slug:string; listing_type:string; description:string; location:string; district:string; state:string; address:string;
 latitude:number|null; longitude:number|null; maps_url:string; area_value:number; area_unit:string; price:number|null; price_unit:string;
 status:string; featured:number; published:number; display_order:number; road_width:string; road_access:string; facing:string;
 landmarks:string; approval_details:string; amenities:string; highlights:string; updated_at:string; cover_id?:string; cover_alt?:string;
}
export interface Media { id:string; property_id:string; file_key:string; thumb_key:string|null; file_type:string; mime_type:string; alt_text:string; display_order:number; is_cover:number; ready:number; bytes:number; }
export interface Plot { id:string; plot_number:string; dimensions:string; area_value:number; area_unit:string; price:number|null; facing:string; status:string; }
export async function settings():Promise<Record<string,string>> {
 const {results} = await db().prepare('SELECT key,value FROM site_settings').all<{key:string;value:string}>();
 return Object.fromEntries(results.map(r=>[r.key,r.key==='categories'?propertyCategories(r.value).join('\n'):r.value]));
}
export const listingSelect = `SELECT p.*, (SELECT id FROM property_media m WHERE m.property_id=p.id AND m.ready=1 AND m.file_type='image' ORDER BY m.is_cover DESC,m.display_order LIMIT 1) cover_id, (SELECT alt_text FROM property_media m WHERE m.property_id=p.id AND m.ready=1 AND m.file_type='image' ORDER BY m.is_cover DESC,m.display_order LIMIT 1) cover_alt FROM properties p`;
export async function listings(all=false,limit=100) { return (await db().prepare(listingSelect+(all?'':' WHERE p.published=1 AND p.archived=0')+' ORDER BY p.display_order,p.created_at DESC LIMIT ?').bind(limit).all<Property>()).results; }
export async function media(id:string) { return (await db().prepare('SELECT * FROM property_media WHERE property_id=? AND ready=1 ORDER BY is_cover DESC,display_order,created_at').bind(id).all<Media>()).results; }
export async function plots(id:string) { return (await db().prepare('SELECT * FROM layout_plots WHERE parent_property_id=? ORDER BY plot_number').bind(id).all<Plot>()).results; }
export const revisionSQL = "UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision'";
export function money(n:number|null,unit='total') { return n===null?'Price on request':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n)+(unit==='total'?'':` / ${unit}`); }
export function whatsapp(phone:string,text:string) { return `https://wa.me/${phone.replace(/\D/g,'')}?text=${encodeURIComponent(text)}`; }
export function maps(p:Pick<Property,'latitude'|'longitude'|'maps_url'>) { return p.latitude!==null&&p.longitude!==null?`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`:p.maps_url; }

import { env } from 'cloudflare:workers';
import { propertyCategories } from '../services/categories';
import { internationalPhone } from '../phone';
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
const publicListings = 'p.published=1 AND p.archived=0';
const listingOrder = ' ORDER BY p.display_order,p.created_at DESC,p.id';
export async function listings({admin=false,limit=30,offset=0,featured=false,related}: {
 admin?:boolean; limit?:number; offset?:number; featured?:boolean; related?:Pick<Property,'id'|'listing_type'|'location'|'district'>;
} = {}) {
 const conditions = admin ? [] : [publicListings];
 if (featured) conditions.push('p.featured=1');
 if (related) conditions.push('p.id<>?', 'p.listing_type=?');
 const where = conditions.length ? ' WHERE '+conditions.join(' AND ') : '';
 const args = related ? [related.id,related.listing_type,related.location,related.district] : [];
 const order = related ? ' ORDER BY (p.location=?) DESC,(p.district=?) DESC,p.display_order,p.created_at DESC,p.id' : listingOrder;
 return (await db().prepare((admin?'SELECT p.* FROM properties p':listingSelect)+where+order+' LIMIT ? OFFSET ?')
  .bind(...args,limit,offset).all<Property>()).results;
}
export async function propertyOptions(scope: 'all'|'public'|'visit') {
 const where = scope==='all' ? '' : ' WHERE '+publicListings+(scope==='visit' ? " AND p.status<>'sold'" : '');
 return (await db().prepare('SELECT p.id,p.title FROM properties p'+where+' ORDER BY p.title,p.id').all<Pick<Property,'id'|'title'>>()).results;
}
export async function propertyLocations() {
 return (await db().prepare('SELECT p.location,p.district,p.slug,p.updated_at FROM properties p WHERE '+publicListings+' ORDER BY p.location')
  .all<Pick<Property,'location'|'district'|'slug'|'updated_at'>>()).results;
}
export async function media(id:string) { return (await db().prepare('SELECT * FROM property_media WHERE property_id=? AND ready=1 ORDER BY is_cover DESC,display_order,created_at').bind(id).all<Media>()).results; }
export async function plots(id:string) { return (await db().prepare('SELECT * FROM layout_plots WHERE parent_property_id=? ORDER BY plot_number').bind(id).all<Plot>()).results; }
export const revisionSQL = "UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision'";
export function money(n:number|null,unit='total') { return n===null?'Price on request':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n)+(unit==='total'?'':` / ${unit}`); }
export function whatsapp(phone:string,text:string) {
 const number = internationalPhone(phone);
 return number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : undefined;
}
export function maps(p:Pick<Property,'latitude'|'longitude'|'maps_url'>) { return p.latitude!==null&&p.longitude!==null?`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`:p.maps_url; }

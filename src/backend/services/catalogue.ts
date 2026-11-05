import {db,listingSelect,type Property} from '../db/data';
import {pageNumber} from './content';
export async function catalogue(params:URLSearchParams){
 const where=['p.published=1','p.archived=0'];const args:(string|number)[]=[];
 const query=(params.get('q')||'').trim().slice(0,160);
 if(query){where.push("(p.title LIKE ? ESCAPE '\\' OR p.location LIKE ? ESCAPE '\\' OR p.district LIKE ? ESCAPE '\\' OR p.state LIKE ? ESCAPE '\\')");const escaped=query.replace(/[\\%_]/g,'\\$&');args.push(...Array(4).fill('%'+escaped+'%'));}
 for(const [key,column]of [['type','listing_type'],['status','status'],['unit','area_unit'],['approval','approval_type'],['price_unit','price_unit']]){const value=params.get(key);if(value){where.push(`p.${column}=?`);args.push(value.slice(0,160));}}
 for(const [key,column,operator]of [['min','price','>='],['max','price','<='],['area','area_value','>='],['max_area','area_value','<=']]){const raw=params.get(key),value=Number(raw);if(raw&&Number.isFinite(value)&&value>=0){where.push(`p.${column}${operator}?`);args.push(value);}}
 if(params.get('investor')==='1')where.push('p.investor_featured=1');
 const orders:Record<string,string>={featured:'p.featured DESC,p.display_order,p.created_at DESC',newest:'p.created_at DESC',price_asc:'p.price IS NULL,p.price ASC',price_desc:'p.price IS NULL,p.price DESC',area_asc:'p.area_value ASC',area_desc:'p.area_value DESC'};
 let sort=params.get('sort')||'featured';if(sort.startsWith('area_')&&!params.get('unit'))sort='featured';
 if(!Object.hasOwn(orders,sort))sort='featured';
 if(sort.startsWith('price_')&&!params.get('price_unit')){where.push("p.price_unit='total'");}
 const clause=where.join(' AND '),page=pageNumber(params),limit=12;
 const count=await db().prepare('SELECT COUNT(*) total FROM properties p WHERE '+clause).bind(...args).first<{total:number}>();
 const rows=(await db().prepare(listingSelect+' WHERE '+clause+' ORDER BY '+(orders[sort]||orders.featured)+' LIMIT ? OFFSET ?').bind(...args,limit,(page-1)*limit).all<Property>()).results;
 return {rows,total:count?.total||0,page,pages:Math.ceil((count?.total||0)/limit),sort};
}

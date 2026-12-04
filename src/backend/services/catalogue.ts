import {db,listingSelect,type Property} from '../db/data';
import {pageNumber} from './content';
const areaInSquareFeet="(p.area_value * CASE p.area_unit WHEN 'cents' THEN 435.6 WHEN 'acres' THEN 43560 WHEN 'grounds' THEN 2400 ELSE 1 END)";
export async function catalogue(params:URLSearchParams){
 const where=['p.published=1','p.archived=0'];const args:(string|number)[]=[];
 const query=(params.get('q')||'').trim().slice(0,160);
 if(query){where.push("(p.title LIKE ? ESCAPE '\\' OR p.location LIKE ? ESCAPE '\\' OR p.district LIKE ? ESCAPE '\\' OR p.state LIKE ? ESCAPE '\\')");const escaped=query.replace(/[\\%_]/g,'\\$&');args.push(...Array(4).fill('%'+escaped+'%'));}
 for(const [key,column]of [['type','listing_type'],['status','status'],['unit','area_unit'],['approval','approval_type'],['price_unit','price_unit']]){const value=params.get(key);if(value){where.push(`p.${column}=?`);args.push(value.slice(0,160));}}
 const unit=params.get('unit');
 const rangeArea=unit?'p.area_value':areaInSquareFeet;
 for(const [key,expression,operator]of [['min','p.price','>='],['max','p.price','<='],['area',rangeArea,'>='],['max_area',rangeArea,'<=']]){const raw=params.get(key),value=Number(raw);if(raw&&Number.isFinite(value)&&value>=0){where.push(`${expression}${operator}?`);args.push(value);}}
 if(params.get('investor')==='1')where.push('p.investor_featured=1');
 const priceOrder="p.price IS NULL, p.price_unit<>'total', p.price_unit";
 const orders:Record<string,string>={featured:'p.featured DESC,p.display_order,p.created_at DESC',newest:'p.created_at DESC',price_asc:priceOrder+',p.price ASC',price_desc:priceOrder+',p.price DESC',area_asc:areaInSquareFeet+' ASC',area_desc:areaInSquareFeet+' DESC'};
 let sort=params.get('sort')||'featured';
 if(!Object.hasOwn(orders,sort))sort='featured';
 const clause=where.join(' AND '),page=pageNumber(params),limit=12;
 const count=await db().prepare('SELECT COUNT(*) total FROM properties p WHERE '+clause).bind(...args).first<{total:number}>();
 const pages=Math.ceil((count?.total||0)/limit),currentPage=Math.min(page,pages||1);
 const rows=(await db().prepare(listingSelect+' WHERE '+clause+' ORDER BY '+orders[sort]+',p.id LIMIT ? OFFSET ?').bind(...args,limit,(currentPage-1)*limit).all<Property>()).results;
 return {rows,total:count?.total||0,page:currentPage,pages,sort};
}

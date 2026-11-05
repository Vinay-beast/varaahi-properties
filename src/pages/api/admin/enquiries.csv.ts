import type {APIRoute} from 'astro';import {db} from '../../../backend/db/data';import {csvCell,leadCategories,leadStatuses} from '../../../backend/upgrade';
export const GET:APIRoute=async({locals,url})=>{
 if(!locals.admin)return new Response('Unauthorized',{status:401});
 const where:string[]=[],args:string[]=[];
 for(const [key,allowed]of [['category',leadCategories],['lead_status',leadStatuses]] as const){const value=url.searchParams.get(key);if(value&&(allowed as readonly string[]).includes(value)){where.push(`${key}=?`);args.push(value);}}
 if(url.searchParams.get('q')){where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ?)');args.push(...Array(3).fill('%'+url.searchParams.get('q')!.slice(0,100)+'%'));}
 const rows=(await db().prepare('SELECT id,category,name,phone,email,message,lead_status,notes,created_at FROM enquiries'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY created_at DESC LIMIT 5000').bind(...args).all<Record<string,unknown>>()).results;
 const columns=['id','category','name','phone','email','message','lead_status','notes','created_at'];
 const csv=[columns.map(csvCell).join(','),...rows.map(r=>columns.map(k=>csvCell(r[k])).join(','))].join('\r\n');
 return new Response('\uFEFF'+csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="varaahi-enquiries.csv"','Cache-Control':'no-store'}});
};

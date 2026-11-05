import { env } from 'cloudflare:workers';
import type { APIContext } from 'astro';
import { db } from './db/data';
export const COOKIE='__Host-varaahi';
export const sessionCookieOptions={path:'/',httpOnly:true,secure:true,sameSite:'strict' as const,maxAge:28800};
export async function csrfToken(tokenHash:string) {
 if(!env.PASSWORD_PEPPER)throw new Error('Authentication is not configured');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.PASSWORD_PEPPER),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('csrf:'+tokenHash));
 return Array.from(new Uint8Array(signature),n=>n.toString(16).padStart(2,'0')).join('');
}
export const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
export async function hash(value:string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join(''); }
export function equal(a:string,b:string) { let d=a.length^b.length; for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0; }
export async function passwordHash(password:string,salt=randomToken()) {
 if(!env.PASSWORD_PEPPER)throw new Error('Authentication is not configured');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password+env.PASSWORD_PEPPER),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256);
 return `pbkdf2-sha256$100000$${salt}$${Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('')}`;
}
export async function rateLimit(key:string,max:number,seconds:number) {
 const now=Math.floor(Date.now()/1000);
 const row=await db().prepare('INSERT INTO rate_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END, expires_at=CASE WHEN expires_at<=? THEN ? ELSE expires_at END RETURNING count').bind(await hash(key),now+seconds,now,now,now+seconds).first<{count:number}>();
 return !!row&&row.count<=max;
}
export async function session(context:APIContext) {
 const token=context.cookies.get(COOKIE)?.value;
 if(!token||!/^[a-f0-9]{64}$/.test(token))return undefined;
 const tokenHash=await hash(token);
 const row=await db().prepare('SELECT u.id,u.username FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(tokenHash,Math.floor(Date.now()/1000)).first<{id:string;username:string}>();
 return row?{...row,tokenHash}:undefined;
}
export function sameOrigin(request:Request) { return request.headers.get('origin')===new URL(request.url).origin; }

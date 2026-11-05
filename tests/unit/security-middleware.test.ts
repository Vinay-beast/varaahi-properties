import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {APIContext} from 'astro';
const mocks=vi.hoisted(()=>({session:vi.fn(),next:vi.fn()}));
vi.mock('astro:middleware',()=>({defineMiddleware:(handler:unknown)=>handler}));
vi.mock('cloudflare:workers',()=>({env:{SITE_URL:'https://varaahiproperties.com',LAUNCH_READY:'false'}}));
vi.mock('../../src/backend/auth',()=>({session:mocks.session,sameOrigin:(r:Request)=>r.headers.get('Origin')===new URL(r.url).origin,csrfToken:async()=> 'a'.repeat(64),equal:(a:string,b:string)=>a===b}));
import {onRequest} from '../../src/middleware';
const run=async(path='/api/admin/settings',headers:Record<string,string>={},method='POST')=>{
 const url=new URL(path,'https://varaahiproperties.com');
 const ctx={url,request:new Request(url,{method,headers}),locals:{},redirect:(to:string,status=302)=>new Response(null,{status,headers:{Location:to}})} as unknown as APIContext;
 const response=await onRequest(ctx,mocks.next);
 if(!(response instanceof Response))throw new Error('Middleware must return a response');
 return response;
};
beforeEach(()=>{vi.clearAllMocks();mocks.session.mockResolvedValue({id:'owner',tokenHash:'session-hash'});mocks.next.mockResolvedValue(new Response('OK'));});
describe('middleware security gates',()=>{
 it.each<Record<string,string>>([{}, {Origin:'null'},{Origin:'https://attacker.example'},{Origin:'https://varaahiproperties.com.attacker.example'}])('rejects missing or cross-site origins: %j',async headers=>{
  const response=await run(undefined,headers);expect(response.status).toBe(403);expect(mocks.next).not.toHaveBeenCalled();expect(response.headers.get('Cache-Control')).toContain('no-store');
 });
 it('rejects cross-site fetch metadata even with a matching Origin',async()=>{
  expect((await run(undefined,{Origin:'https://varaahiproperties.com','Sec-Fetch-Site':'cross-site'})).status).toBe(403);
 });
 it.each(['','b'.repeat(64)])('rejects missing or incorrect session CSRF tokens',async token=>{
  expect((await run(undefined,{Origin:'https://varaahiproperties.com','X-CSRF-Token':token})).status).toBe(403);expect(mocks.next).not.toHaveBeenCalled();
 });
 it('accepts a same-origin mutation with the current session token',async()=>{
  expect((await run(undefined,{Origin:'https://varaahiproperties.com','X-CSRF-Token':'a'.repeat(64)})).status).toBe(200);expect(mocks.next).toHaveBeenCalledOnce();
 });
 it('requires CSRF tokens for multipart uploads too',async()=>{
  expect((await run('/api/admin/media',{Origin:'https://varaahiproperties.com','Content-Type':'multipart/form-data; boundary=test'})).status).toBe(403);
 });
 it('rejects unauthenticated actions before calling a handler',async()=>{
  mocks.session.mockResolvedValue(undefined);expect((await run(undefined,{Origin:'https://varaahiproperties.com'})).status).toBe(401);expect(mocks.next).not.toHaveBeenCalled();
 });
 it('keeps login protected by Origin without requiring an existing session',async()=>{
  mocks.session.mockResolvedValue(undefined);expect((await run('/api/admin/login',{Origin:'https://varaahiproperties.com'})).status).toBe(200);
 });
 it('turns database/session errors into generic protected responses',async()=>{
  mocks.session.mockRejectedValue(new Error('private database credentials'));
  const response=await run('/admin',{},'GET');expect(response.status).toBe(503);expect(await response.text()).not.toContain('credentials');expect(response.headers.get('Content-Security-Policy')).toContain("script-src-attr 'none'");
 });
});

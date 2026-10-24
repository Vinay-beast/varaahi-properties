import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {APIContext} from 'astro';
const mocks=vi.hoisted(()=>({run:vi.fn(),first:vi.fn(),bind:vi.fn(),prepare:vi.fn(),rate:vi.fn(),fetch:vi.fn()}));
vi.mock('cloudflare:workers',()=>({env:{TURNSTILE_SECRET:'test-server-secret'}}));
vi.mock('../../src/lib/data',()=>({db:()=>({prepare:mocks.prepare})}));
vi.mock('../../src/lib/auth',()=>({rateLimit:mocks.rate}));
import {POST} from '../../src/pages/api/enquiries';
const body={name:'QA Visitor',phone:'9999999999',email:'',message:'This is a test enquiry.',consent:'yes','cf-turnstile-response':'test-token'};
const call=async(data:unknown=body)=>POST({request:new Request('https://varaahiproperties.com/api/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),url:new URL('https://varaahiproperties.com/api/enquiries')} as APIContext);
beforeEach(()=>{vi.clearAllMocks();mocks.rate.mockResolvedValue(true);mocks.prepare.mockReturnValue({bind:mocks.bind});mocks.bind.mockReturnValue({run:mocks.run,first:mocks.first});mocks.run.mockResolvedValue({success:true});mocks.fetch.mockResolvedValue({json:async()=>({success:true,hostname:'varaahiproperties.com',action:'enquiry'})});vi.stubGlobal('fetch',mocks.fetch);});
describe('enquiry route',()=>{
 it('persists a verified consented enquiry',async()=>{expect((await call()).status).toBe(200);expect(mocks.run).toHaveBeenCalledOnce();expect(mocks.bind).toHaveBeenCalledWith(expect.any(String),null,body.name,body.phone,'',body.message);});
 it('rejects replayed/invalid Turnstile responses without storing data',async()=>{mocks.fetch.mockResolvedValue({json:async()=>({success:false})});expect((await call()).status).toBe(400);expect(mocks.run).not.toHaveBeenCalled();});
 it('rejects a token for another hostname or action',async()=>{mocks.fetch.mockResolvedValue({json:async()=>({success:true,hostname:'other.example',action:'enquiry'})});expect((await call()).status).toBe(400);expect(mocks.run).not.toHaveBeenCalled();});
 it('rejects enquiries for unpublished properties',async()=>{mocks.first.mockResolvedValue(null);expect((await call({...body,property_id:'draft'})).status).toBe(404);expect(mocks.run).not.toHaveBeenCalled();});
 it('fails closed if verification is unavailable',async()=>{mocks.fetch.mockRejectedValue(new Error('network'));expect((await call()).status).toBe(503);expect(mocks.run).not.toHaveBeenCalled();});
 it('rate limits before contacting Turnstile',async()=>{mocks.rate.mockResolvedValue(false);expect((await call()).status).toBe(429);expect(mocks.fetch).not.toHaveBeenCalled();});
});

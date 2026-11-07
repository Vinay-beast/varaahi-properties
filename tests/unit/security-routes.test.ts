import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {APIContext} from 'astro';
const mocks=vi.hoisted(()=>({run:vi.fn(),first:vi.fn(),all:vi.fn(),bind:vi.fn(),prepare:vi.fn(),batch:vi.fn(),rate:vi.fn(),put:vi.fn()}));
vi.mock('cloudflare:workers',()=>({env:{MEDIA:{put:mocks.put},PASSWORD_PEPPER:'unit-test-only'}}));
vi.mock('../../src/backend/db/data',()=>({db:()=>({prepare:mocks.prepare,batch:mocks.batch}),revisionSQL:'UPDATE revision',listingSelect:'SELECT p.* FROM properties p'}));
vi.mock('../../src/backend/auth',()=>({COOKIE:'__Host-varaahi',equal:()=>false,hash:async()=>'',passwordHash:async()=>'',randomToken:()=>'',rateLimit:mocks.rate,sessionCookieOptions:{}}));
import {POST as admin} from '../../src/pages/api/admin/[action]';
import {POST as media} from '../../src/pages/api/admin/media';
import {catalogue} from '../../src/backend/services/catalogue';
const call=(action:string,body:unknown)=>admin({request:new Request('https://varaahiproperties.com/api/admin/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),params:{action},locals:{admin:{id:'owner',tokenHash:'test'}}} as unknown as APIContext);
beforeEach(()=>{vi.clearAllMocks();mocks.rate.mockResolvedValue(true);mocks.first.mockResolvedValue({total:0});mocks.all.mockResolvedValue({results:[]});mocks.prepare.mockReturnValue({bind:mocks.bind,first:mocks.first});mocks.bind.mockReturnValue({run:mocks.run,first:mocks.first,all:mocks.all});});
describe('server-side form validation',()=>{
 it.each(['classic','signature'])('saves the %s appearance and invalidates the public cache',async design=>{
  expect((await call('appearance',{design})).status).toBe(200);
  expect(mocks.bind).toHaveBeenCalledWith('website_design',design);
  expect(mocks.prepare).toHaveBeenCalledWith('UPDATE revision');
  expect(mocks.batch).toHaveBeenCalledTimes(1);
  for(const [sql] of mocks.prepare.mock.calls)expect(sql).not.toMatch(/(?:UPDATE|DELETE FROM|INSERT INTO) (?:properties|property_media|enquiries)/);
 });
 it.each([undefined,'other','SIGNATURE',{value:'classic'}])('rejects invalid appearance %j without a write',async design=>{
  expect((await call('appearance',{design})).status).toBe(400);
  expect(mocks.batch).not.toHaveBeenCalled();
 });
 it.each(['save-property','save-plot','save-details','save-blog','save-testimonial','save-programme','site-content','settings','enquiry','lead','visit','archive-property','delete-property','delete-plot','delete-enquiry','delete-blog','delete-testimonial'])('rejects invalid %s without a write',async action=>{
  expect((await call(action,{})).status).toBe(400);
  expect(mocks.run).not.toHaveBeenCalled();expect(mocks.batch).not.toHaveBeenCalled();
 });
 it('rejects structured passwords before hashing or database access',async()=>{
  expect((await call('login',{username:'owner',password:{value:'bad'}})).status).toBe(400);
  expect(mocks.prepare).not.toHaveBeenCalled();
 });
 it('rejects SQL syntax in record identifiers',async()=>{
  expect((await call('delete-property',{id:"x'; DROP TABLE properties;--"})).status).toBe(400);
  expect(mocks.prepare).not.toHaveBeenCalled();
 });
 it('binds malicious search text as data and allowlists sort identifiers',async()=>{
  const attack="'; DROP TABLE properties;--";
  await catalogue(new URLSearchParams({q:attack,sort:'__proto__'}));
  for(const [query]of mocks.prepare.mock.calls){expect(query).not.toContain(attack);expect(query).not.toContain('[object Object]');}
  expect(mocks.bind.mock.calls.flat()).toContain('%'+attack+'%');
 });
 it('rejects unknown media actions',async()=>{
  const form=new FormData();form.set('action','do-something-else');
  expect((await media({request:new Request('https://varaahiproperties.com/api/admin/media',{method:'POST',body:form}),locals:{admin:{id:'owner'}}} as APIContext)).status).toBe(400);
  expect(mocks.put).not.toHaveBeenCalled();expect(mocks.prepare).not.toHaveBeenCalled();
 });
 it('rejects media uploads before reading when not authenticated',async()=>{
  expect((await media({request:new Request('https://varaahiproperties.com/api/admin/media',{method:'POST',body:'bad'}),locals:{}} as APIContext)).status).toBe(401);
 });
});

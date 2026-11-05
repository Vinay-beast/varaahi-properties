import { describe, it, expect, vi } from 'vitest';
import { boundedBody, jsonBody, httpsRedirect, secureResponse } from '../../src/backend/security';
vi.mock('cloudflare:workers',()=>({env:{PASSWORD_PEPPER:'unit-test-only-not-a-real-secret'}}));
import { csrfToken, equal, sessionCookieOptions } from '../../src/backend/auth';

describe('request boundaries',()=>{
 it('rejects oversized streams without Content-Length',async()=>{
  const request=new Request('https://example.test',{method:'POST',body:'é'.repeat(9)});
  await expect(boundedBody(request,16)).rejects.toMatchObject({status:413});
 });
 it('rejects declared oversized bodies before reading',async()=>{
  const request=new Request('https://example.test',{method:'POST',headers:{'Content-Length':'9999'},body:'ok'});
  await expect(boundedBody(request,20)).rejects.toMatchObject({status:413});
 });
 it.each(['null','[]','"string"','broken'])('rejects invalid JSON objects: %s',async body=>{
  await expect(jsonBody(new Request('https://example.test',{method:'POST',headers:{'Content-Type':'application/json'},body}),100)).rejects.toMatchObject({status:400});
 });
 it('rejects simple form content types on JSON endpoints',async()=>{
  await expect(jsonBody(new Request('https://example.test',{method:'POST',body:'{}'}),100)).rejects.toMatchObject({status:415});
 });
 it('accepts bounded JSON and preserves data for schema validation',async()=>{
  expect(await jsonBody(new Request('https://example.test',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:'{"name":"Visitor"}'}),100)).toEqual({name:'Visitor'});
 });
});
describe('HTTPS and response policy',()=>{
 it('redirects HTTP and preserves path and query without trusting forwarded headers',()=>{
  expect(httpsRedirect(new URL('http://varaahiproperties.com/contact?q=one'))).toBe('https://varaahiproperties.com/contact?q=one');
  expect(httpsRedirect(new URL('https://varaahiproperties.com'))).toBeUndefined();
  expect(httpsRedirect(new URL('http://127.0.0.1:4321'))).toBeUndefined();
 });
 it.each([200,400,401,403,404,503])('protects status %s and disables private caching',status=>{
  const r=secureResponse(new Response('response',{status}),true);
  expect(r.headers.get('Cache-Control')).toContain('no-store');
  expect(r.headers.get('Strict-Transport-Security')).toContain('includeSubDomains');
  expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
  const csp=r.headers.get('Content-Security-Policy')!;
  expect(csp.split(';').find(v=>v.trim().startsWith('script-src '))).not.toMatch(/unsafe-inline|unsafe-eval/);
  expect(csp).toContain("script-src-attr 'none'");
  expect(csp).toContain('upgrade-insecure-requests');
 });
 it('preserves stricter PDF sandbox policies',()=>{
  expect(secureResponse(new Response('',{headers:{'Content-Security-Policy':"sandbox; default-src 'none'"}}),false).headers.get('Content-Security-Policy')).toBe("sandbox; default-src 'none'");
 });
});
describe('session-bound CSRF and cookies',()=>{
 it('requires the token for the current session',async()=>{
  const a=await csrfToken('session-one'),b=await csrfToken('session-two');
  expect(a).toMatch(/^[a-f0-9]{64}$/);expect(a).toBe(await csrfToken('session-one'));
  expect(equal(a,b)).toBe(false);expect(equal(a,'')).toBe(false);
 });
 it('uses host-only, Secure, HttpOnly, SameSite=Strict cookies',()=>{
  expect(sessionCookieOptions).toMatchObject({path:'/',secure:true,httpOnly:true,sameSite:'strict',maxAge:28800});
  expect(sessionCookieOptions).not.toHaveProperty('domain');
 });
});

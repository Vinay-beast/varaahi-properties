import { test, expect } from '@playwright/test';

test('HTTPS and security headers cover pages, files, errors and API denials',async({request,baseURL})=>{
  const site=new URL(baseURL!);
  const origin=site.origin;
  const loopback=['127.0.0.1','localhost','[::1]'].includes(site.hostname);
  for(const path of ['/','/contact',...(!loopback?['/favicon.svg']:[]),'/not-a-real-page','/admin/login','/api/admin/enquiries.csv']){
    const response=await request.get(path);
    expect(response.headers()['strict-transport-security']).toContain('includeSubDomains');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['content-security-policy']).toContain("script-src-attr 'none'");
    if(path.startsWith('/admin')||path.startsWith('/api/'))expect(response.headers()['cache-control']).toContain('no-store');
    if(site.protocol==='https:'&&!loopback){
      const insecure=await request.get(origin.replace('https:','http:')+path,{maxRedirects:0});
      expect([301,308]).toContain(insecure.status());
      expect(insecure.headers().location).toBe(origin+path);
    }
  }
  for(const headers of [{Origin:'https://attacker.example'},{Origin:'null'},{}] as Record<string,string>[]){
    const denied=await request.post('/api/admin/settings',{headers,data:{}});
    expect(denied.status()).toBe(403);expect(denied.headers()['cache-control']).toContain('no-store');
  }
});

test('reflected HTML is inert and CSP blocks injected inline code',async({page})=>{
  const attack='<img src=x onerror="window.securityProbe=1">';
  await page.goto('/properties?q='+encodeURIComponent(attack));
  await expect(page.locator('input[name=q]')).toHaveValue(attack);
  expect(await page.evaluate(()=>Object.hasOwn(window,'securityProbe'))).toBe(false);
  await page.evaluate(()=>{const script=document.createElement('script');script.textContent='window.securityProbe=1';document.body.appendChild(script);});
  expect(await page.evaluate(()=>Object.hasOwn(window,'securityProbe'))).toBe(false);
});

test('legitimate scripts and animations work under the strict script policy',async({page})=>{
  const violations:string[]=[];
  page.on('console',message=>{if(message.type()==='error'&&/Content Security Policy|violates.*directive/i.test(message.text()))violations.push(message.text());});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/privacy');
  await expect(page.locator('html')).toHaveAttribute('data-motion','ready');
  await page.goto('/');
  await page.getByRole('combobox',{name:'What are you looking for?',exact:true}).click();
  await expect(page.getByRole('option',{name:'Residential plots',exact:true})).toBeVisible();
  await page.goto('/contact');
  await expect(page.locator('form[data-enquiry]')).toBeVisible();
  expect(violations).toEqual([]);
});

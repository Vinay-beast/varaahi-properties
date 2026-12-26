import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('public pages, SEO and contact links',async({page})=>{
 const failedAssets:string[]=[];page.on('response',r=>{if(/\.(css|js|woff2)(\?|$)/.test(r.url())&&r.status()>=400)failedAssets.push(r.url());});
 for(const path of ['/','/properties','/about','/blog','/contact','/privacy']){
  const response=await page.goto(path);expect(response?.status()).toBe(200);await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toBeInViewport();await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',new RegExp('varaahiproperties.com'));await expect(page.locator('meta[name=description]')).toHaveAttribute('content',/.+/);
 }
 // Business contact numbers are owner-managed, so validate the current links.
 await page.goto('/contact');const phone=page.locator('a[href^="tel:"]').first(),whatsapp=page.locator('a[href^="https://wa.me/"]').first();await expect(phone).toBeVisible();await expect(phone).toHaveAttribute('href',/^tel:\+?[\d ()-]{8,20}$/);await expect(whatsapp).toBeVisible();await expect(whatsapp).toHaveAttribute('href',/^https:\/\/wa\.me\/\d{8,15}\?text=/);
 await page.evaluate(()=>document.fonts.ready);expect(await page.locator('body').evaluate(e=>getComputedStyle(e).fontFamily)).toContain('Manrope');expect(failedAssets).toEqual([]);
});
test('responsive layouts have no horizontal overflow',async({page})=>{
 for(const width of [320,360,375,390,428,768,1024,1366,1440,1920]){
  await page.setViewportSize({width,height:900});await page.goto('/');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`width ${width}`).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});await page.getByLabel('Menu',{exact:true}).click();await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();
});
test('public accessibility',async({page})=>{await page.goto('/');const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations).toEqual([]);});
test('admin is protected and cross-origin mutations rejected',async({request,page,baseURL})=>{
 await page.goto('/admin');await expect(page).toHaveURL(/\/admin\/login$/);
 const origin=new URL(baseURL!).origin;
 const denied=await request.post('/api/admin/save-property',{headers:{Origin:origin},data:{}});expect(denied.status()).toBe(401);
 const csrf=await request.post('/api/admin/settings',{headers:{Origin:'https://attacker.example'},data:{}});expect(csrf.status()).toBe(403);
 const missing=await request.get('/properties/not-a-real-listing');expect(missing.status()).toBe(404);
 const media=await request.get('/media/not-real');expect(media.status()).toBe(404);
});

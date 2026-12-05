import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('advanced filters retain submitted values and reopen for active searches',async({page})=>{
 await page.goto('/properties');
 const advanced=page.locator('.advanced-filters');
 await expect(advanced).not.toHaveAttribute('open');
 await advanced.locator('summary').click();
 await page.getByLabel('Minimum price (₹)',{exact:true}).fill('0');
 await page.getByRole('button',{name:'Find properties'}).click();
 await expect(page).toHaveURL(/min=0/);
 await expect(advanced).toHaveAttribute('open','');
 await expect(page.getByLabel('Minimum price (₹)',{exact:true})).toHaveValue('0');
 await page.getByRole('link',{name:'Clear filters',exact:true}).click();
 await expect(advanced).not.toHaveAttribute('open');
});

test('property sections link to available content and mobile actions remain usable',async({page})=>{
 await page.goto('/properties');
 const card=page.locator('.property-card').first();
 test.skip(await card.count()===0,'No published properties in this environment');
 await card.getByRole('link',{name:'View property',exact:true}).click();
 const tabs=page.getByRole('navigation',{name:'Property sections'});
 const links=await tabs.locator('a').evaluateAll(items=>items.map(a=>a.getAttribute('href')!));
 for(const href of links)await expect(page.locator(href)).toHaveCount(1);
 await tabs.getByRole('link',{name:'Overview',exact:true}).click();
 await expect(page).toHaveURL(/#overview$/);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Property width ${width}`).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator('.sticky-property')).toBeVisible();
 await expect(page.locator('.floating')).toBeHidden();
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(result.violations).toEqual([]);
});

test('property thumbnails and gallery previews fit without cropping',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/properties');
 const card=page.locator('.property-card').filter({has:page.locator('.card-image img')}).first();
 const thumbnail=card.locator('.card-image img');
 await expect(thumbnail).toHaveCSS('object-fit','contain');
 await card.hover();
 await expect(thumbnail).toHaveCSS('transform','none');
 await card.getByRole('link',{name:'View property',exact:true}).click();
 const gallery=page.locator('#photos');
 await expect(gallery.locator('.gallery-main')).toHaveCSS('object-fit','contain');
 await page.setViewportSize({width:390,height:844});
 await expect(gallery.locator('.gallery-main')).toHaveCSS('object-fit','contain');
 await expect(gallery.locator('.gallery-thumbs img').first()).toHaveCSS('object-fit','contain');
});

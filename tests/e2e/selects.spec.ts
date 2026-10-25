import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';

test('styled property menu supports pointer selection and real form submission',async({page})=>{
 await page.goto('/');
 const combo=page.getByRole('combobox',{name:'What are you looking for?',exact:true});
 await combo.click();
 await expect(page.getByRole('listbox')).toBeVisible();
 await expect(page.getByRole('option',{name:'Residential plots',exact:true})).toBeVisible();
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(result.violations).toEqual([]);
 await page.getByRole('option',{name:'Commercial land',exact:true}).click();
 await expect(combo).toHaveText('Commercial land');
 await page.getByRole('button',{name:'Find your property',exact:true}).click();
 await expect(page).toHaveURL(/type=Commercial\+land/);
 await expect(page.locator('select[name=type]')).toHaveValue('Commercial land');
});

test('keyboard selection, cancel, outside click and mobile bounds',async({page})=>{
 await page.goto('/');
 const combo=page.getByRole('combobox',{name:'What are you looking for?',exact:true});
 await combo.focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('End');await page.keyboard.press('Enter');
 await expect(combo).toHaveText('Resale plots');
 await page.keyboard.press('ArrowDown');await page.keyboard.press('Home');await page.keyboard.press('Escape');
 await expect(combo).toHaveText('Resale plots');await expect(combo).toHaveAttribute('aria-expanded','false');
 await page.keyboard.type('Residential');await expect(combo).toHaveText('Residential plots');
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:800});await combo.click();
  const box=await page.getByRole('listbox').boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(width);
  await page.getByRole('heading',{level:1}).click();await expect(combo).toHaveAttribute('aria-expanded','false');
 }
});

test('dynamic required selects preserve validation, reset and disabled options',async({page})=>{
 await page.goto('/contact');
 await page.evaluate(()=>{
  const form=document.createElement('form');form.id='select-check';
  const label=document.createElement('label');label.textContent='Test area unit';
  const select=document.createElement('select');select.name='test-unit';select.required=true;
  for(const [text,value,disabled]of [['Choose a unit','',false],['Square feet','sq ft',false],['Unavailable unit','disabled',true],['Acres','acres',false]] as const){const option=new Option(text,value);option.disabled=disabled;select.add(option);}
  label.appendChild(select);form.appendChild(label);const main=document.querySelector('main')!;main.insertBefore(form,main.firstChild);
 });
 const combo=page.getByRole('combobox',{name:'Test area unit',exact:true});await expect(combo).toBeVisible();
 expect(await page.locator('#select-check').evaluate(f=>(f as HTMLFormElement).reportValidity())).toBe(false);
 await expect(combo).toBeFocused();await expect(combo).toHaveAttribute('aria-invalid','true');
 await combo.click();await expect(page.getByRole('option',{name:'Unavailable unit'})).toHaveAttribute('aria-disabled','true');
 await page.getByRole('option',{name:'Acres',exact:true}).click();
 expect(await page.locator('#select-check').evaluate(f=>new FormData(f as HTMLFormElement).get('test-unit'))).toBe('acres');
 await expect(combo).not.toHaveAttribute('aria-invalid');
 await page.locator('#select-check').evaluate(f=>(f as HTMLFormElement).reset());await expect(combo).toHaveText('Choose a unit');
 await page.locator('#select-check select').evaluate(s=>(s as unknown as HTMLSelectElement).disabled=true);await expect(combo).toBeDisabled();
});

test('owner category uses the same styling',async({page,context,baseURL})=>{
 test.skip(!baseURL||!['127.0.0.1','localhost'].includes(new URL(baseURL).hostname),'Uses the independent local test owner only');
 const credentials=JSON.parse(await readFile('.tools/upgrade-local-login.json','utf8')) as {username:string;password:string};
 const login=await context.request.post('/api/admin/login',{headers:{Origin:baseURL!},data:credentials});expect(login.ok()).toBe(true);
 await page.goto('/admin/properties/new');
 const category=page.getByRole('combobox',{name:'Property category',exact:true});await category.click();
 await page.getByRole('option',{name:'Layout projects',exact:true}).click();await expect(page.locator('select[name=listing_type]')).toHaveValue('Layout projects');
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations).toEqual([]);
});

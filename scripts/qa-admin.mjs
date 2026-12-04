import {mutationHeaders} from './qa-client.mjs';
import { chromium } from '@playwright/test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const base=process.env.TEST_URL||'http://127.0.0.1:4321';
const remote=!base.includes('127.0.0.1')&&!base.includes('localhost');
const token=remote?(await readFile('.tools/owner-setup-token.txt','utf8')).trim():(await readFile('.dev.vars','utf8')).match(/SETUP_TOKEN=(.+)/)[1];
const username='qa-'+randomBytes(6).toString('hex'),password=randomBytes(24).toString('hex');
const browser=await chromium.launch();const context=await browser.newContext();const page=await context.newPage();
let ownerCreated=false,id;const results=[];
const check=(condition,name)=>{if(!condition)throw new Error(name);results.push(name);console.log('PASS '+name);};
const post=async(action,body)=>{const response=await context.request.post(`${base}/api/admin/${action}`,{headers:await mutationHeaders(context,base,action),data:body});const result=await response.json();if(!response.ok())throw new Error(`${action}: ${response.status()} ${result.error}`);return result;};
try{
 await post('setup',{username,password,token});ownerCreated=true;
 check((await context.cookies()).some(c=>c.name==='__Host-varaahi'&&c.secure&&c.httpOnly&&c.sameSite==='Strict'),'secure server session cookie');
 await page.goto(base+'/admin');check(await page.locator('h1').textContent()==='Your property workspace','authenticated dashboard renders');
 const property={title:'QA TEST — not a real listing',slug:'qa-test-'+randomBytes(4).toString('hex'),listing_type:'Residential plots',description:'Temporary automated QA fixture. This is not a property offered for sale.',location:'QA test location',district:'',state:'',address:'',latitude:14.4,longitude:79.9,maps_url:'',area_value:1200,area_unit:'sq ft',price:null,price_unit:'total',status:'available',featured:0,published:0,display_order:9999,road_width:'',road_access:'',facing:'',landmarks:'',approval_details:'',amenities:'',highlights:''};
 const created=await post('save-property',{property});id=created.id;
 check((await fetch(base+'/properties/'+property.slug)).status===404,'draft listing hidden from anonymous visitor');
 await page.goto(base+'/admin/properties/'+id);await page.getByLabel('Property name',{exact:true}).fill('QA TEST updated — not a real listing');await page.getByRole('button',{name:'Save property',exact:true}).click();await page.waitForURL(base+'/admin/properties/'+id);await page.waitForTimeout(700);
 check((await page.getByLabel('Property name',{exact:true}).inputValue()).includes('updated'),'listing editor saves');
 const webp=await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=640;c.height=420;const x=c.getContext('2d');x.fillStyle='#183c32';x.fillRect(0,0,640,420);x.fillStyle='white';x.font='26px sans-serif';x.fillText('QA TEST IMAGE — NOT A PROPERTY',20,200);return c.toDataURL('image/webp').split(',')[1];});
 const image=Buffer.from(webp,'base64');
 const upload=await context.request.post(base+'/api/admin/media',{headers:await mutationHeaders(context,base,'media'),multipart:{action:'upload',property_id:id,alt_text:'QA test image, not a property',file_type:'image',file:{name:'qa.webp',mimeType:'image/webp',buffer:image},thumbnail:{name:'thumb.webp',mimeType:'image/webp',buffer:image}}});
 check(upload.ok(),'R2 image and thumbnail upload');
 await page.reload();const mediaSrc=await page.locator('.media-admin img').first().getAttribute('src');
 check((await fetch(base+mediaSrc)).status===404,'draft media hidden from anonymous visitor');
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF');
 const pdfUpload=await context.request.post(base+'/api/admin/media',{headers:await mutationHeaders(context,base,'media'),multipart:{action:'upload',property_id:id,alt_text:'QA test brochure',file:{name:'qa.pdf',mimeType:'application/pdf',buffer:pdf}}});check(pdfUpload.ok(),'R2 PDF upload');
 await post('save-plot',{property_id:id,plot:{plot_number:'QA-1',dimensions:'30 × 40',area_value:1200,area_unit:'sq ft',price:null,facing:'',status:'available'}});
 await post('save-property',{id,property:{...property,published:1}});
 await page.goto(base+'/properties/'+property.slug);check(await page.locator('h1').textContent()===property.title,'published listing and property detail page');
 check(await page.locator('.gallery-main').evaluate(img=>img.complete&&img.naturalWidth>0),'published image loads');
 check(await page.getByRole('link',{name:'Get directions'}).getAttribute('href')==='https://www.google.com/maps/dir/?api=1&destination=14.4,79.9','coordinate directions link');
 check((await page.getByRole('link',{name:'WhatsApp enquiry'}).getAttribute('href')).includes(encodeURIComponent(property.title)),'property-specific WhatsApp message');
 const pdfLink=await page.getByRole('link',{name:'Download brochure'}).getAttribute('href');const download=await fetch(base+pdfLink);check(download.ok&&download.headers.get('content-disposition').includes('attachment')&&(await download.text()).startsWith('%PDF-'),'PDF download bytes and attachment headers');
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});await page.waitForTimeout(150);if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)){await page.screenshot({path:'.tools/overflow.png',fullPage:true});console.log(await page.evaluate(()=>({inner:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,table:document.querySelector('.table-wrap')?.outerHTML,style:document.querySelector('.table-wrap')?getComputedStyle(document.querySelector('.table-wrap')).overflowX:null})));console.log(await page.evaluate(()=>Array.from(document.querySelectorAll('*')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width})).slice(0,20)));}check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'detail page no overflow at '+width);}
 await page.goto(base+'/admin/properties/'+id);for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'admin editor no overflow at '+width);}
 await post('save-property',{id,property});check((await fetch(base+'/properties/'+property.slug)).status===404,'unpublish immediately removes public listing');check((await fetch(base+mediaSrc)).status===404,'unpublish immediately removes public media');
 await post('delete-property',{id});id=undefined;check((await fetch(base+mediaSrc)).status===404,'delete removes media and listing');
 await post('revoke',{});const denied=await context.request.get(base+'/admin',{maxRedirects:0});check(denied.status()===302,'session revocation signs owner out');
 await post('login',{username,password});check((await context.request.get(base+'/admin')).ok(),'password login succeeds');await post('logout',{});
}finally{
 if(id){try{await post('delete-property',{id});}catch{console.error('QA listing requires cleanup: '+id);}}
 await browser.close();
 if(ownerCreated){const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','DB',remote?'--remote':'--local','--command',`DELETE FROM admin_users WHERE username='${username}'`],{encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});if(r.status!==0)throw new Error('QA owner cleanup failed');console.log('Temporary QA owner removed');}
 await mkdir('.tools/reports',{recursive:true});await writeFile(`.tools/reports/qa-admin-${remote?'production':'local'}.json`,JSON.stringify({url:base,time:new Date().toISOString(),checks:results},null,2)+'\n');
}

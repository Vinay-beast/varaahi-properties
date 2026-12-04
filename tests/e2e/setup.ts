import { request, type FullConfig } from '@playwright/test';
import { randomBytes } from 'node:crypto';

export default async function setup(config: FullConfig) {
 const baseURL=config.projects[0].use.baseURL!;
 const origin=new URL(baseURL).origin;
 const username='browser-test-owner';
 const password=randomBytes(24).toString('hex');
 const client=await request.newContext({baseURL});
 try {
  const setupResponse=await client.post('/api/admin/setup',{
   headers:{Origin:origin},data:{username,password,token:process.env.VARAAHI_E2E_TOKEN}
  });
  if(!setupResponse.ok())throw new Error(`Test owner setup failed (${setupResponse.status()})`);
  const admin=await client.get('/admin');
  const csrf=(await admin.text()).match(/<meta name="csrf-token" content="([a-f0-9]{64})"/)?.[1];
  if(!csrf)throw new Error('Test owner session could not be established');
  const headers={Origin:origin,'X-CSRF-Token':csrf};
  const saved=await client.post('/api/admin/save-property',{headers,data:{property:{
   title:'Browser test property',slug:'browser-test-property',listing_type:'Residential plots',
   location:'Test locality',latitude:null,longitude:null,maps_url:'',area_value:1200,area_unit:'sq ft',
   price:null,price_unit:'total',status:'available',featured:1,published:1,display_order:0
  }}});
  if(!saved.ok())throw new Error(`Test property setup failed (${saved.status()})`);
  const {id}=await saved.json() as {id:string};
  const webp=Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA','base64');
  const file={name:'test.webp',mimeType:'image/webp',buffer:webp};
  const upload=await client.post('/api/admin/media',{headers,multipart:{
   property_id:id,file,thumbnail:file,alt_text:'Test property photograph'
  }});
  if(!upload.ok())throw new Error(`Test gallery setup failed (${upload.status()})`);
  process.env.VARAAHI_E2E_USERNAME=username;
  process.env.VARAAHI_E2E_PASSWORD=password;
 } finally {await client.dispose();}
}

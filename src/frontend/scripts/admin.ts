const csrfHeaders=()=>({'X-CSRF-Token':document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content||''});
async function send(action:string,body:unknown,status?:HTMLElement){
 const response=await fetch(`/api/admin/${action}`,{method:'POST',headers:{'Content-Type':'application/json',...csrfHeaders()},body:JSON.stringify(body)});
 const result=await response.json() as {error?:string;message?:string;redirect?:string;reload?:boolean};if(!response.ok)throw new Error(result.error||'Unable to save');
 if(result.redirect)location.assign(result.redirect);else if(result.reload)location.reload();else if(status){status.textContent=result.message||'Saved';status.className='form-status success';}
}
document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach(button=>button.addEventListener('click',async()=>{
 if(button.dataset.confirm&&!confirm(button.dataset.confirm))return;
 const status=document.querySelector<HTMLElement>('#action-status');button.disabled=true;
 try{await send(button.dataset.action!,{id:button.dataset.id,archived:Number(button.dataset.archived??1)},status||undefined);}catch(e){if(status){status.textContent=(e as Error).message;status.className='form-status error';}else alert((e as Error).message);}finally{button.disabled=false;}
}));
document.querySelectorAll<HTMLFormElement>('form[data-admin]').forEach(form=>form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector<HTMLButtonElement>('button[type=submit]')!,status=form.querySelector<HTMLElement>('.form-status')!;button.disabled=true;status.textContent='Saving…';
 try{
  const entries=Object.fromEntries(new FormData(form));let body:Record<string,unknown>=entries;const action=form.dataset.admin!;
  if(action==='save-property'){
   const property:Record<string,unknown>={...entries};delete property.id;
   for(const key of ['latitude','longitude','price'])property[key]=entries[key]===''?null:Number(entries[key]);
   for(const key of ['area_value','display_order'])property[key]=Number(entries[key]);
   for(const key of ['published','featured'])property[key]=entries[key]==='on'?1:0;
   body={id:entries.id,property};
  }
  if(action==='save-plot'){const plot={...entries,area_value:Number(entries.area_value),price:entries.price===''?null:Number(entries.price)};body={id:entries.id,property_id:entries.property_id,plot};}
  for(const key of ['published','featured','enabled','consent_confirmed','investor_featured'])if(form.querySelector(`[name="${key}"]`))body[key]=entries[key]==='on'?1:0;
  for(const key of ['rating','display_order'])if(key in entries)body[key]=entries[key]===''?null:Number(entries[key]);
  if(action==='save-testimonial')body.property_id=entries.property_id||null;
  const arrays:Record<string,unknown[]>={};
  form.querySelectorAll<HTMLElement>('[data-array]').forEach(editor=>{arrays[editor.dataset.array!]=Array.from(editor.querySelectorAll<HTMLElement>('[data-rows]>.row-editor')).map(row=>Object.fromEntries(Array.from(row.querySelectorAll<HTMLInputElement>('[data-key]')).map(field=>[field.dataset.key!,field.type==='number'?(field.value===''?null:Number(field.value)):field.value])));});
  Object.assign(body,arrays);
  if(action==='save-details'){const details={...entries,...arrays,layout_area:entries.layout_area===''?null:Number(entries.layout_area)};body={id:entries.id,approval_type:entries.approval_type,investor_featured:body.investor_featured,details};}
  if(action==='site-content')body.home_sections=new FormData(form).getAll('sections').join(',');
  await send(action,body,status);
 }catch(e){status.textContent=(e as Error).message;status.className='form-status error';}finally{button.disabled=false;}
}));
const title=document.querySelector<HTMLInputElement>('[name=title]'),slug=document.querySelector<HTMLInputElement>('[name=slug]');
if(title&&slug){let edited=!!slug.value;slug.addEventListener('input',()=>edited=true);title.addEventListener('input',()=>{if(!edited)slug.value=title.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');});}
async function optimize(file:File,width:number,quality:number){
 const bitmap=await createImageBitmap(file);if(bitmap.width*bitmap.height>50000000){bitmap.close();throw new Error('Image is too large. Choose a photo below 50 megapixels.');}
 const canvas=document.createElement('canvas');const ratio=Math.min(1,width/bitmap.width);canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not optimize photo')),'image/webp',quality));
}
document.querySelectorAll<HTMLFormElement>('form[data-media]').forEach(form=>form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector<HTMLButtonElement>('button[type=submit]')!,status=form.querySelector<HTMLElement>('.form-status')!;button.disabled=true;
 try{
  if(form.dataset.confirm&&!confirm(form.dataset.confirm))return;
  const data=new FormData(form),files=data.getAll('file').filter(v=>v instanceof File&&v.size) as File[];
  if(data.get('action')==='upload'&&!files.length)throw new Error('Choose a file');
  const uploads=files.length?files:[null];
  for(let i=0;i<uploads.length;i++){
   const file=uploads[i];const body=new FormData();for(const [k,v]of data.entries())if(k!=='file')body.append(k,v);
   status.textContent=file?`Preparing file ${i+1} of ${uploads.length}…`:'Saving…';
   if(file){if(file.size>10485760)throw new Error('Each file must be below 10 MB');
    if(file.type.startsWith('image/')){body.set('file',await optimize(file,1600,.84),'photo.webp');body.set('thumbnail',await optimize(file,640,.76),'thumbnail.webp');}
    else body.set('file',file);
   }
   const response=await fetch('/api/admin/media',{method:'POST',headers:csrfHeaders(),body});const result=await response.json() as {error?:string;message?:string;redirect?:string;reload?:boolean};if(!response.ok)throw new Error(result.error||'Unable to save');
  }
  location.reload();
 }catch(e){status.textContent=(e as Error).message;status.className='form-status error';}finally{button.disabled=false;}
}));

document.querySelectorAll<HTMLElement>('[data-array]').forEach(editor=>{
 editor.querySelector('[data-add-row]')?.addEventListener('click',()=>{const rows=editor.querySelector('[data-rows]')!;if(rows.children.length>=30)return;rows.appendChild(editor.querySelector('template')!.content.cloneNode(true));});
 editor.addEventListener('click',event=>{const button=(event.target as HTMLElement).closest('[data-remove-row]');if(button)button.closest('.row-editor')?.remove();});
});

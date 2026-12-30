/* Registro de originais e enquadramentos, compartilhado por todas as utilidades.
   As referências só são persistidas após confirmação da transação IndexedDB. */
(()=>{
'use strict';
const dbName='grimorio-gallery-db',store='images';
const keys=['grimorio-notes','grimorio-trash-notes','grimorio-archived-notes','grimorio-vinculos-data','grimorio-calendar','grimorio-folders','grimorio-trash-folders','grimorio-archived-folders','grimorio-recovery-items','grimorio-chronology'];
const draftKey='grimorio-chronology-draft-v1',noteDraftKey='grimorio-note-drafts-v1';
const originals=new Map(),sources=new Map(),views=new Map(),viewTokens=new Map();
let dbPromise;
const missingOriginals=new Set(),missingViews=new Map();
const missingLabel='Imagem indisponivel';
const refPattern=/grim-media-v1:([A-Za-z0-9_%.-]+)(?::([0-9.,-]+))?;/g;
const dataPattern=/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g;
function db(){if(!dbPromise)dbPromise=new Promise((res,rej)=>{const q=indexedDB.open(dbName,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(store))q.result.createObjectStore(store,{keyPath:'id'})};q.onsuccess=()=>{const d=q.result;d.onversionchange=()=>{d.close();dbPromise=null};res(d)};q.onerror=()=>rej(q.error);q.onblocked=()=>{const error=Error('Banco de imagens ocupado. Feche outras abas do Grimório e tente novamente.');error.code='IMAGE_DB_BLOCKED';rej(error)}}).catch(e=>{dbPromise=null;throw e});return dbPromise}
async function transaction(mode,action){const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(store,mode),s=tx.objectStore(store);let result;try{result=action(s)}catch(e){tx.abort();rej(e);return}tx.oncomplete=()=>res(result?.result);tx.onerror=()=>rej(tx.error||Error('Falha no armazenamento de imagens.'));tx.onabort=()=>rej(tx.error||Error('Operação de imagem interrompida.'))})}
function dataUrl(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>rej(r.error);r.readAsDataURL(blob)})}
function toBlob(src){const m=/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(src);if(!m)throw Error('Formato de imagem não compatível.');const str=atob(m[2]),bytes=new Uint8Array(str.length);for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);return new Blob([bytes],{type:m[1]})}
function token(id,crop){return 'grim-media-v1:'+encodeURIComponent(id)+(crop?':'+crop.join(','):'')+';'}
function remember(record,src){if(!record?.id||!src)return src;const id=String(record.id);originals.set(id,{src});sources.set(src,id);return src}
function describe(src){if(missingViews.has(src)){const v=missingViews.get(src);return {id:v.id,src,crop:v.crop,missing:true}}if(views.has(src)){const v=views.get(src);return {id:v.id,src:originals.get(v.id)?.src||src,crop:v.crop}}const id=sources.get(src);return id?{id,src:originals.get(id)?.src||src,crop:null}:{id:null,src,crop:null}}
async function matchingLegacyOriginal(blob,src){
 let after=null;
 while(true){
  const candidates=[];let more=false,last=null;
  await transaction('readonly',store=>{
   const req=store.openCursor(after===null?undefined:IDBKeyRange.lowerBound(after,true));
   req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;
    const row=cursor.value;last=cursor.key;
    if(row.blob?.size===blob.size&&!/^img-[a-f0-9]{64}$/.test(String(row.id)))candidates.push(row);
    if(candidates.length>=8){more=true;return}cursor.continue()
   }
  });
  for(const row of candidates){if(await dataUrl(row.blob)===src)return row}
  if(!more)return null;after=last
 }
}
async function register(src,name='Imagem',library=false){
 if(!src||typeof src!=='string')throw Error('Imagem inválida.');
 const known=describe(src);if(known.missing)throw Error('O original desta imagem não está disponível. Recupere-o antes de editar a imagem.');if(known.id){const row=await transaction('readonly',s=>s.get(known.id));if(row?.blob)return remember(row,known.src);src=known.src}
 if(!/^data:image\//.test(src))throw Error('Escolha um arquivo de imagem local.');
 const blob=toBlob(src),buffer=await blob.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),n=>n.toString(16).padStart(2,'0')).join(''),id='img-'+hash;
 const existing=await transaction('readonly',s=>s.get(id));if(existing?.blob){return remember(existing,await dataUrl(existing.blob))}const legacy=await matchingLegacyOriginal(blob,src);if(legacy)return remember(legacy,src);
 let width=0,height=0;try{const im=await createImageBitmap(blob);width=im.width;height=im.height;im.close()}catch(e){}
 const record={id,name,blob,width,height,size:blob.size,createdAt:Date.now(),modifiedAt:Date.now(),tags:[],assetOnly:!library};await transaction('readwrite',s=>s.put(record));return remember(record,src)
}
const QUALITY_KEY='grimorio-image-quality-v1';
function qualityMode(){const value=localStorage.getItem(QUALITY_KEY);return ['original','balanced','economic'].includes(value)?value:'original'}
function setQualityMode(value){if(!['original','balanced','economic'].includes(value))throw Error('Qualidade inválida');localStorage.setItem(QUALITY_KEY,value)}
async function optimizedBlob(blob,mode){
 if(mode==='original'||!['image/jpeg','image/png'].includes(blob.type))return blob;
 if(blob.type==='image/png'){const data=new DataView(await blob.arrayBuffer());for(let pos=8;pos+12<=data.byteLength;){const len=data.getUint32(pos),type=data.getUint32(pos+4);if(type===0x6163544c)return blob;if(type===0x49444154)break;if(len>data.byteLength-pos-12)return blob;pos+=len+12}}
 let bitmap;try{bitmap=await createImageBitmap(blob);const limit=mode==='economic'?1280:2560,scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',mode==='economic'?.78:.88));return result?.type==='image/webp'&&result.size<blob.size?result:blob}catch(_){return blob}finally{bitmap?.close()}
}
async function registerImport(src,name='Imagem',library=false){
 if(describe(src).id||qualityMode()==='original')return register(src,name,library);
 const blob=toBlob(src),optimized=await optimizedBlob(blob,qualityMode());
 return register(optimized===blob?src:await dataUrl(optimized),name,library)
}
async function storageReport(){
 const refs=storedRefs(),rows=[];let bytes=0,backupBytes=0,trashBytes=0,unlinkedBytes=0;
 await transaction('readonly',s=>{const req=s.openCursor();req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const r=cursor.value;if(r.blob){const size=r.blob.size,linked=refs.has(String(r.id));bytes+=size;if(r.deletedAt)trashBytes+=size;if(!linked)unlinkedBytes+=size;if(linked||!r.deletedAt&&!r.assetOnly)backupBytes+=4*Math.ceil(size/3)+500;rows.push({id:String(r.id),name:r.name||'Imagem',size,linked,deleted:!!r.deletedAt,assetOnly:!!r.assetOnly})}cursor.continue()}});
 let textBytes=0;for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith('grimorio-'))textBytes+=new Blob([localStorage.getItem(key)||'']).size}
 return {bytes,trashBytes,unlinkedBytes,backupEstimate:backupBytes+textBytes,rows:rows.sort((x,y)=>y.size-x.size)}
}
async function optimizedLibraryCopy(id,mode){
 if(!['balanced','economic'].includes(mode))throw Error('Escolha um nível de compressão');
 const row=await transaction('readonly',s=>s.get(id));
 if(!row?.blob||row.deletedAt||row.assetOnly||isReferenced(id))throw Error('Somente imagens da Biblioteca sem vínculo podem gerar uma cópia para economia.');
 const blob=await optimizedBlob(row.blob,mode);if(blob===row.blob)return {saved:false};
 const src=await register(await dataUrl(blob),(row.name||'Imagem')+' (otimizada)',true),newId=describe(src).id;
 if(newId===id)return {saved:false};
 const next=await transaction('readonly',s=>s.get(newId));if(next.assetOnly||next.deletedAt){const updated={...next,assetOnly:false,modifiedAt:Date.now()};delete updated.deletedAt;await transaction('readwrite',s=>s.put(updated));remember(updated,src)}
 return {saved:true,oldSize:row.blob.size,newSize:blob.size}
}
async function addLibrary(file){const original=await dataUrl(file),image=new Image();image.src=original;try{await image.decode()}catch(_){throw Error('Arquivo de imagem inválido ou não compatível.')}const src=await registerImport(original,String(file.name||'Imagem').replace(/\.[^.]+$/,'')||'Imagem',true),id=describe(src).id;let row=await transaction('readonly',s=>s.get(id));if(!row?.blob)throw Error('Imagem original indisponível.');if(row.assetOnly||row.deletedAt){row={...row,assetOnly:false,modifiedAt:Date.now()};delete row.deletedAt;await transaction('readwrite',s=>s.put(row));remember(row,src)}return id}
function metadata(record){return {name:record.name||'Imagem',favorite:!!record.favorite,tags:Array.isArray(record.tags)?record.tags.slice():[],assetOnly:!!record.assetOnly}}
function metaSignature(meta){return JSON.stringify(metadata(meta))}
function mergeMetaHistory(winner,loser){const seen=new Set([metaSignature(winner)]),versions=[...(winner.versions||[]),...(loser.versions||[])];if(metaSignature(winner)!==metaSignature(loser))versions.push({savedAt:Number(loser.modifiedAt)||0,image:metadata(loser)});return versions.filter(v=>v?.image).sort((a,b)=>(Number(b.savedAt)||0)-(Number(a.savedAt)||0)).filter(v=>{const key=metaSignature(v.image);if(seen.has(key))return false;seen.add(key);return true}).slice(0,10)}
async function updateMeta(id,changes){let row=await transaction('readonly',s=>s.get(id));if(!row?.blob)return false;const next={...row,...changes};if(metaSignature(next)!==metaSignature(row)){next.modifiedAt=Date.now();next.versions=mergeMetaHistory(next,row);await transaction('readwrite',s=>s.put(next));if(originals.has(id))remember(next,originals.get(id).src)}return true}
function cropView(src,rect){const d=describe(src);if(d.missing)throw Error('Recupere a imagem original antes de recortar.');if(!d.id)throw Error('Imagem original ainda não registrada.');const crop=rect.map(n=>Number(Number(n).toFixed(5)));if(crop.length!==6||crop.some(n=>!Number.isFinite(n))||crop[2]<=0||crop[3]<=0||crop[4]<=0||crop[5]<=0)throw Error('Enquadramento inválido.');return render(d.id,crop)}
function missingView(id,crop){
 const key=token(id,crop);
 // Distinct data URLs keep original identity, including the exact crop, through HTML editing.
 const width=crop?Math.max(1,Math.min(4096,Math.round(crop[2]))):320,height=crop?Math.max(1,Math.min(4096,Math.round(crop[3]))):200;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid meet"><desc>grimorio-missing:'+encodeURIComponent(key)+'</desc><rect width="320" height="200" rx="6" fill="#e4ded4"/><rect x="2" y="2" width="316" height="196" rx="5" fill="none" stroke="#b4a694" stroke-dasharray="6 4"/><path d="M130 58h60v48h-60z M130 99l18-18 13 13 10-10 19 22" fill="none" stroke="#806344" stroke-width="3" stroke-linejoin="round"/><circle cx="176" cy="72" r="4" fill="#806344"/><text x="160" y="135" font-family="sans-serif" font-size="14" text-anchor="middle" fill="#594b3e">'+missingLabel+'</text></svg>';
 const src='data:image/svg+xml;base64,'+btoa(svg);missingViews.set(src,{id,crop});return src;
}
function render(id,crop){if(crop&&(!Array.isArray(crop)||crop.length!==6||crop.some(n=>!Number.isFinite(n))||crop.slice(2).some(n=>n<=0)))throw Error('Enquadramento de imagem inválido.');const record=originals.get(id);if(!record){if(missingOriginals.has(id))return missingView(id,crop);throw Error('Imagem original indisponível: '+id);}if(!crop)return record.src;const t=token(id,crop);if(viewTokens.has(t))return viewTokens.get(t);const [x,y,w,h,iw,ih]=crop;const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="'+[x,y,w,h].join(' ')+'" width="'+Math.max(1,Math.round(w))+'" height="'+Math.max(1,Math.round(h))+'"><image width="'+iw+'" height="'+ih+'" href="'+record.src.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"/></svg>';const result='data:image/svg+xml;base64,'+btoa(svg);views.set(result,{id,crop});viewTokens.set(t,result);return result}
function mapValue(v,fn,packing=false){if(typeof v==='string')return fn(v);if(Array.isArray(v))return v.map(x=>mapValue(x,fn,packing));if(v&&typeof v==='object'){const out={};for(const k of Object.keys(v))Object.defineProperty(out,k,{value:mapValue(packing?packedField(v,k):v[k],fn,packing),enumerable:true,writable:true,configurable:true});return out}return v}
// Keep large note bodies and historical versions packed until they are opened.
// A note list only needs the first image, even for a grid with many crops.
const deferred=new WeakMap();
function lazyNotes(rows){
 if(!Array.isArray(rows))return unpack(rows);
 return rows.map(raw=>{
  if(!raw||typeof raw!=='object')return raw;
  const fields={...raw};delete fields.contentHtml;delete fields.versions;
  const note=unpack(fields);
  for(const key of ['contentHtml','versions']){
   if(!Object.hasOwn(raw,key))continue;
   const packed=raw[key];
   const set=value=>Object.defineProperty(note,key,{value,writable:true,enumerable:true,configurable:true});
   const get=()=>{const value=unpack(packed);set(value);return value};
   deferred.set(get,packed);
   Object.defineProperty(note,key,{get,set,enumerable:true,configurable:true})
  }
  return note
 })
}
function packedField(note,key){
 const get=Object.getOwnPropertyDescriptor(note,key)?.get;
 return get&&deferred.has(get)?deferred.get(get):note[key]
}
function pack(value){return mapValue(value,s=>{const replace=src=>{const d=describe(src);return d.id?token(d.id,d.crop):src};if(sources.has(s)||views.has(s)||missingViews.has(s))return replace(s);return s.includes('data:image/')?s.replace(dataPattern,replace):s},true)}
function unpack(value){return mapValue(value,s=>s.includes('grim-media-v1:')?s.replace(refPattern,(_,id,crop)=>render(decodeURIComponent(id),crop?crop.split(',').map(Number):null)):s)}
function idsIn(value){const result=new Set();JSON.stringify(value).replace(refPattern,(_,id)=>{result.add(decodeURIComponent(id));return _});return result}
function storedRefs(){const ids=new Set();for(const k of [...keys,draftKey,noteDraftKey]){const raw=localStorage.getItem(k)||'';raw.replace(refPattern,(_,id)=>{ids.add(decodeURIComponent(id));return _})}return ids}
function validateStoredCollections(){const rawLog=localStorage.getItem('grimorio-deletion-log');if(rawLog!==null){let log;try{log=JSON.parse(rawLog)}catch(_){throw Error('Registro de exclusões inválido.')}if(!log||typeof log!=='object'||Array.isArray(log))throw Error('Registro de exclusões inválido.')}for(const key of keys){const raw=localStorage.getItem(key);if(raw===null)continue;let value;try{value=JSON.parse(raw)}catch(e){throw Error('Dados locais inválidos: '+key)}if(key==='grimorio-vinculos-data'){if(!value||!Array.isArray(value.trees)||value.trashTrees!==undefined&&!Array.isArray(value.trashTrees))throw Error('Dados locais inválidos: '+key)}else if(!Array.isArray(value)||value.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('Dados locais inválidos: '+key)}}
async function preload(){
 validateStoredCollections();const ids=storedRefs();if(!ids.size)return;
 const wanted=[...ids];for(let start=0;start<wanted.length;start+=8){
  const batch=wanted.slice(start,start+8),requests=[];
  await transaction('readonly',s=>{for(const id of batch)requests.push(s.get(id))});
  // Two readers overlap I/O without decoding a whole library at once.
  for(let i=0;i<requests.length;i+=2)await Promise.all(requests.slice(i,i+2).map(async request=>{
   const row=request.result;if(row?.blob)remember(row,await dataUrl(row.blob))
  }))
  // Release references to the batch and allow the WebView to process pending UI work.
  if(start+8<wanted.length)await new Promise(resolve=>setTimeout(resolve,0));
 }
 missingOriginals.clear();for(const id of ids)if(!originals.has(id))missingOriginals.add(id);for(const key of [...keys,draftKey,noteDraftKey]){const raw=localStorage.getItem(key)||'';for(const m of raw.matchAll(refPattern)){if(!m[2])continue;const rect=m[2].split(',').map(Number);if(rect.length!==6||rect.some(n=>!Number.isFinite(n))||rect.slice(2).some(n=>n<=0))throw Error('Enquadramento de imagem inválido em '+key)}}
}
function missingReport(){const current=storedRefs();return [...missingOriginals].filter(id=>current.has(id)&&!originals.has(id)).map(id=>({id,locations:referenceLocations(id)}))}
function inlineSources(value){const result=new Set();mapValue(value,s=>{if(s.includes('data:image/'))for(const m of s.matchAll(dataPattern))result.add(m[0]);return s});return result}
async function migrateLegacy(){
 const snapshots=[];for(const key of [...keys,draftKey,noteDraftKey]){const raw=localStorage.getItem(key);if(!raw||!raw.includes('data:image/'))continue;try{snapshots.push([key,raw,JSON.parse(raw)])}catch(e){console.warn('Registro antigo mantido:',key)}}
 if(!snapshots.length)return;
 let rows;try{rows=await transaction('readonly',s=>s.getAll())}catch(e){console.warn('Migração de imagens adiada:',e);return}
 const wanted=new Set();for(const [, ,value] of snapshots)for(const src of inlineSources(value))wanted.add(src);
 // Match only identical files. Never guess the source of an older destructive crop.
 for(const row of rows.filter(r=>r.blob&&!r.deletedAt).sort((a,b)=>Number(a.assetOnly)-Number(b.assetOnly))){try{const src=await dataUrl(row.blob);if(wanted.has(src)&&!describe(src).id)remember(row,src)}catch(e){}}
 for(const src of wanted){if(describe(src).id)continue;try{await register(src,'Imagem recuperada')}catch(e){console.warn('Imagem antiga mantida no conteúdo:',e.message)}}
 for(const [key,raw,value] of snapshots){if(localStorage.getItem(key)!==raw)continue;try{const packed=JSON.stringify(pack(value));if(packed!==raw)localStorage.setItem(key,packed)}catch(e){console.warn('Registro antigo mantido:',key,e)}}
}
function referenceLocations(id){
 const wanted=String(id),out=[],seen=new Set();
 const add=(sourceLabel,title,place)=>{const key=[sourceLabel,title,place].join('\0');if(!seen.has(key)){seen.add(key);out.push({sourceLabel,title,place})}};
 const collections=[['grimorio-notes','Pergaminhos','Nota'],['grimorio-trash-notes','Lixeira','Nota excluída'],['grimorio-archived-notes','Arquivados','Nota arquivada'],['grimorio-calendar','Calendário','Marcador'],['grimorio-chronology','Cronologia','Timeline'],['grimorio-vinculos-data','Vínculos','Árvore'],['grimorio-recovery-items','Arquivados','Conteúdo recuperável'],['grimorio-folders','Pastas','Pasta'],['grimorio-trash-folders','Lixeira','Pasta excluída'],['grimorio-archived-folders','Arquivados','Pasta arquivada']];
 const contains=v=>idsIn(v).has(wanted);
 for(const [key,label,place] of collections){
  const raw=localStorage.getItem(key);if(!raw||!raw.includes('grim-media-v1:'))continue;
  const data=JSON.parse(raw),rows=key==='grimorio-vinculos-data'?[...(data.trees||[]),...(data.trashTrees||[]).map(t=>({...t,_galleryTrash:true}))]:data;
  for(const row of rows||[]){if(!contains(row))continue;const title=String(row.title||row.name||row.item?.title||row.item?.name||place),{versions,...live}=row;
   if(key==='grimorio-chronology'){if(row.photo&&contains(row.photo))add(label,title,row.deletedAt?'Capa na lixeira da Cronologia':'Capa da Timeline');for(const event of row.events||[])if(contains(event))add(label,title+' — '+(event.title||'Evento'),row.deletedAt?'Evento na lixeira da Cronologia':'Foto do evento');for(const v of versions||[])if(contains(v))add(label,title,'Versão anterior');continue}if(contains(live))add(label,title,row._galleryTrash?'Árvore excluída':place);
   for(const v of versions||[])if(contains(v))add(label,title,'Versão anterior');
  }
 }
 try{const draft=JSON.parse(localStorage.getItem(draftKey)||'null');if(draft?.timeline&&contains(draft.timeline))add('Cronologia',draft.timeline.title||'Sem título','Rascunho não salvo')}catch(e){console.warn('Não foi possível identificar o rascunho:',e.message)}
 try{const drafts=JSON.parse(localStorage.getItem(noteDraftKey)||'[]');for(const row of drafts)if(contains(row.note))add('Pergaminhos',row.note.title||'Sem título','Rascunho não salvo')}catch(e){console.warn('Não foi possível identificar rascunhos de notas:',e.message)}
 return out
}
function isReferenced(id){return storedRefs().has(String(id))}
async function exportAssets(data,onlyReferenced=false,unavailable=null){const refs=idsIn(data),rows=[],out=[];
 await transaction('readonly',s=>{const req=s.openCursor();req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const row=cursor.value,linked=refs.has(String(row.id));if(row.blob&&(linked||!onlyReferenced&&!row.deletedAt&&!row.assetOnly))rows.push(row);cursor.continue()}});
 for(let i=0;i<rows.length;i++){const row=rows[i];rows[i]=null;const {blob,deletedAt,...meta}=row;out.push({...meta,assetOnly:!!row.assetOnly||!!deletedAt,src:await dataUrl(blob)});if((i+1)%8===0)await new Promise(resolve=>setTimeout(resolve,0))}const included=new Set(out.map(x=>String(x.id)));for(const id of refs)if(!included.has(id)){if(Array.isArray(unavailable))unavailable.push(id);else throw Error('Imagem referenciada ausente no backup: '+id)}return out}
async function importAssets(records,data,commit=null,assetsOnly=false,allowedMissing=[]){
 if(!Array.isArray(records))throw Error('Lista de imagens inválida.');
 const incoming=new Map();for(const row of records){if(!row||typeof row.id!=='string'||!row.id||typeof row.src!=='string'||incoming.has(row.id))throw Error('Registro de imagem inválido ou duplicado.');const blob=toBlob(row.src);if(/^img-[0-9a-f]{64}$/.test(row.id)){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');if(row.id!=='img-'+hash)throw Error('O arquivo da imagem não corresponde ao seu identificador: '+row.id)}incoming.set(row.id,{...row,blob})}
 const existing=await transaction('readonly',s=>s.getAll()),byId=new Map(existing.map(x=>[String(x.id),x])),updates=new Map(),pending=new Map(),aliases=new Map(),bySource=new Map();
 // Prefer the existing permanent identity for byte-identical files; never merge different bytes.
 for(const row of existing.filter(r=>r.blob).sort((a,b)=>Number(!!a.deletedAt)-Number(!!b.deletedAt)||Number(!!a.assetOnly)-Number(!!b.assetOnly))){const src=await dataUrl(row.blob);if(!bySource.has(src))bySource.set(src,row)}
 for(const row of incoming.values()){
  let local=updates.get(row.id)||byId.get(row.id);if(local?.blob&&await dataUrl(local.blob)!==row.src)throw Error('Conflito de arquivo original: '+row.id);
  if(!local){const match=bySource.get(row.src);if(match){local=updates.get(match.id)||match;aliases.set(row.id,String(local.id))}}
  if(local?.blob&&assetsOnly){pending.set(String(local.id),[local,row.src]);continue}
  if(local?.blob){const newer=(Number(row.modifiedAt)||0)>(Number(local.modifiedAt)||0);const {src:unused,...remote}=row,winner=newer?remote:local,loser=newer?local:remote,record={...local,...winner,id:String(local.id),blob:local.blob,deletedAt:local.deletedAt,assetOnly:!!local.assetOnly&&!!remote.assetOnly,versions:mergeMetaHistory(winner,loser)};updates.set(record.id,record);pending.set(record.id,[record,row.src]);bySource.set(row.src,record)}
  else{const {src,...record}=row;delete record.deletedAt;updates.set(record.id,record);pending.set(record.id,[record,src]);bySource.set(src,record)}
 }
 const remapped=mapValue(data,s=>s.includes('grim-media-v1:')?s.replace(refPattern,(whole,id,crop)=>{const alias=aliases.get(decodeURIComponent(id));return alias?token(alias,crop?crop.split(',').map(Number):null):whole}):s);
 const absent=[],allowed=new Set(allowedMissing);for(const id of idsIn(remapped)){if(pending.has(id))continue;const local=byId.get(id);if(!local?.blob){if(allowed.has(id)){absent.push(id);continue}throw Error('O backup não contém a imagem '+id)}pending.set(id,[local,await dataUrl(local.blob)])}
 const oldOriginals=new Map(originals),oldSources=new Map(sources),oldViews=new Map(views),oldTokens=new Map(viewTokens),oldMissing=new Set(missingOriginals),oldMissingViews=new Map(missingViews);let applied=false;
 try{for(const id of absent)missingOriginals.add(id);for(const [row,src] of pending.values())remember(row,src);const prepared=commit?await commit(remapped,'prepare'):null;if(updates.size){await transaction('readwrite',s=>{for(const row of updates.values())s.put(row)});applied=true}if(commit)await commit(remapped,'commit',prepared);return remapped}
 catch(error){if(error.recoveryIncomplete)throw error;if(applied){try{await transaction('readwrite',s=>{for(const id of updates.keys()){const old=byId.get(id);if(old)s.put(old);else s.delete(id)}})}catch(e){console.error('Falha ao reverter imagens',e);throw Error('Falha ao reverter imagens. Preserve os backups e não limpe o armazenamento.')}}for(const [target,prior] of [[originals,oldOriginals],[sources,oldSources],[views,oldViews],[viewTokens,oldTokens],[missingViews,oldMissingViews]]){target.clear();for(const [k,v] of prior)target.set(k,v)}missingOriginals.clear();for(const id of oldMissing)missingOriginals.add(id);throw error}
}
async function inspectAssets(){
 const rows=[];
 await transaction('readonly',s=>{const req=s.openCursor();req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const r=cursor.value;rows.push({id:String(r.id),deletedAt:r.deletedAt||0,assetOnly:!!r.assetOnly});cursor.continue()}});
 return rows
}
async function restoreLibrary(id){const row=await transaction('readonly',s=>s.get(id));if(!row?.blob)throw Error('O original não está disponível.');const next={...row,assetOnly:false,modifiedAt:Date.now()};delete next.deletedAt;await transaction('readwrite',s=>s.put(next));remember(next,await dataUrl(next.blob));return true}
async function recoverMissingFiles(files){
 const missing=new Set(missingReport().map(r=>r.id));let recovered=0;const errors=[];
 // Only a matching SHA-256 or the explicitly identified original in a backup may be restored.
 const restore=async(id,src,meta={})=>{
  if(!missing.has(id))return;
  const blob=toBlob(src);
  if(/^img-[0-9a-f]{64}$/.test(id)){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');if(id!=='img-'+hash)throw Error('O original não corresponde ao identificador.')}
  const current=await transaction('readonly',s=>s.get(id));if(current?.blob){const stored=await dataUrl(current.blob);if(stored!==src)throw Error('Já existe um arquivo diferente com este identificador.');remember(current,stored)}
  else{const row={id,name:String(meta.name||'Imagem recuperada'),blob,width:Number(meta.width)||0,height:Number(meta.height)||0,size:blob.size,createdAt:Number(meta.createdAt)||Date.now(),modifiedAt:Date.now(),tags:Array.isArray(meta.tags)?meta.tags:[],assetOnly:true};await transaction('readwrite',s=>s.put(row));remember(row,src)}
  missing.delete(id);missingOriginals.delete(id);recovered++;
 };
 for(const file of files){try{if(file.type.startsWith('image/')||/\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(file.name)){const src=await dataUrl(file),blob=toBlob(src),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');await restore('img-'+hash,src,{name:file.name})}
 else{const json=JSON.parse(await file.text()),rows=Array.isArray(json.media)?json.media:Array.isArray(json.images)?json.images:null;if(!rows)throw Error('Arquivo sem lista de imagens reconhecida.');for(const row of rows){if(!row||!missing.has(row.id)||typeof row.src!=='string')continue;try{await restore(row.id,row.src,row)}catch(err){errors.push(String(err.message||err))}}}
 }catch(err){errors.push(String(err.message||err))}}
 return {recovered,remaining:missing.size,errors};
}
async function recoveryAssets(){const images=[];let error=null;const rows=await transaction('readonly',s=>s.getAll());for(const row of rows||[]){try{if(!row.blob)continue;const {blob,...meta}=row;images.push({...meta,src:await dataUrl(blob)})}catch(_){error='Alguns arquivos de imagem não puderam ser lidos.'}}return {images,error}}
function memorySummary(){return {originals:originals.size,crops:views.size,missing:missingOriginals.size,referenced:storedRefs().size}}
window.GrimorioMedia={lazyNotes,packedField,memorySummary,qualityMode,setQualityMode,registerImport,storageReport,optimizedLibraryCopy,missingReport,recoverMissingFiles,recoveryAssets,remember,register,inspectAssets,restoreLibrary,addLibrary,updateMeta,describe,cropView,pack,unpack,preload,migrateLegacy,isReferenced,referenceLocations,exportAssets,importAssets,idsIn,dataUrl};
})();
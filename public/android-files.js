/* Android-only backup transport. The web application's validation/merge remains authoritative. */
(() => {
'use strict';
const LIMIT=300*1024*1024, CHUNK=192*1024;
let cached=null, busy=false;
function isAndroid(){const cap=window.Capacitor;return !!cap&&(cap.getPlatform?.()==='android'||cap.platform==='android')}
function plugin(){
 const cap=window.Capacitor;
 if(!isAndroid())throw Error('A pasta do Android não está disponível neste navegador.');
 if(!cached)cached=cap.Plugins?.GrimorioFiles||(typeof cap.registerPlugin==='function'?cap.registerPlugin('GrimorioFiles'):null);
 if(!cached)throw Error('Integração de arquivos Android indisponível. Atualize o aplicativo.');
 return cached;
}
function encode(bytes){let value='';for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(value)}
function decode(text){const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes}
async function ensureFolder(api,output=false){
 const state=await api.folderStatus();if(state.authorized)return;
 if(!output)window.GrimorioPicker?.folderPending(true);
 try{
  const selected=await api.chooseFolder();
  if(!selected.authorized)throw Error('A autorização da pasta não foi concluída.')
 }finally{if(!output)window.GrimorioPicker?.folderPending(false)}
}
async function operation(fn){if(busy)throw Error('Já há uma operação de backup em andamento.');busy=true;try{return await fn(plugin())}finally{busy=false}}
async function chooseFolder(){return operation(api=>api.chooseFolder())}
async function saveBackup(blob,name,exportFile=false){
 if(!(blob instanceof Blob)||blob.size<=0||blob.size>LIMIT)throw Error('Backup inválido ou acima de 300 MB.');
 return operation(async api=>{
  const destination=exportFile?await window.GrimorioPicker?.destination(name):null;
  let session=null;
  try{
   if(!destination)await ensureFolder(api,exportFile);
   ({session}=await api.beginWrite({name,size:blob.size,export:exportFile,...(destination?{destination}:{})}));
   for(let i=0;i<blob.size;i+=CHUNK){const bytes=new Uint8Array(await blob.slice(i,i+CHUNK).arrayBuffer());await api.writeNext({session,data:encode(bytes)})}
   return await api.finishWrite({session});
  }finally{if(session)try{await api.cancel({session})}catch(_){}if(exportFile)window.GrimorioPicker?.release()}
 })
}
async function pickBackup(online=false,id=null,picked=null){
 return operation(async api=>{
  if(!online&&!picked)await ensureFolder(api);let session=null;
  try{
   const selected=await (picked?api.openPicked(picked):online?api.chooseOnlineBackup():id!==null?api.readBackup({id}):api.chooseBackup());session=selected.session;const chunks=[];let size=0;
   if(selected.size>LIMIT)throw Error('O backup ultrapassa 300 MB.');
   while(true){const part=await api.readNext({session});if(part.done)break;const bytes=decode(part.data);size+=bytes.length;if(size>LIMIT)throw Error('O backup ultrapassa 300 MB.');chunks.push(bytes)}
   if(!size)throw Error('O arquivo está vazio.');
   if(selected.size>=0&&selected.size!==size)throw Error('O arquivo está incompleto.');
   return new File(chunks,selected.name,{type:selected.mime||'application/json'});
  }finally{if(session)try{await api.cancel({session})}catch(_){}}
 })
}
async function savePdf(name,generate){
 const safe=String(name||'nota.pdf').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim();
 return operation(async api=>{
  const destination=await window.GrimorioPicker?.destination(safe);
  let session=null;
  try{
   if(!destination)await ensureFolder(api,true);
   ({session}=await api.beginPdf({name:safe,...(destination?{destination}:{})}));
   await generate({
    addFont:font=>api.addPdfFont({session,...font}),
    startPage:page=>api.startPdfPage({session,...page}),
    draw:ops=>api.drawPdf({session,ops}),
    endPage:()=>api.endPdfPage({session})
   });
   return await api.finishPdf({session});
  }finally{if(session)try{await api.cancel({session})}catch(_){}window.GrimorioPicker?.release()}
 })
}
async function download(blob,name){
 const safe=String(name||'arquivo').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim();
 if(isAndroid())return await saveBackup(blob,safe,true);
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safe;a.style.display='none';document.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}return null;
}
async function listBackups(){return operation(async api=>{await ensureFolder(api);return (await api.listBackups()).files||[]})}
async function deleteBackup(file){return operation(async api=>{await ensureFolder(api);return api.deleteBackup({id:file.id,name:file.name,modified:String(file.modified),size:String(file.size)})})}
window.GrimorioAndroidFiles={isAndroid,
 ready(){if(isAndroid())try{plugin().ready().catch(()=>{})}catch(_){}},
 readPicked:(key,image)=>pickBackup(false,null,{key,image}),chooseFolder,saveBackup,savePdf,download,pickBackup,pickOnlineBackup:()=>pickBackup(true),listBackups,readBackup:id=>pickBackup(false,id),deleteBackup};
})();

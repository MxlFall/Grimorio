// A single, portable project, without history, deleted records or gallery metadata.
window.GrimorioProjects=(()=>{
 'use strict';
 const formats={tree:'grimorio-arvore',timeline:'grimorio-timeline'};
 const media=()=>window.GrimorioMedia;
 function check(value){if(!value)throw Error('Projeto inválido ou incompleto.')}
 function validate(kind,project){
  check(project&&typeof project.id==='string'&&typeof project.title==='string'&&!project.versions&&!project.deletedAt&&!project.purgedAt);
  const image=src=>check(src==null||src===''||typeof src==='string'&&/^(?:grim-media-v1:[a-z0-9_%.-]+(?::[0-9.,-]+)?;|data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+)$/i.test(src));
  const id=s=>typeof s==='string'&&/^[a-z0-9_.:-]+$/i.test(s);
  image(project.photo);
  if(kind==='timeline'){
   window.GrimorioChronology.validate([project]);
   for(const item of [...project.branches,...project.events])check(id(item.id));
   for(const e of project.events)e.photos.forEach(image);
   return
  }
  check(kind==='tree'&&Array.isArray(project.people)&&Array.isArray(project.rels));
  const people=new Set(),rels=new Set();
  for(const p of project.people){
   check(p&&id(p.id)&&!people.has(p.id)&&typeof p.name==='string'&&[p.x,p.y].every(Number.isFinite));
   people.add(p.id);image(p.photo);
   if(p.gallery!=null){check(Array.isArray(p.gallery)&&p.gallery.length<=10);p.gallery.forEach(image)}
   for(const k of ['surname','note','information'])check(p[k]==null||typeof p[k]==='string')
  }
  for(const r of project.rels){
   check(r&&id(r.id)&&!rels.has(r.id)&&people.has(r.a)&&people.has(r.b)&&r.a!==r.b&&
    ['parent','adopted','spouse','bf','lover','friend','work','other','sibling','grandparent','uncle','cousin'].includes(r.type));
   rels.add(r.id);if(r.groupId)check(id(r.groupId))
  }
  if(project.families!=null)check(Array.isArray(project.families)&&project.families.every(f=>f&&id(f.id)&&typeof f.name==='string'))
 }
 async function build(kind,value){
  const {versions,deletedAt,purgedAt,...active}=value,project=media().pack(active);
  validate(kind,project);
  const assets=(await media().exportAssets(project,true)).map(({id,src})=>({id,src}));
  return {format:formats[kind],schemaVersion:1,project,media:assets,digest:await backupDigest(project,assets)}
 }
 async function send(kind,value){
  try{
   const file=new Blob([JSON.stringify(await build(kind,value))],{type:'application/json'});
   const saved=await GrimorioAndroidFiles.download(file,(value.title||'Projeto').slice(0,100)+'.'+formats[kind]+'.json');
   toast(saved?'Projeto salvo em '+saved.path:'Projeto exportado.',3500,'success')
  }catch(e){toast(e.message,4500,'error')}
 }
 async function receive(kind,file,commit){
  if(!file||file.size>300*1024*1024)throw Error('Selecione um JSON de até 300 MB.');
  let data;try{data=JSON.parse(await file.text())}catch{throw Error('Não foi possível ler o JSON.')}
  if(!data||data.format!==formats[kind]||data.schemaVersion!==1||!Array.isArray(data.media))throw Error('Escolha o JSON individual de '+(kind==='tree'?'uma árvore.':'uma timeline.'));
  const {project,media:assets}=data;
  check(data.digest===await backupDigest(project,assets));
  validate(kind,project);
  const ids=media().idsIn(project);
  check(ids.size===assets.length);
  const records=assets.map(({id,src})=>{
   check(ids.delete(id));
   return {id,src,assetOnly:true,name:'Imagem do projeto',tags:[],modifiedAt:0}
  });
  await media().importAssets(records,project,(raw,phase,prepared)=>{
   if(phase==='commit')return commit(prepared);
   const now=Date.now(),copy=media().unpack(raw);
   Object.assign(copy,{id:newPermanentId(kind),versions:[]},kind==='tree'?{createdAt:now,modifiedAt:now}:{created:now,modified:now});
   delete copy.syncId;validate(kind,{...copy,versions:undefined});return copy
  },true)
 }
 async function pick(kind,commit){
  try{const file=await GrimorioPicker.json(kind);if(!file)return;
   await receive(kind,file,commit);toast('Projeto importado como uma nova cópia.',3000,'success')
  }catch(e){toast(e.message,4500,'error')}
 }
 return {pick,send,build,receive}
})();

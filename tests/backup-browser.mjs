import {checkUpdate} from "./update-browser.mjs";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const root=resolve("dist/web"),mime={".html":"text/html;charset=utf-8",".js":"text/javascript;charset=utf-8",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".woff":"font/woff"};
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname==="/" ? "/index.html":new URL(req.url,"http://localhost").pathname));
  if(!path.startsWith(root+sep)||!(await stat(path)).isFile()){res.writeHead(404).end();return}
  res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream","Cache-Control":"no-store"});res.end(await readFile(path));
 }catch(_){res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
async function boot(page){
 await page.goto(origin,{waitUntil:"load"});
 await page.waitForFunction(()=>typeof buildLocalBackup==="function"&&!document.body.classList.contains("grim-booting"),{},{timeout:30000});
 assert.equal(await page.locator("#grimRecoveryDetail").count(),0);
}
async function session(fn){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 // Simulate packaged offline operation: only the bundled local resources may load.
 await context.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 try{const page=await context.newPage();await boot(page);return await fn(page)}finally{await context.close()}
}
async function restore(page,payload,title){
 await page.evaluate(payload=>importLocalBackupFile(new File([JSON.stringify(payload)],"auditoria.json",{type:"application/json"})),payload);
 await page.locator("#dialogYes").waitFor({state:"visible"});
 assert.equal(await page.locator("#dialogTitle").textContent(),"Mesclar backup?");
 await Promise.all([page.waitForNavigation({waitUntil:"load",timeout:30000}),page.locator("#dialogYes").click()]);
 await page.waitForFunction(()=>!!document.body&&!document.querySelector("#backupMergeOverlay")&&!document.body.classList.contains("grim-booting")&&typeof buildLocalBackup==="function",{},{timeout:30000});
 await page.waitForFunction(title=>JSON.parse(localStorage.getItem("grimorio-notes")||"[]").some(n=>n.title===title),title,{timeout:15000});
}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 await checkUpdate(session);
 const backups=await session(async page=>{
  const result=await page.evaluate(async()=>{
   const canvas=document.createElement("canvas");canvas.width=20;canvas.height=20;canvas.getContext("2d").fillRect(0,0,20,20);
   const image=await GrimorioMedia.register(canvas.toDataURL("image/png"),"Imagem sintética");
   createNewNote();document.querySelector("#noteEditTitle").value="Nota auditoria";
   writeEditorContent('<p>Texto <strong>preservado</strong></p><img src="'+image+'">');saveNoteEditing();
   const t=GrimorioChronology.test.demoTimeline();t.id="audit-trash-timeline";t.deletedAt=Date.now();
   localStorage.setItem("grimorio-chronology",JSON.stringify([t]));
   const draft=GrimorioChronology.test.demoTimeline();draft.id="audit-draft";
   localStorage.setItem("grimorio-chronology-draft-v1",JSON.stringify({timeline:draft,isNew:true,savedAt:Date.now(),baseModified:null}));
   localStorage.setItem("grimorio-vinculos-data",JSON.stringify({trees:[],trashTrees:[{id:"audit-trash-tree",title:"Lixeira",people:[],rels:[]}]}));
   const complete=await buildLocalBackup();await verifyBackupIntegrity(complete);
   const old=JSON.parse(JSON.stringify(complete));old.schemaVersion=5;delete old.data.missingMediaIds;delete old.data.chronologyDraft;delete old.data.calculatorState;old.integrity.digest=await backupDigest(old.data,old.media);
   const missing=JSON.parse(JSON.stringify(complete));const id=missing.media[0].id;missing.media=[];missing.data.missingMediaIds=[id];missing.integrity.digest=await backupDigest(missing.data,missing.media);
   const tampered=JSON.parse(JSON.stringify(complete));tampered.data.notes.find(n=>n.title==="Nota auditoria").title="Alterado";
   let rejected=false;try{await verifyBackupIntegrity(tampered)}catch(_){rejected=true}
   return {complete,old,missing,rejected,id};
  });
  assert.equal(result.complete.schemaVersion,6);assert.ok(result.rejected);
  assert.equal(result.complete.media.length,1);assert.equal(result.complete.data.missingMediaIds.length,0);
  assert.ok(!JSON.stringify(result.complete.data).includes("audit-trash-tree"));
  assert.ok(!JSON.stringify(result.complete.data).includes("audit-trash-timeline"));
  assert.equal(result.complete.data.chronologyDraft.timeline.id,"audit-draft");
  return result;
 });
 console.log("PASS: abertura offline, backup v6, integridade, exclusão de lixeiras e rascunho");
 // Verify the archive shortcut through real UI interactions on narrow and standard mobile viewports.
 await session(async page=>{
  for(const width of [320,390]){
   await page.setViewportSize({width,height:844});
   await page.locator("#menuButton").click();
   const archive=page.locator('.panel-bottom [data-action="Arquivados"]');
   await archive.waitFor({state:"visible"});
   const labels=await page.locator(".panel-bottom .bottom-action").evaluateAll(items=>items.map(x=>x.dataset.action));
   assert.deepEqual(labels,["Lixeira","Arquivados","Backup","Configurações","Utilidades"]);
   const bounds=await page.locator(".panel-bottom").evaluate(panel=>{const p=panel.getBoundingClientRect();return [...panel.querySelectorAll(".bottom-action")].map(b=>{const r=b.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1&&r.height>=44})});
   assert.ok(bounds.every(Boolean),"Atalhos devem caber no menu lateral");
   await archive.click();
   assert.equal(await page.locator("#sectionTitle").textContent(),"Arquivados");
   assert.equal(await page.evaluate(()=>archivedMode),true);
   assert.ok(await page.locator("#sidePanel").isHidden());
   await page.locator("#menuButton").click();
   await page.locator('.panel-bottom [data-action="Backup"]').click();
   assert.ok(await page.locator("#backupSections").isVisible());
   assert.equal(await page.locator('#backupSections [data-backup-action="archived"]').count(),0);
   assert.ok(await page.locator("#sidePanel").isHidden());
   await page.locator("#menuButton").click();
   await page.locator('.panel-bottom [data-action="Lixeira"]').click();
   assert.equal(await page.locator("#sectionTitle").textContent(),"Lixeira");
   assert.equal(await page.evaluate(()=>archivedMode),false);
   assert.ok(await page.locator("#backupSections").isHidden());
  }
 });
 console.log("PASS: atalhos Arquivados, Lixeira e Backup no menu lateral (320/390 px)");
 // Matrix/sheet regression: stable fields, retired repeat values and legacy photos.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const field=(id,value='',extra={})=>{const el=document.createElement('span');drawNoteField(el,{id,value,...extra});return el.outerHTML};
   const matrix={id:'audit-matrix',noteType:'matrix',title:'Matriz auditoria',created:1,modified:1,photos:[],contentHtml:'<p>Nome '+field('audit-name','Modelo')+'</p><p>Itens '+field('audit-item','',{repeatLimit:3})+'</p>'};
   const seed={id:'audit-sheet',noteType:'sheet',matrixId:permanentNoteIdentity(matrix),title:'Ficha auditoria',created:2,modified:2,versions:[]};
   let sheet=applySheetTemplate(matrix,seed,true);
   const initialBlank=sheetValues(sheet).fields.get('audit-name')==='';
   const root=noteTemplateBody(sheet);
   drawNoteField(root.querySelector('[data-field-id="audit-name"]'),{id:'audit-name',value:'Lúcia'});
   const base=root.querySelector('[data-field-id="audit-item"]');
   base.nextElementSibling.remove();sheetRepeatGroup(base,readNoteField(base),['Espada','Escudo','Mapa']);
   sheet={...sheet,contentHtml:root.innerHTML};
   const updated={...matrix,contentHtml:'<p>'+field('audit-new','Modelo novo')+'</p><p>'+field('audit-item','',{repeatLimit:1})+'</p><p>'+field('audit-name')+'</p>'};
   let next=syncMatrixSheets([updated,sheet])[1];
   const first=sheetValues(next),retired=next.retiredFieldRepeats.find(([id])=>id==='audit-item')?.[1];
   const restored=syncMatrixSheets([matrix,next])[1],back=sheetValues(restored);
   const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;canvas.getContext('2d').fillRect(0,0,2,2);
   const photo=canvas.toDataURL('image/png');
   const withPhoto=syncMatrixSheets([{...matrix,photos:[photo]},restored])[1];
   const withoutPhoto=syncMatrixSheets([matrix,withPhoto])[1];
   const unchanged=syncMatrixSheets([matrix,withoutPhoto])[1]===withoutPhoto;
   // Verify the actual persistent save and reopen path with a filled sheet.
   noteItems=[...noteItems,matrix,withoutPhoto];
   if(!persistAppData())throw Error('Não foi possível salvar a ficha de teste');
   return {initialBlank,name:first.fields.get('audit-name'),newField:first.fields.get('audit-new'),repeats:first.extras.repeats.get('audit-item'),retired,restored:back.extras.repeats.get('audit-item'),photoAdded:withPhoto.photos[0]===photo,photoRemoved:withoutPhoto.photos.length===0,unchanged,history:withoutPhoto.versions.length};
  });
  assert.equal(result.initialBlank,true);assert.equal(result.name,'Lúcia');assert.equal(result.newField,'');
  assert.deepEqual(result.repeats,['Espada']);assert.deepEqual(result.retired,['Escudo','Mapa']);assert.deepEqual(result.restored,['Espada','Escudo','Mapa']);
  assert.ok(result.photoAdded&&result.photoRemoved&&result.unchanged);assert.ok(result.history>0);
  await boot(page);
  const saved=await page.evaluate(()=>{const n=noteItems.find(n=>n.id==='audit-sheet');if(!n)return null;const v=sheetValues(n);return {name:v.fields.get('audit-name'),repeats:v.extras.repeats.get('audit-item'),photos:n.photos}});
  assert.deepEqual(saved,{name:'Lúcia',repeats:['Espada','Escudo','Mapa'],photos:[]});
 });
 console.log("PASS: matrizes e fichas, campos estáveis, repetições, imagens e persistência");
 // The note editor must preserve title formatting through undo/redo and keep protected elements intact.
 await session(async page=>{
  await page.evaluate(()=>{
   createNewNote();
   document.querySelector('#noteEditTitle').value='Editor auditoria';
   const field=document.createElement('span');drawNoteField(field,{id:'audit-numeric',kind:'number',limit:3,placeholder:'Número'});
   writeEditorContent('<p>Texto <strong>formatado</strong></p><p>'+field.outerHTML+'</p>');
   recordEditorHistory();
  });
  const initial=await page.evaluate(()=>({color:noteEditDraft.titleColor||'',font:noteEditDraft.titleFont||''}));
  await page.evaluate(()=>{applyTitleFormat('color','#123456');applyTitleFormat('font','Georgia')});
  await page.locator('[data-editor-history="undo"]').click();
  assert.deepEqual(await page.evaluate(()=>({color:noteEditDraft.titleColor||'',font:noteEditDraft.titleFont||'',css:document.querySelector('#noteEditTitle').style.color})),{color:'#123456',font:initial.font,css:'rgb(18, 52, 86)'});
  await page.locator('[data-editor-history="undo"]').click();
  assert.equal(await page.evaluate(()=>noteEditDraft.titleColor||''),initial.color);
  await page.locator('[data-editor-history="redo"]').click();
  await page.locator('[data-editor-history="redo"]').click();
  assert.equal(await page.evaluate(()=>document.querySelector('#noteEditTitle').style.fontFamily),'Georgia');
  const field=page.locator('#viewerNoteBody [data-field-id="audit-numeric"] .note-field-control');
  await field.fill('a12345');
  assert.equal(await field.inputValue(),'123');
  assert.equal(await field.getAttribute('inputmode'),'numeric');
  await page.evaluate(()=>document.querySelector('#viewerNoteBody [data-field-id="audit-numeric"]').remove());
  await page.waitForFunction(()=>!!document.querySelector('#viewerNoteBody [data-field-id="audit-numeric"]'));
  await page.evaluate(()=>saveNoteEditing());
  await boot(page);
  const saved=await page.evaluate(()=>{const n=noteItems.find(n=>n.title==='Editor auditoria');return n?{color:n.titleColor,font:n.titleFont,field:sheetValues(n).fields.get('audit-numeric'),formatted:noteTemplateBody(n).querySelector('strong')?.textContent}:null});
  assert.deepEqual(saved,{color:'#123456',font:'Georgia',field:'123',formatted:'formatado'});
 });
 console.log("PASS: editor de Pergaminhos, histórico de título, campo numérico e proteção de elementos");
 // Vínculos: historical dates and restoration of a previous tree without losing the current one.
 await session(async page=>{
  await page.evaluate(()=>{
   const person={id:'audit-person',familyId:'audit-family',name:'Lúcia',surname:'Teste',g:'F',bd:{y:2000,m:2,d:29},dd:{},dead:false,photo:'',gallery:[],note:'',x:0,y:0};
   const old={id:'audit-tree',title:'Árvore anterior',createdAt:1,people:[{...person,name:'Antiga'}],rels:[],families:[{id:'audit-family',name:'Família'}],activeFamilyId:'audit-family',view:{x:160,y:180,k:1,r:0},hide:{}};
   const tree={...old,title:'Árvore atual',modifiedAt:2,people:[person],versions:[{id:'audit-version',savedAt:1,tree:old}]};
   localStorage.setItem('grimorio-vinculos-data',JSON.stringify({trees:[tree],trashTrees:[]}));
  });
  await boot(page);
  await page.evaluate(()=>{setUtility('Utilidades');renderUtilities()});
  await page.locator('#utilityGrid .utility-tile').filter({hasText:'Vínculos'}).click();
  await page.locator('[data-tree-id="audit-tree"]').click();
  await page.locator('#vinculosUtility #bMore').click();
  await page.getByRole('button',{name:'Versões anteriores',exact:true}).click();
  await page.getByRole('button',{name:'Restaurar',exact:true}).click();
  await page.locator('#vinculosUtility #ov').getByRole('button',{name:'Restaurar',exact:true}).click();
  assert.equal(await page.locator('#vinculosUtility #ttl').inputValue(),'Árvore anterior');
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('grimorio-vinculos-data')).trees.find(t=>t.id==='audit-tree'));
  assert.equal(data.people[0].name,'Antiga');assert.equal(data.versions[0].tree.title,'Árvore atual');assert.equal(data.versions[0].tree.people[0].name,'Lúcia');
 });
 console.log("PASS: Vínculos, restauração de versão e preservação do histórico");
 // Complex branching, return connections, layout, and movement at the supported year limits.
 await session(async page=>{
  const result=await page.evaluate(()=>{
   const api=GrimorioChronology,helper=api.test,t=helper.advancedDemo(),clone=v=>JSON.parse(JSON.stringify(v)),reject=fn=>{try{fn();return false}catch(_){return true}};
   api.validate([t]);
   const plan=helper.layoutTimeline(t),lanes=plan.lanes.map(l=>l.lane.id);
   const cycle=clone(t);cycle.branches.find(b=>b.id==='real-a').parent='real-a1';
   const invalidReturn=clone(t);invalidReturn.branches.find(b=>b.id==='real-a1').end={year:176};
   const invalidEvent=clone(t);invalidEvent.events.find(e=>e.id==='r9').date={year:151};
   const timeline={...t,startYear:999990,endYear:999999,branches:[],events:[]};
   const period={id:'audit-period',title:'Período',lane:'main',kind:'period',date:{year:999990},end:{year:999995},note:'',photos:[]};
   const good=helper.movedEvent(timeline,period,{year:999994});
   const bad=helper.movedEvent(timeline,period,{year:999995});
   const branchPeriod={...period,lane:'real-a1',date:{year:132},end:{year:140}};
   const branchGood=helper.movedEvent(t,branchPeriod,{year:142});
   const branchBad=helper.movedEvent(t,branchPeriod,{year:143});
   const changed={...clone(t),title:'Timeline alterada',modified:t.modified+1};
   const merged=api.merge([t],[changed])[0];
   return {lanes,distinctY:new Set(plan.lanes.map(l=>l.y)).size,points:plan.lanes.reduce((n,l)=>n+l.points.length,0),events:t.events.length,
     cycle:reject(()=>api.validate([cycle])),invalidReturn:reject(()=>api.validate([invalidReturn])),invalidEvent:reject(()=>api.validate([invalidEvent])),
     good:good?.end.year,bad,branchGood:branchGood?.end.year,branchBad,history:merged.versions[0].timeline.title,original:t.title};
  });
  assert.equal(result.lanes.length,6);assert.equal(result.distinctY,6);assert.equal(result.points,result.events);
  assert.ok(result.cycle&&result.invalidReturn&&result.invalidEvent);
  assert.equal(result.good,999999);assert.equal(result.bad,null);
  assert.equal(result.branchGood,150);assert.equal(result.branchBad,null);
  assert.equal(result.history,result.original);
 });
 console.log("PASS: Cronologia, ramificações aninhadas, convergências, períodos e histórico");
 // Gallery: original bytes, linked Timeline covers, deduplication, missing originals, and read-only trash.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const media=GrimorioMedia,canvas=document.createElement('canvas');canvas.width=12;canvas.height=12;const ctx=canvas.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,12,12);
   const src=await media.register(canvas.toDataURL('image/png'),'Capa original'),id=media.describe(src).id;
   const timeline=GrimorioChronology.test.demoTimeline();timeline.id='audit-gallery-timeline';timeline.photo=src;timeline.events[0].photos=[src];
   const missing='img-'+'a'.repeat(64);timeline.events[1].photos=['grim-media-v1:'+missing+';'];
   localStorage.setItem('grimorio-chronology',JSON.stringify(media.pack([timeline])));await media.preload();
   const list=await PergaminhosGetGalleryImages(),cover=list.filter(x=>x.id===id);
   const file=new File([Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))],'Capa.png',{type:'image/png'});
   const first=await media.addLibrary(file),second=await media.addLibrary(file);
   let corrupt=false;try{await media.addLibrary(new File(['not an image'],'bad.png',{type:'image/png'}))}catch(_){corrupt=true}
   ctx.fillStyle='blue';ctx.fillRect(0,0,12,12);const trashSrc=canvas.toDataURL('image/png'),trashId=await media.addLibrary(new File([Uint8Array.from(atob(trashSrc.split(',')[1]),c=>c.charCodeAt(0))],'Lixeira.png',{type:'image/png'}));
   return {id,first,second,cover:cover.length,source:cover[0]?.src,original:src,labels:cover[0]?.sourceLabels,missingShown:list.some(x=>x.id===missing),protected:media.isReferenced(id),locations:media.referenceLocations(id).map(x=>x.place),corrupt,trashId};
  });
  assert.equal(result.first,result.id);assert.equal(result.second,result.id);assert.equal(result.cover,1);assert.equal(result.source,result.original);assert.ok(result.labels.includes('Cronologia'));assert.equal(result.missingShown,false);assert.ok(result.protected&&result.corrupt);assert.ok(result.locations.includes('Capa da Timeline')&&result.locations.includes('Foto do evento'));
  await page.evaluate(()=>{setUtility('Utilidades');renderUtilities()});
  await page.locator('#utilityGrid .utility-tile').filter({hasText:'Galeria'}).click();
  await page.locator('[data-folder="library"]').click();
  await page.locator('[data-open="'+result.trashId+'"]').click();
  await page.locator('[data-delete]').click();
  await page.locator('[data-delete-confirm]').click();
  await page.locator('[data-overlay]').waitFor({state:'hidden'});
  await page.evaluate(()=>PergaminhosGalleryBack());
  await page.locator('[data-folder="trash"]').click();
  await page.locator('[data-open="'+result.trashId+'"]').click();
  assert.equal(await page.locator('[data-favorite]').isDisabled(),true);
  assert.equal(await page.locator('[data-tag-save]').isDisabled(),true);
  await page.locator('[data-trash-restore]').click();
  await page.locator('[data-overlay]').waitFor({state:'hidden'});
  assert.ok((await page.evaluate(()=>GrimorioMedia.inspectAssets())).some(x=>x.id===result.trashId&&!x.deletedAt));
 });
 console.log("PASS: Galeria, capas, originais, deduplicação, proteção e lixeira");
 // Utilities: recurrence boundaries, calculator state restoration and dice table accounting.
 await session(async page=>{
  const results=await page.evaluate(()=>{
   const weekly={date:'9999-12-26',repeat:'week'},monthly={date:'2024-01-31',repeat:'month'},annual={date:'2024-02-29',repeat:'year'};
   let invalidDice=false;try{diceRandom(0)}catch(_){invalidDice=true}
   const rolls=[2,4,6,8,10,12,20].every(s=>Array.from({length:32},()=>diceRandom(s)).every(n=>Number.isInteger(n)&&n>=1&&n<=s));
   const evaluate=GrimorioCalculator.evaluate;
   return {weekly:calNextOccurrence(weekly,'9999-12-27'),monthly:calNextOccurrence(monthly,'2024-02-01'),annual:calNextOccurrence(annual,'2025-01-01'),invalidDate:calValidDate(20240101),leap:calValidDate('2100-02-29'),invalidDice,rolls,arithmetic:evaluate('2+3*4'),percent:evaluate('200+10%'),power:evaluate('2^3^2'),trig:evaluate('sin(30)')};
  });
  assert.deepEqual(results,{weekly:null,monthly:'2024-03-31',annual:'2028-02-29',invalidDate:false,leap:false,invalidDice:true,rolls:true,arithmetic:14,percent:220,power:512,trig:0.5});
  await page.evaluate(()=>{localStorage.setItem('grimorio-calculator-state',JSON.stringify({history:[],angle:'INVALID',memory:'bad',ans:null,scientific:true}));setUtility('Utilidades');renderUtilities()});
  await page.locator('#utilityGrid .utility-tile').filter({hasText:'Calculadora'}).click();
  assert.equal(await page.locator('[data-pro-calc="angle"]').textContent(),'DEG');
  for(const k of ['−','3','=','x²','='])await page.locator('[data-pro-calc="'+k+'"]').click();
  assert.equal(await page.locator('.pro-calc-result').textContent(),'9');
  await page.locator('[data-pro-calc="M+"]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('grimorio-calculator-state')).memory),9);
  await page.evaluate(()=>{setUtility('Utilidades');renderUtilities()});
  await page.locator('#utilityGrid .utility-tile').filter({hasText:'Dados'}).click();
  await page.locator('[data-dice="2"]').click();
  for(let i=0;i<19;i++)await page.locator('[data-dice="6"]').click();
  assert.equal(await page.locator('.rolled-die').count(),20);
  assert.equal(await page.locator('[data-dice="6"]').isDisabled(),true);
  const total=await page.evaluate(()=>Array.from(document.querySelectorAll('.rolled-die')).reduce((s,d)=>s+Number(d.dataset.value),0));
  assert.equal(Number(await page.locator('#diceTotal strong').textContent()),total);
  await page.locator('#diceRemove').click();await page.locator('.rolled-die').first().click();
  assert.equal(await page.locator('.rolled-die').count(),19);
  assert.equal(Number(await page.locator('#diceTotal strong').textContent()),total);
  assert.equal(await page.locator('[data-dice="6"]').isDisabled(),false);
 });
 console.log("PASS: Calendário, Calculadora e Dados, recorrência, estado local e limites");
 // Settings and shell: malformed preferences, live translations, contrast and canceled shortcuts.
 await session(async page=>{
  await page.evaluate(()=>{localStorage.setItem('grimorio-app-settings','null');localStorage.setItem('grimorio-editor-defaults','[]')});
  await boot(page);
  const prefs=await page.evaluate(()=>({theme:appSettings.theme,language:appSettings.language,font:defaultNoteSettings.font,size:defaultNoteSettings.size}));
  assert.deepEqual(prefs,{theme:'light',language:'pt',font:'Source Sans 3',size:16});
  const result=await page.evaluate(()=>{
   const host=document.createElement('div'),label=document.createTextNode('Salvar'),button=document.createElement('button');
   button.setAttribute('aria-label','Salvar');host.append(label,button);document.body.append(host);
   appSettings.language='en';applyLanguage();const first=[label.nodeValue,button.getAttribute('aria-label')];
   label.nodeValue='Voltar';button.setAttribute('aria-label','Voltar');applyLanguage();const second=[label.nodeValue,button.getAttribute('aria-label')];
   appSettings.language='pt';applyLanguage();const reverted=[label.nodeValue,button.getAttribute('aria-label')];host.remove();
   let contrast=true;
   for(const theme of ['light','dark','parchment','graphite','ocean','forest','auto'])for(const background of ['','#ffffff','#000000','#808080']){Object.assign(appSettings,{theme,background,accent:'#777777'});applyAppAppearance();const style=document.body.style;for(const key of ['--paper','--paper-light','--paper-deep','--accent-soft'])contrast=contrast&&themeContrast(style.getPropertyValue('--ink'),style.getPropertyValue(key))>=4.5}
   selectedSlot=1;setUtility('Pergaminhos');return {first,second,reverted,contrast,slot:selectedSlot};
  });
  assert.deepEqual(result,{first:['Save','Save'],second:['Back','Back'],reverted:['Voltar','Voltar'],contrast:true,slot:null});
  await page.evaluate(()=>{Object.assign(appSettings,{theme:'light',background:'',accent:''});applyAppAppearance();openSettings()});
  await page.locator('[data-settings-group="editor"] .settings-group-toggle').click();
  await page.locator('[data-settings-expand="font"]').click();
  await page.locator('[data-font-category="MODERNA"]').click();
  await page.locator('[data-setting-value="font:Roboto"]').click();
  assert.equal(await page.locator('[data-setting-value="font:Inter"]').isVisible(),true);
  await page.locator('[data-editor-apply="font"]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('grimorio-editor-defaults')).font),'Roboto');
  await boot(page);
  assert.equal(await page.evaluate(()=>defaultNoteSettings.font),'Roboto');
 });
 console.log("PASS: configurações, contraste, idiomas, fontes e atalhos");

 // 0.9.0: computed interface colors across all six presets, without recoloring note content.
 await session(async page=>{
  const audit=await page.evaluate(()=>{
   const host=document.createElement('div');host.style.cssText='position:absolute;left:-10000px;top:0';
   host.innerHTML='<div class="editor-fixed-bar"><button class="is-current">Ativo</button><button disabled>Inativo</button></div><div class="selection-bar"><button>Seleção</button></div><div class="dialog"><button class="quiet-button">Cancelar</button><button class="primary-button">Confirmar</button><input placeholder="Nome"></div><div class="calculator-keys"><button class="calc-equals">=</button></div><div class="vinculos-utility"><button class="vinculos-search-result">Pessoa</button><button class="date-picker-option selected">Dia</button></div><div class="note-element-card"><button data-element-cancel>Cancelar</button></div><div class="note-body-editable"><span style="color:#123456;background:#fedcba">Conteúdo</span></div>';
   document.body.append(host);
   const failures=[],themes=['light','dark','parchment','graphite','ocean','forest'];
   const rgb=value=>{const x=value.match(/[0-9.]+/g);return x?'#'+x.slice(0,3).map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join(''):value};
   for(const theme of themes){
    Object.assign(appSettings,{theme,background:'',accent:''});applyAppAppearance();
    const body=getComputedStyle(document.body),token=k=>body.getPropertyValue(k).trim();
    const check=(selector,property,key)=>{const actual=rgb(getComputedStyle(host.querySelector(selector))[property]);if(actual!==token(key).toLowerCase())failures.push([theme,selector,property,actual,token(key)])};
    check('.editor-fixed-bar','backgroundColor','--chrome-bg');
    check('.editor-fixed-bar .is-current','backgroundColor','--accent');
    check('.editor-fixed-bar .is-current','color','--on-accent');
    check('.selection-bar','backgroundColor','--paper-light');
    check('.selection-bar button','color','--ink');
    check('.selection-bar','color','--ink');
    const realBar=getComputedStyle(document.querySelector('#selectionBar'));
    if(rgb(realBar.backgroundColor)!==token('--paper-light'))failures.push([theme,'#selectionBar','backgroundColor',rgb(realBar.backgroundColor),token('--paper-light')]);
    if(rgb(realBar.color)!==token('--ink'))failures.push([theme,'#selectionBar','color',rgb(realBar.color),token('--ink')]);
    check('.dialog','backgroundColor','--paper-light');
    check('.dialog .primary-button','color','--on-accent');
    check('.calculator-keys .calc-equals','color','--on-accent');
    check('.vinculos-search-result','backgroundColor','--paper-light');
    check('.date-picker-option.selected','backgroundColor','--accent-soft');
    for(const [fg,bg] of [['--ink','--paper-light'],['--on-accent','--accent'],['--on-danger','--danger'],['--chrome-ink','--chrome-bg']])if(themeContrast(token(fg),token(bg))<4.5)failures.push([theme,fg,bg,'contrast']);
    if(getComputedStyle(host.querySelector('.editor-fixed-bar button:disabled')).opacity!=='0.45')failures.push([theme,'disabled']);
    const content=getComputedStyle(host.querySelector('.note-body-editable span'));
    if(content.color!=='rgb(18, 52, 86)'||content.backgroundColor!=='rgb(254, 220, 186)')failures.push([theme,'note content']);
   }
   host.remove();return failures;
  });
  assert.deepEqual(audit,[]);
 });
 console.log("PASS: 0.9.0 — interface adaptável nos seis temas");

 // 0.9.0: actual note creation, editing, saving, re-opening, history and export across six themes.
 await session(async page=>{
  const audit=await page.evaluate(async()=>{
   const failures=[],themes={light:'#f9f6f2',dark:'#908f8d',parchment:'#f8f6f2',graphite:'#949597',ocean:'#8b969c',forest:'#8f9894'};
   const viewer=document.querySelector('#noteViewer'),body=document.querySelector('#viewerNoteBody');
   const check=(condition,label)=>{if(!condition)failures.push(label)};
   const hex=(el,prop)=>themeColor(getComputedStyle(el)[prop],'');
   for(const [theme,paper] of Object.entries(themes)){
    Object.assign(appSettings,{theme,background:'',accent:''});applyAppAppearance();
    setUtility('Pergaminhos');createNewNote();
    document.querySelector('#noteEditTitle').value='Papel '+theme;
    writeEditorContent('<p><span style="color:#123456">Texto preservado</span></p>');
    check(hex(viewer,'backgroundColor')===paper,theme+' edit paper');
    check(themeContrast(hex(body,'color'),paper)>=4.5,theme+' edit contrast');
    check(noteEditDraft.defaultBackground==='',theme+' dynamic default');
    saveNoteEditing();
    const n=noteItems.find(n=>n.title==='Papel '+theme);
    check(!!n,theme+' save');
    if(!n){discardNoteEditing(false);continue}
    check(n.defaultBackground==='',theme+' stored color unchanged');
    check(hex(viewer,'backgroundColor')===paper,theme+' view paper');
    check(hex(body.querySelector('span'),'color')==='#123456',theme+' explicit span');
    closeNoteViewer();openNoteViewer(n.id);
    check(hex(viewer,'backgroundColor')===paper,theme+' reopen');
    const doc=await GrimorioRichExport.test.prepare({...n,id:'non-visible-'+theme});
    check(themeColor(doc.paper.style.backgroundColor,'')===paper,theme+' export paper');
    closeNoteViewer();
   }
   Object.assign(appSettings,{theme:'ocean',background:'#204060',accent:''});applyAppAppearance();
   check(noteDefaultPaper({})==='#90a0b0','custom app background');
   check(noteDefaultPaper({defaultBackground:'#123456'})==='#123456','explicit note paper');
   check(noteDefaultInk({defaultBackground:'#123456'})==='#ffffff','automatic ink on dark custom paper');
   createNewNote();document.querySelector('#noteEditTitle').value='Papel personalizado';writeEditorContent('<p>Teste</p>');
   noteEditDraft.defaultBackground='#123456';noteEditDraft.defaultFontColor='#abcdef';applyNoteTitleSurface(noteEditDraft);
   check(hex(viewer,'backgroundColor')==='#123456'&&hex(body,'color')==='#abcdef','custom note edit');
   saveNoteEditing();const custom=noteItems.find(n=>n.title==='Papel personalizado');
   check(custom.defaultBackground==='#123456'&&custom.defaultFontColor==='#abcdef','custom note persisted');
   check(hex(viewer,'backgroundColor')==='#123456'&&hex(body,'color')==='#abcdef','custom note view');
   return failures;
  });
  assert.deepEqual(audit,[]);
  await boot(page);
  const persisted=await page.evaluate(()=>{const n=noteItems.find(n=>n.title==='Papel personalizado');openNoteViewer(n.id);return [n.defaultBackground,n.defaultFontColor,themeColor(getComputedStyle(document.querySelector('#noteViewer')).backgroundColor,''),themeColor(getComputedStyle(document.querySelector('#viewerNoteBody')).color,'')]});
  assert.deepEqual(persisted,['#123456','#abcdef','#123456','#abcdef']);
 });
 console.log("PASS: 0.9.0 — papel das notas, contraste, edição, persistência e exportação nos seis temas");
 // Interface: graphite persistence, note title contrast, selection and dedicated backup.
 await session(async page=>{
  await page.evaluate(()=>openSettings());
  assert.equal(await page.locator('#optionsButton').isVisible(),false);
  await page.locator('[data-settings-group="appearance"] .settings-group-toggle').click();
  await page.locator('[data-appearance-expand="theme"]').click();
  await page.locator('[data-setting-value="theme:graphite"]').click();
  assert.equal(await page.evaluate(()=>appSettings.theme),'graphite');
  await boot(page);
  assert.equal(await page.evaluate(()=>appSettings.theme),'graphite');
  await page.evaluate(()=>{createNewNote();document.querySelector('#noteEditTitle').value='Interface teste';writeEditorContent('<p>Teste</p>');noteEditDraft.defaultBackground='#aaaaaa';saveNoteEditing();const n=noteItems.find(n=>n.title==='Interface teste');n.pinned=true;n.favorite=true;persistAppData();openNoteViewer(n.id)});
  const colors=await page.evaluate(()=>{const v=document.querySelector('#noteViewer'),s=getComputedStyle(v);return [s.getPropertyValue('--note-title-bg').trim(),s.getPropertyValue('--note-title-ink').trim(),getComputedStyle(document.querySelector('[data-viewer-action="favorite"] svg')).fill]});
  assert.equal(colors[0],'#949494');assert.equal(colors[1],'#000000');assert.equal(colors[2],'rgb(255, 255, 255)');
  await page.evaluate(()=>{closeNoteViewer();setUtility('Pergaminhos')});
  assert.equal(await page.locator('#selectionBar').isVisible(),false);
  await page.locator('#optionsButton').click();
  await page.locator('#optionsPopover [data-action="select"]').click();
  assert.equal(await page.locator('#selectionBar [data-selection="move"]').isDisabled(),true);
  await page.locator('#selectionBar [data-selection="all"]').click();
  assert.equal(await page.locator('#selectionBar [data-selection="move"]').isDisabled(),false);
  await page.locator('#selectionBar [data-selection="cancel"]').click();
  await page.evaluate(()=>setUtility('Backup'));
  assert.equal(await page.locator('#backupSections').isVisible(),true);
  assert.equal(await page.locator('#optionsButton').isVisible(),false);
  assert.equal(await page.locator('#backupSections [data-backup-action="export"]').isVisible(),true);
  assert.equal(await page.locator('#backupSections [data-backup-action="import-other"]').isVisible(),true);
  assert.equal(await page.locator('#driveBackupAccordion [data-drive-action="import-existing"]').count(),0);
  await page.evaluate(()=>setUtility('Pergaminhos'));
  assert.equal(await page.locator('#backupSections').isVisible(),false);
 });
 console.log("PASS: Grafite, título adaptável, seleção e tela de backup");
 // Bounded image preload and picker: original bytes, order and crop identity.
 await session(async page=>{
  const fixture=await page.evaluate(async()=>{
   const media=GrimorioMedia,c=document.createElement('canvas');c.width=16;c.height=16;const ctx=c.getContext('2d'),sources=[];
   for(let i=0;i<19;i++){ctx.fillStyle='rgb('+i+',40,90)';ctx.fillRect(0,0,16,16);const src=c.toDataURL('image/png');const file=new File([Uint8Array.from(atob(src.split(',')[1]),v=>v.charCodeAt(0))],'Imagem '+i+'.png',{type:'image/png'});await media.addLibrary(file);sources.push(src)}
   const note={id:'perf-media-note',title:'Imagens',contentHtml:'<p>Teste</p>'+sources.map(src=>'<img src="'+src+'">').join(''),created:1,modified:1,photos:[]};
   const crop=media.cropView(sources[0],[0,0,8,8,16,16]);note.photos.push(crop);
   const packed=media.pack([note]);localStorage.setItem('grimorio-notes',JSON.stringify(packed));return {sources,packed,crop:media.describe(crop).crop};
  });
  await boot(page);
  const result=await page.evaluate(async()=>{
   const n=noteItems.find(n=>n.id==='perf-media-note'),m=GrimorioMedia,images=await PergaminhosGetGalleryImages(),doc=new DOMParser().parseFromString(n.contentHtml,'text/html');
   return {sources:[...doc.querySelectorAll('img')].map(x=>x.src),crop:m.describe(n.photos[0]).crop,ids:new Set(images.map(x=>x.id)).size,packed:m.pack([n])[0].photos[0],missing:m.missingReport().length};
  });
  assert.deepEqual(result.sources,fixture.sources);assert.deepEqual(result.crop,fixture.crop);assert.equal(result.ids,19);assert.equal(result.packed,fixture.packed[0].photos[0]);assert.equal(result.missing,0);
  await page.evaluate(()=>createNewNote());
  assert.equal(await page.evaluate(()=>GrimorioCanAutoBackup()),false);
 });
 console.log("PASS: carregamento em lotes, imagens originais, recortes e proteção durante edição");
 // Repeated list operations preserve covers, search semantics and original backup data.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const m=GrimorioMedia,canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;
   const ctx=canvas.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,8,8);
   const first=await m.register(canvas.toDataURL(),'Referenced');
   ctx.fillStyle='blue';ctx.fillRect(0,0,8,8);
   const second=await m.register(canvas.toDataURL(),'Unreferenced');
   const note={title:'Árvore',content:'Texto de teste',tags:['Fantasia'],contentHtml:'<img src="'+first+'">',photos:[second]};
   const initial=noteCoverSource(note),same=noteCoverSource(note);
   note.contentHtml='<p>Sem imagem</p>';const fallback=noteCoverSource(note);
   note.photos=[first];const updated=noteCoverSource(note);
   const search=[matchesNoteSearch(note,'arvore','title'),matchesNoteSearch(note,'teste','content'),matchesNoteSearch(note,'#fantasia','title'),matchesNoteSearch(note,'teste','title')];
   const assets=await m.exportAssets(m.pack({photo:first}),true),metadata=await m.inspectAssets();
   return {covers:[initial===first,same===first,fallback===second,updated===first],search,exported:assets.length,original:assets[0]?.src===first,metadata:metadata.length,stats:GrimorioThumbnailStats()};
  });
  assert.deepEqual(result.covers,[true,true,true,true]);assert.deepEqual(result.search,[true,true,true,false]);
  assert.equal(result.exported,1);assert.equal(result.original,true);assert.equal(result.metadata,2);assert.equal(result.stats.pending,0);assert.equal(result.stats.decoding,0);
  // Sustained changes must not indefinitely postpone a recoverable draft.
  await page.evaluate(()=>{createNewNote();document.querySelector('#noteEditTitle').value='Digitação contínua';writeEditorContent('<p>Texto protegido</p>');scheduleNoteDraft()});
  for(let i=0;i<12;i++){await page.waitForTimeout(450);await page.evaluate(()=>scheduleNoteDraft())}
  const recovered=await page.evaluate(()=>readNoteDrafts().some(r=>r.note.title==='Digitação contínua'));
  assert.equal(recovered,true);
 });
 console.log("PASS: capas, busca, exportação seletiva, fila de miniaturas e rascunho durante digitação contínua");
 // Roulette: exhaustive probability intervals and persistence through backup.
 await session(async page=>{
  const counts=await page.evaluate(()=>{const api=GrimorioRoulette.test,blocks=[{weight:1234},{weight:1},{weight:8765}],counts=[0,0,0];for(let i=0;i<10000;i++)counts[api.select(blocks,i).index]++;return {counts,units:[api.units('12,34'),api.units('0.01'),api.units('1.001')]};});
  assert.deepEqual(counts,{counts:[1234,1,8765],units:[1234,1,null]});
  await page.evaluate(()=>{setUtility('Utilidades');renderUtilities()});
  await page.locator('#utilityGrid .utility-tile').filter({hasText:'Roleta'}).click();
  await page.locator('[data-r-action="edit"]').click();
  await page.locator('[data-r-name]').fill('Roleta teste');
  await page.locator('[data-r-text="0"]').fill('A');
  await page.locator('[data-r-text="1"]').fill('B');
  await page.locator('[data-r-weight="0"]').fill('20');
  assert.equal(await page.locator('[data-r-action="save"]').isDisabled(),true);
  await page.locator('[data-r-weight="1"]').fill('100');
  assert.equal(await page.locator('[data-r-weight="1"]').inputValue(),'80');
  await page.locator('[data-r-action="add"]').click();
  assert.equal(await page.locator('[data-r-weight="2"]').inputValue(),'0');
  await page.locator('[data-r-weight="2"]').fill('30');
  assert.equal(await page.locator('[data-r-weight="2"]').inputValue(),'0');
  assert.equal(await page.locator('[data-r-action="save"]').isDisabled(),true);
  await page.locator('[data-r-remove="2"]').click();
  await page.locator('[data-r-color="0"]').click();
  assert.equal(await page.locator('[data-r-swatch]').count(),120);
  const color=await page.locator('[data-r-swatch]').first().getAttribute('data-r-swatch');
  await page.locator('[data-r-swatch]').first().click();
  assert.equal(await page.locator('.roulette-palette').count(),0);
  await page.locator('[data-r-action="save"]').click();
  await page.locator('[data-r-action="spin"]').click();
  assert.equal(await page.locator('[data-r-action="spin"]').isDisabled(),true);
  await page.waitForFunction(()=>['A','B'].includes(document.querySelector('.roulette-result strong')?.textContent));
  await page.locator('#optionsButton').click();
  await page.locator('[data-roulette-menu="library"]').click();
  assert.equal(await page.locator('.roulette-tile').count(),1);
  assert.equal(await page.locator('.roulette-library [data-r-action="game"]').count(),0);
  await page.locator('.roulette-tile').click();
  await page.locator('[data-r-action="use"]').click();
  const backup=await page.evaluate(async()=>{const b=await buildLocalBackup();await verifyBackupIntegrity(b);const rows=b.data.roulettes;const merged=GrimorioRoulette.merge([{...rows[0],modified:rows[0].modified+1,deleted:true}],rows);return {rows,deleted:merged[0].deleted}});
  assert.equal(backup.rows[0].name,'Roleta teste');assert.equal(backup.rows[0].blocks[0].color,color);assert.deepEqual(backup.rows[0].blocks.map(b=>b.weight),[2000,8000]);assert.equal(backup.deleted,true);
  await boot(page);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('grimorio-roulettes'))[0].name),'Roleta teste');
 });
 console.log("PASS: Roleta, chances exatas, animação, biblioteca e backup");
 // Selection, quality and calendar schedule regression coverage.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const media=GrimorioMedia,body=document.getElementById('viewerNoteBody');body.contentEditable='false';body.textContent='Texto para copiar';const event=new Event('selectstart',{bubbles:true,cancelable:true});body.dispatchEvent(event);
   const menuEvent=new Event('selectstart',{bubbles:true,cancelable:true});document.getElementById('menuButton').dispatchEvent(menuEvent);
   const canvas=document.createElement('canvas');canvas.width=1700;canvas.height=1000;const ctx=canvas.getContext('2d');ctx.fillStyle='#a22';ctx.fillRect(0,0,1700,1000);const src=canvas.toDataURL('image/png');
   const original=await media.registerImport(src,'Original');media.setQualityMode('economic');const compressed=await media.registerImport(canvas.toDataURL('image/jpeg',.98),'Reduzida');const im=new Image();im.src=compressed;await im.decode();const crop=media.cropView(compressed,[0,0,500,500,1700,1000]);const stats=await media.storageReport();
   const now=new Date(2026,11,2,10).getTime(),due=GrimorioDriveSchedule.slotAfter(now,'03:00'),next=GrimorioDriveSchedule.slotAfter(new Date(2026,11,5,12).getTime(),'03:00',1,due);
   return {select:!event.defaultPrevented,blocked:menuEvent.defaultPrevented,original:original===src,width:im.naturalWidth,crop:media.describe(crop).crop,bytes:stats.bytes,day:new Date(due).getDate(),next:new Date(next).getDate()};
  });
  assert.equal(result.select,true);assert.equal(result.blocked,true);assert.equal(result.original,true);assert.ok(result.width<=1280);assert.equal(result.crop.length,6);assert.ok(result.bytes>0);assert.equal(result.day,3);assert.equal(result.next,6);
 });
 console.log("PASS: seleção somente leitura, importação original/econômica, recorte, armazenamento e horário");
 // Real time picker: no input, complete valid choices, cancel, persistence and strict boundary validation.
 await session(async page=>{
  await page.evaluate(()=>{setUtility('Backup');const p=document.querySelector('#driveAutoSettings');p.classList.remove('hidden');for(let x=p;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true});
  const open=page.locator('#driveAutoTimeOpen'),panel=page.locator('#driveAutoTimePicker');
  await open.click();assert.equal(await panel.locator('input').count(),0);
  assert.equal(await panel.locator('#driveAutoHour button').count(),24);assert.equal(await panel.locator('#driveAutoMinute button').count(),60);
  await panel.locator('#driveAutoHour button[data-time-value="23"]').click();await panel.locator('#driveAutoMinute button[data-time-value="59"]').click();
  await panel.locator('#driveAutoTimeCancel').click();assert.equal(await page.locator('#driveAutoTimeLabel').textContent(),'03:00');
  await open.click();await panel.locator('#driveAutoHour button[data-time-value="23"]').click();await panel.locator('#driveAutoMinute button[data-time-value="59"]').click();await panel.locator('#driveAutoTimeSave').click();
  assert.equal(await page.locator('#driveAutoTimeLabel').textContent(),'23:59');assert.equal(await panel.isVisible(),false);
  const audit=await page.evaluate(async()=>{
   const api=GrimorioDriveSchedule;
   const saved=JSON.parse(localStorage.getItem('grimorio-drive-auto-v1')).hour;
   const invalid=['24:00','00:60','5566:00','-1:00','1:30'].every(t=>!api.validTime(t));
   let rejected=false;try{api.slotAfter(Date.now(),'24:00')}catch(_){rejected=true}
   const blob=await api.boundedBackupBlob(new Response('abc'),3);let overflow=false;try{await api.boundedBackupBlob(new Response('abcd'),3)}catch(_){overflow=true}
   return {saved,invalid,rejected,blob:await blob.text(),overflow}
  });
  assert.deepEqual(audit,{saved:'23:59',invalid:true,rejected:true,blob:'abc',overflow:true});
  await boot(page);assert.equal(await page.locator('#driveAutoTimeLabel').textContent(),'23:59');
 });
 console.log("PASS: seletor sem teclado, cancelamento, persistência, limites de horário e tamanho do Drive");
 // Standard PDF layout sends actual text, shapes and images through the native transport.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const api=GrimorioRichExport.test,canvas=document.createElement('canvas');canvas.width=40;canvas.height=30;canvas.getContext('2d').fillRect(0,0,40,30);
   const note={id:'audit-pdf',title:'Título de exportação',contentHtml:'<p><strong>Texto copiável</strong></p><table><tr><td>Uma célula</td></tr></table><img src="'+canvas.toDataURL()+'">'+Array.from({length:110},(_,i)=>'<p>Linha '+i+' — informação da nota.</p>').join('')};
   const d=await api.prepare(note);api.applyPdfAppearance(d.paper,d.paper,'white');const g=api.pageGeometry('a4'),pages=[],ops=[];let finished=0;
   const count=await api.nativePdf(d.paper,g,{startPage:async p=>pages.push(p),draw:async batch=>ops.push(...batch),endPage:async()=>finished++});
   const docx=await api.docxBlob(note);
   return {count,finished,first:pages[0],text:ops.filter(o=>o.kind==='text').map(o=>o.text).join(' '),image:ops.some(o=>o.kind==='image'),rect:ops.some(o=>o.kind==='rect'),zip:[...new Uint8Array(await docx.blob.slice(0,4).arrayBuffer())]};
  });
  assert.ok(result.count>1);assert.equal(result.count,result.finished);assert.ok(result.first.width<result.first.height);assert.equal(result.first.background,'#ffffff');assert.ok(result.text.includes('Título'));assert.ok(result.text.includes('copiável'));assert.ok(result.image);assert.ok(result.rect);assert.deepEqual(result.zip,[80,75,3,4]);
 });
 console.log("PASS: PDF A4 multipágina, texto, tabelas, imagens e DOCX");
 // A large image must move to the next page even when it begins near the top.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const api=GrimorioRichExport.test,g=api.pageGeometry('a4');
   const canvas=document.createElement('canvas');canvas.width=600;canvas.height=1050;canvas.getContext('2d').fillRect(0,0,600,1050);
   const note={id:'audit-safe-pdf',title:'Proteção',contentHtml:'<p>Antes da imagem</p><img style="width:600px;height:1050px" src="'+canvas.toDataURL()+'"><p>Depois da imagem</p><div style="height:750px">Espaço</div><table><tbody>'+Array.from({length:5},(_,i)=>'<tr><td style="height:65px">Linha '+i+'</td></tr>').join('')+'</tbody></table><p>Fim</p>'};
   const d=await api.prepare(note),pages=[];let current;
   await api.nativePdf(d.paper,g,{startPage:async p=>{current={p,ops:[]};pages.push(current)},draw:async ops=>current.ops.push(...ops),endPage:async()=>{}});
   const images=pages.flatMap(({p,ops})=>ops.filter(o=>o.kind==='image').map(o=>({top:o.y,bottom:o.y+o.h,limit:p.contentHeight})));
   const tablePages=pages.filter(({ops})=>ops.some(o=>o.kind==='text'&&o.text==='Linha')).length;
   const early=api.pageEnd({height:2000,breaks:[],protect:[[100,1050]]},0,1000);
   return {images,tablePages,early};
  });
  assert.equal(result.images.length,1);assert.ok(result.images[0].top>=-.01);assert.ok(result.images[0].bottom<=result.images[0].limit+.01);assert.equal(result.tablePages,1);assert.equal(result.early,100);
 });
 console.log("PASS: proteção de imagens, tabelas e quebra antecipada");
 // Both headers share a logical data row/column, regardless of insertion order.
 await session(async page=>{
  const result=await page.evaluate(()=>{
   createNewNote();writeEditorContent('<table><tbody><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr></tbody></table><table><tbody><tr><td>C1</td><td>D1</td></tr><tr><td>C2</td><td>D2</td></tr></tbody></table>');
   const tables=[...document.querySelectorAll('#viewerNoteBody table')];
   tableCaret(tables[0].tBodies[0].rows[1].cells[1]);addTableHeader('top');tables[0].tHead.rows[0].cells[1].textContent='B';tableCaret(tables[0].tHead.rows[0].cells[1]);addTableHeader('side');tables[0].tBodies[0].rows[1].cells[0].textContent='2';
   tableCaret(tables[1].tBodies[0].rows[1].cells[1]);addTableHeader('side');tables[1].tBodies[0].rows[1].cells[0].textContent='2';tableCaret(tables[1].tBodies[0].rows[1].cells[0]);addTableHeader('top');tables[1].tHead.rows[0].cells[2].textContent='D';
   return tables.map(table=>({corner:table.tHead.rows[0].cells[0].dataset.tableHeader,top:table.tHead.rows[0].cells[2].textContent,side:table.tBodies[0].rows[1].cells[0].textContent,data:table.tBodies[0].rows[1].cells[2].textContent,widths:[...table.rows].map(r=>r.cells.length)}));
  });
  assert.deepEqual(result,[{corner:'corner-placeholder',top:'B',side:'2',data:'B2',widths:[3,3,3]},{corner:'corner-placeholder',top:'D',side:'2',data:'D2',widths:[3,3,3]}]);
 });
 console.log("PASS: cabeçalhos superior/lateral na mesma tabela, em ambas as ordens");
 // Imported font: real bundled WOFF2, deduplication, note references and backup restoration.
 const fontBackup=await session(async page=>{
  const result=await page.evaluate(async()=>{
   const css=await(await fetch('/fonts/cinzel/index.css')).text(),url=css.match(/url\((?:["'])?([^)"']+\.woff2)/)[1],blob=await(await fetch(new URL(url,location.origin+'/fonts/cinzel/index.css'))).blob(),file=new File([blob],'Fonte de teste.woff2');
   const first=await GrimorioFonts.importFiles([file]),second=await GrimorioFonts.importFiles([file]);refreshImportedFonts();const id=GrimorioFonts.list()[0].id;
   createNewNote();document.querySelector('#noteEditTitle').value='Nota com fonte';writeEditorContent('<p style="font-family:'+id+'">Texto preservado</p>');noteEditDraft.defaultFont=id;saveNoteEditing();
   const backup=await buildLocalBackup();await verifyBackupIntegrity(backup);let protectedFont=false;try{await GrimorioFonts.remove(id)}catch(_){protectedFont=true}
   return {first,second,id,backup,protectedFont};
  });
  assert.equal(result.first.added,1);assert.equal(result.second.added,0);assert.equal(result.backup.schemaVersion,7);assert.equal(result.backup.data.fonts.length,1);assert.equal(result.protectedFont,true);
  await boot(page);assert.equal(await page.evaluate(id=>GrimorioFonts.list().some(f=>f.id===id),result.id),true);
  return result;
 });
 await session(async page=>{
  await restore(page,fontBackup.backup,'Nota com fonte');
  const state=await page.evaluate(async()=>({fonts:GrimorioFonts.list(),backup:await buildLocalBackup()}));
  assert.equal(state.fonts[0].id,fontBackup.id);assert.equal(state.backup.data.fonts[0].data,fontBackup.backup.data.fonts[0].data);
 });
 console.log("PASS: fontes personalizadas, duplicatas, proteção, backup e restauração");
 // Actual WOFF2 HTML embedding, SFNT permissions and DOCX package construction.
 await session(async page=>{
  await restore(page,fontBackup.backup,'Nota com fonte');
  const state=await page.evaluate(async()=>{
   const api=GrimorioRichExport.test,note=noteItems.find(x=>x.title==='Nota com fonte'),prepared=await api.prepare(note);
   const assets=await api.exportFonts(prepared.paper,'html'),html=api.htmlString(note,prepared.paper,api.htmlFontCss(assets));
   const bytes=new Uint8Array(64),v=new DataView(bytes.buffer);v.setUint32(0,65536);v.setUint16(4,1);v.setUint32(12,0x4f532f32);v.setUint32(20,28);v.setUint32(24,36);
   const make=flags=>{v.setUint16(36,flags);return {id:assets[0].id,name:'Fonte teste',ext:'ttf',data:btoa(String.fromCharCode(...bytes)),size:bytes.length}};
   const allowed=api.canEmbed(make(0),'docx'),restricted=!api.canEmbed(make(2),'pdf'),previewOnly=!api.canEmbed(make(4),'docx'),woffPdf=!api.canEmbed(assets[0],'pdf');
   const old=GrimorioFonts.exportAssets;let docx,registered=[],textFont=false;
   try{GrimorioFonts.exportAssets=async()=>[make(0)];docx=await api.docxBlob(note);
   await api.nativePdf(prepared.paper,api.pageGeometry('a4'),{addFont:async f=>registered.push(f.id),startPage:async()=>{},endPage:async()=>{},draw:async ops=>{if(ops.some(o=>o.fontId===assets[0].id))textFont=true}})}finally{GrimorioFonts.exportAssets=old}
   const zip=new TextDecoder().decode(await docx.blob.arrayBuffer());
   return {html:html.includes('data:font/woff2;base64,'+assets[0].data),allowed,restricted,previewOnly,woffPdf,docx:zip.includes('word/fontTable.xml')&&zip.includes('word/fonts/font1.odttf'),registered:registered.length,textFont,variant:settingFonts.includes('Roboto Black')};
  });
  assert.deepEqual(state,{html:true,allowed:true,restricted:true,previewOnly:true,woffPdf:true,docx:true,registered:1,textFont:true,variant:true});
 });
 console.log("PASS: fontes HTML, permissões de incorporação e transporte PDF/DOCX");
 // Keyboard and mobile input cannot remove structural note tools; explicit table menu can.
 await session(async page=>{
  const body=page.locator('#viewerNoteBody');
  await page.evaluate(()=>{createNewNote();writeEditorContent('<p>Antes</p><div class="editor-image-block" data-editor-image="true" contenteditable="false"><img src="data:image/png;base64,iVBORw0KGgo="></div><p>Depois</p><table><tbody><tr><td>AB</td><td>CD</td></tr><tr><td>EF</td><td>GH</td></tr></tbody></table><p>Fim</p>')});
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody');b.focus();const r=document.createRange();r.setStartAfter(b.querySelector('[data-editor-image]'));r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)});
  await page.keyboard.press('Backspace');assert.equal(await body.locator('img').count(),1);
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.setStartBefore(b.querySelector('table'));r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r)});
  await page.keyboard.press('Delete');assert.equal(await body.locator('table td').count(),4);
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.selectNodeContents(b);getSelection().removeAllRanges();getSelection().addRange(r)});
  await page.keyboard.press('Backspace');assert.equal(await body.locator('img').count(),1);assert.equal(await body.locator('td').count(),4);
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.selectNodeContents(b);getSelection().removeAllRanges();getSelection().addRange(r)});
  await page.keyboard.type('X');assert.equal(await body.locator('td').count(),4);
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.selectNodeContents(b.querySelector('td'));r.collapse(false);getSelection().removeAllRanges();getSelection().addRange(r)});
  await page.keyboard.press('Backspace');assert.equal(await body.locator('td').first().textContent(),'A');
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.selectNodeContents(b.querySelector('td'));r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r)});
  await page.keyboard.press('Backspace');assert.equal(await body.locator('td').count(),4);
  const mobile=await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody'),r=document.createRange();r.selectNode(b.querySelector('table'));getSelection().removeAllRanges();getSelection().addRange(r);return !b.dispatchEvent(new InputEvent('beforeinput',{inputType:'deleteContentBackward',bubbles:true,cancelable:true}))});
  assert.equal(mobile,true);
  // The same non-cancelable IME event must roll back structural damage.
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody');b.dispatchEvent(new InputEvent('beforeinput',{inputType:'deleteContentBackward',bubbles:true,cancelable:false}));b.querySelector('table').remove();b.dispatchEvent(new InputEvent('input',{inputType:'deleteContentBackward',bubbles:true}))});
  assert.equal(await body.locator('td').count(),4);
  await page.evaluate(()=>{const b=document.querySelector('#viewerNoteBody');tableCaret(b.querySelector('td'));deleteWholeTable()});
  await page.locator('#dialogYes').click();assert.equal(await body.locator('table').count(),0);assert.equal(await body.locator('img').count(),1);
 });
 console.log("PASS: proteção de imagens e tabelas contra teclado, seleção e IME, sem impedir edição de células ou remoção pelo menu");
 // Interrupted note editing: recovery survives reload, original is untouched, references survive.
 await session(async page=>{
  const original=await page.evaluate(()=>{createNewNote();document.querySelector('#noteEditTitle').value='Rascunho original';writeEditorContent('<p>Texto salvo</p>');saveNoteEditing();return noteItems.find(n=>n.title==='Rascunho original').id});
  await page.evaluate(async id=>{const n=noteItems.find(n=>n.id===id);openNoteEditor(n,'content',false);const canvas=document.createElement('canvas');canvas.width=20;canvas.height=20;const src=await GrimorioMedia.register(canvas.toDataURL(),'Rascunho');writeEditorContent('<p>Texto interrompido</p><img src="'+src+'">');recordEditorHistory();if(!flushNoteDraft())throw Error('Rascunho não gravado')},original);
  await boot(page);
  const state=await page.evaluate(id=>{const drafts=readNoteDrafts(),note=noteItems.find(n=>n.id===id),ref=[...GrimorioMedia.idsIn(drafts[0].note)][0];return {drafts:drafts.length,original:note.content,reference:GrimorioMedia.isReferenced(ref),title:drafts[0].note.title}},original);
  assert.equal(state.drafts,1);assert.equal(state.original,'Texto salvo');assert.equal(state.reference,true);assert.equal(state.title,'Rascunho original');
  await page.evaluate(()=>resumeNoteDraft(readNoteDrafts()[0]));
  assert.ok((await page.locator('#viewerNoteBody').textContent()).includes('Texto interrompido'));
  assert.equal(await page.locator('#viewerNoteBody img').count(),1);
  await page.evaluate(()=>saveNoteEditing());
  assert.equal(await page.evaluate(()=>readNoteDrafts().length),0);
  await page.evaluate(()=>{createNewNote();document.querySelector('#noteEditTitle').value='Nova nota interrompida';writeEditorContent('<p>Novo texto</p>');recordEditorHistory();flushNoteDraft()});
  await boot(page);
  await page.evaluate(()=>resumeNoteDraft(readNoteDrafts()[0]));
  assert.equal(await page.locator('#noteEditTitle').inputValue(),'Nova nota interrompida');
  await page.evaluate(()=>discardNoteEditing(false));
  assert.equal(await page.evaluate(()=>readNoteDrafts().length),0);
 });
 console.log("PASS: recuperação local de notas interrompidas, referências e descarte");
 // Technical diagnostics remain content-free; legacy images keep their permanent identity.
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=21;canvas.height=19;const ctx=canvas.getContext('2d');ctx.fillStyle='#9f6154';ctx.fillRect(0,0,21,19);const src=canvas.toDataURL();
   const blob=await(await fetch(src)).blob();
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('grimorio-gallery-db',1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('images'))q.result.createObjectStore('images',{keyPath:'id'})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
   await new Promise((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put({id:'audit-legacy-identity',name:'PRIVATE_AUDIT_NOTE',blob,size:blob.size,width:21,height:19,assetOnly:true});tx.oncomplete=resolve;tx.onerror=reject});
   db.close();
   const restored=await GrimorioMedia.register(src,'PRIVATE_AUDIT_NOTE'),again=await GrimorioMedia.register(src,'duplicada');
   const diagnostic=GrimorioDiagnostics();document.getElementById('diagnosticRefresh').click();
   const report=document.getElementById('diagnosticOutput').textContent;
   GrimorioClearThumbnails();
   return {legacy:GrimorioMedia.describe(restored).id,dedup:restored===again,boot:diagnostic.bootMs,phase:diagnostic.phases.length,version:diagnostic.version,privateData:report.includes('PRIVATE_AUDIT_NOTE'),thumbs:GrimorioThumbnailStats()};
  });
  assert.equal(result.legacy,'audit-legacy-identity');assert.equal(result.dedup,true);assert.ok(Number.isFinite(result.boot));assert.ok(result.phase>0);assert.equal(result.version,version);assert.equal(result.privateData,false);assert.equal(result.thumbs.bytes,0);assert.equal(result.thumbs.count,0);assert.equal(result.thumbs.limit,4194304);
 });
 console.log("PASS: identidade de imagens legadas, diagnóstico técnico e limpeza do cache");
 // Sheet recovery and schema v8 backups retain uncommitted changes and never overwrite competing drafts.
 const sheetDraftBackup=await session(async page=>{
  const result=await page.evaluate(async()=>{
   const el=document.createElement('span');drawNoteField(el,{id:'recover-sheet-field',value:'',kind:'text'});
   const matrix={id:'recover-sheet-matrix',noteType:'matrix',title:'Matriz recuperação',created:1,modified:1,photos:[],tags:[],contentHtml:'<p>'+el.outerHTML+'</p>'};
   const sheet=applySheetTemplate(matrix,{id:'recover-sheet',noteType:'sheet',matrixId:matrix.id,title:'Ficha recuperação',created:2,modified:2,tags:[],versions:[]},true);
   noteItems=[...noteItems,matrix,sheet];if(!persistAppData())throw Error('Ficha não salva');
   const live=noteItems.find(n=>n.id===sheet.id);openNoteViewer(live.id);openNoteEditor(live,'content',false);
   const input=document.querySelector('#viewerNoteBody .note-field-control');input.value='Espada de teste';syncInlineField(input,true);
   if(!flushNoteDraft())throw Error('Rascunho de ficha não salvo');
   const rows=readNoteDrafts(),saved=sheetValues(noteItems.find(n=>n.id===sheet.id)).fields.get('recover-sheet-field');
   const draft=sheetValues(GrimorioMedia.unpack(rows[0].note)).fields.get('recover-sheet-field');
   const backup=await buildLocalBackup();await verifyBackupIntegrity(backup);
   const incoming=JSON.parse(JSON.stringify(rows));incoming[0].note.title='Ficha concorrente';incoming[0].savedAt+=1;
   const merged=mergeNoteDrafts(incoming);
   const unchanged=JSON.stringify(rows)===JSON.stringify(readNoteDrafts());
   return {backup,saved,draft,conflicts:merged.length,conflictKind:noteKind(merged[1].note),unchanged};
  });
  assert.equal(result.saved,'');assert.equal(result.draft,'Espada de teste');assert.equal(result.backup.schemaVersion,8);assert.equal(result.backup.data.noteDrafts.length,1);assert.equal(result.conflicts,2);assert.equal(result.conflictKind,'note');assert.equal(result.unchanged,true);
  await boot(page);
  await page.evaluate(()=>resumeNoteDraft(readNoteDrafts()[0]));
  assert.equal(await page.evaluate(()=>noteEditMode?true:$('#dialogTitle').textContent+' — '+$('#dialogCopy').textContent),true);
  assert.equal(await page.locator('#viewerNoteBody .note-field-control').inputValue(),'Espada de teste');
  await page.evaluate(()=>saveNoteEditing());
  assert.equal(await page.evaluate(()=>readNoteDrafts().length),0);
  assert.equal(await page.evaluate(()=>sheetValues(noteItems.find(n=>n.id==='recover-sheet')).fields.get('recover-sheet-field')),'Espada de teste');
  return result.backup;
 });
 await session(async page=>{
  await restore(page,sheetDraftBackup,'Ficha recuperação');
  const result=await page.evaluate(()=>({drafts:readNoteDrafts().length,original:sheetValues(noteItems.find(n=>n.id==='recover-sheet')).fields.get('recover-sheet-field')}));
  assert.deepEqual(result,{drafts:1,original:''});
  await page.evaluate(()=>resumeNoteDraft(readNoteDrafts()[0]));
  assert.equal(await page.evaluate(()=>noteEditMode?true:$('#dialogTitle').textContent+' — '+$('#dialogCopy').textContent),true);
  assert.equal(await page.locator('#viewerNoteBody .note-field-control').inputValue(),'Espada de teste');
 });
 await session(async page=>{
  const count=await page.evaluate(()=>{const original=noteEditHistory;try{noteEditHistory=Array.from({length:20},(_,i)=>({title:String(i),content:'a'.repeat(300000),html:'b'.repeat(300000)}));trimEditorHistory();return noteEditHistory.length}finally{noteEditHistory=original}});
  assert.ok(count>=2&&count<20);
 });
 console.log("PASS: rascunhos de fichas, backup v8, conflitos e limite de memória do histórico");
 // Read-only backup audit verifies byte identities even with a recomputed global digest.
 await session(async page=>{
  const report=await page.evaluate(async payload=>{
   const before=JSON.stringify(Object.entries(localStorage).sort());
   const result=await auditBackup(payload);
   const damaged=JSON.parse(JSON.stringify(payload));damaged.media[0].id='img-'+'a'.repeat(64);damaged.data.notes=JSON.parse(JSON.stringify(damaged.data.notes).replaceAll(payload.media[0].id,damaged.media[0].id));damaged.data.missingMediaIds=[...GrimorioMedia.idsIn(damaged.data)].filter(id=>!damaged.media.some(x=>x.id===id));damaged.integrity.digest=await backupDigest(damaged.data,damaged.media);
   let rejected=false;try{await auditBackup(damaged)}catch(e){rejected=e.message.includes('identificador original')}
   const after=JSON.stringify(Object.entries(localStorage).sort());
   return {result,rejected,unchanged:before===after}
  },backups.complete);
  assert.equal(report.result.integrity,true);assert.equal(report.result.verified,1);assert.equal(report.rejected,true);assert.equal(report.unchanged,true);
  await page.evaluate(payload=>inspectLocalBackupFile(new File([JSON.stringify(payload)],'conferencia.json',{type:'application/json'})),backups.complete);
  assert.equal(await page.locator('#dialogTitle').textContent(),'Backup conferido');
 });
 console.log("PASS: verificação de backup somente leitura, identidades dos arquivos e integridade");
 // Final audit: Android back button closes the topmost layer, and cancels archive/trash selections.
 await session(async page=>{
  await page.evaluate(()=>{
   window.GrimorioAndroidFiles={...window.GrimorioAndroidFiles,isAndroid:()=>true};
   window.Capacitor={Plugins:{App:{addListener:(name,fn)=>{if(name==='backButton')window.auditBack=fn}}}};
   installAndroidBack();setUtility('Backup');openMenu();
  });
  assert.equal(await page.locator('#scrim').isVisible(),true);
  await page.evaluate(()=>auditBack());
  assert.equal(await page.locator('#scrim').isVisible(),false);
  assert.equal(await page.locator('#backupSections').isVisible(),true);
  await page.evaluate(()=>{const p=document.querySelector('#driveAutoSettings');p.classList.remove('hidden');for(let x=p;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true});
  await page.locator('#driveAutoTimeOpen').click();
  await page.locator('#driveAutoHour button[data-time-value="23"]').click();
  await page.waitForTimeout(220);await page.evaluate(()=>auditBack());
  assert.equal(await page.locator('#driveAutoTimePicker').isVisible(),false);
  assert.equal(await page.locator('#driveAutoTimeLabel').textContent(),'03:00');
  assert.equal(await page.locator('#backupSections').isVisible(),true);
  await page.locator('#driveAutoTimeOpen').click();
  await page.evaluate(()=>setUtility('Pergaminhos'));
  assert.equal(await page.locator('#driveAutoTimePicker').isVisible(),false);
  for(const area of ['Lixeira','Arquivados']){
   await page.evaluate(area=>setUtility(area),area);
   await page.locator('#selectionBar [data-trash-action="select"]').click();
   assert.equal(await page.evaluate(()=>selectionMode),true);
   await page.waitForTimeout(220);
   await page.evaluate(()=>auditBack());
   assert.equal(await page.evaluate(()=>selectionMode),false);
   assert.equal(await page.evaluate(()=>activeUtility),area);
  }
 });
 console.log("PASS: navegação Android, menu sobre backup e cancelamento de seleção");
 // Import a full backup into an existing installation, preserving local wheels and deletion markers.
 await session(async page=>{
  const payload=await page.evaluate(async base=>{
   const create=GrimorioRoulette.test.create;
   const local={...create(),id:'audit-roulette-local',name:'Local',modified:30};
   const removed={...create(),id:'audit-roulette-removed',name:'Apagada',modified:30,deleted:true};
   const incoming={...create(),id:'audit-roulette-incoming',name:'Importada',modified:20,blocks:[{text:'A',color:'#123456',weight:1250},{text:'B',color:'#654321',weight:8750}]};
   localStorage.setItem('grimorio-roulettes',JSON.stringify([local,removed]));
   base.data.roulettes=[incoming,{...removed,modified:10,deleted:false}];base.integrity.digest=await backupDigest(base.data,base.media);return base;
  },backups.complete);
  await restore(page,payload,"Nota auditoria");
  const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('grimorio-roulettes')));
  assert.equal(rows.length,3);assert.equal(rows.find(w=>w.id==='audit-roulette-local').name,'Local');
  assert.equal(rows.find(w=>w.id==='audit-roulette-removed').deleted,true);
  assert.deepEqual(rows.find(w=>w.id==='audit-roulette-incoming').blocks,payload.data.roulettes[0].blocks);
  const exported=await page.evaluate(async()=>{const b=await buildLocalBackup();await verifyBackupIntegrity(b);return b.data.roulettes});
  assert.equal(exported.length,3);
 });
 console.log("PASS: importação real de backup com roletas, preservação local e exclusões");
 for(const [name,payload] of [["v5",backups.old],["v6",backups.complete],["v6 com original ausente",backups.missing]]){
  await session(async page=>{
   await restore(page,payload,"Nota auditoria");
   const result=await page.evaluate(async()=>{
    const n=JSON.parse(localStorage.getItem("grimorio-notes")).find(n=>n.title==="Nota auditoria");
    const backup=await buildLocalBackup();
    return {html:n.contentHtml,refs:[...GrimorioMedia.idsIn(n)],missing:backup.data.missingMediaIds,media:backup.media.map(x=>x.id),draft:backup.data.chronologyDraft?.timeline?.id};
   });
   assert.ok(result.html.includes("preservado"));assert.ok(result.refs.includes(backups.id));
   if(name.includes("ausente"))assert.ok(result.missing.includes(backups.id));
   else{assert.ok(result.media.includes(backups.id));assert.equal(result.missing.length,0)}
   if(name!=="v5")assert.equal(result.draft,"audit-draft");
  });
  console.log("PASS: restauração "+name);
 }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}

import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";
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
 browser=await chromium.launch({headless:true});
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
   await page.locator('.panel-bottom [data-action="Lixeira"]').click();
   assert.equal(await page.locator("#sectionTitle").textContent(),"Lixeira");
   assert.equal(await page.evaluate(()=>archivedMode),false);
   assert.ok(await page.locator("#backupSections").isHidden());
  }
 });
 console.log("PASS: atalhos Arquivados, Lixeira e Backup no menu lateral (320/390 px)");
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

import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const source=readFileSync("public/android-files.js","utf8");
function fixture(options={}){
 const chunks=[],calls=[];let cursor=0;const incoming=Buffer.from("Grimório — conteúdo de teste");
 const api={
  async folderStatus(){calls.push("status");return {authorized:!options.ask}},
  async chooseFolder(){calls.push("folder");if(options.cancel)throw Object.assign(Error("Cancelado"),{code:"CANCELLED"});return {authorized:true}},
  async beginWrite(input){calls.push(["begin",input]);return {session:"write"}},
  async writeNext({data}){chunks.push(Buffer.from(data,"base64"));if(options.fail)throw Error("Falha simulada")},
  async finishWrite(){calls.push("finish");return {path:"Documents/Grimório/teste.pdf"}},
  async beginPdf(input){calls.push(["beginPdf",input]);return {session:"pdf"}},
  async addPdfFont(input){calls.push(['addPdfFont',input])},
  async startPdfPage(input){calls.push(["startPage",input])},
  async drawPdf(input){calls.push(["drawPdf",input]);if(options.fail)throw Error("Falha simulada")},
  async endPdfPage(input){calls.push(["endPage",input])},
  async finishPdf(input){calls.push(["finishPdf",input]);return {path:"Documents/Grimório/teste.pdf"}},
  async cancel({session}){calls.push(["cancel",session])},
  async listBackups(){return {files:[{id:"test",name:"teste.json",size:incoming.length,modified:123}]}},
  async readBackup({id}){calls.push(["read",id]);return {session:"read",name:"teste.json",size:incoming.length}},
  async deleteBackup(data){calls.push(["delete",data])},
  async chooseBackup(){calls.push("local");return {session:"read",name:"teste.json",size:incoming.length}},
  async chooseOnlineBackup(){calls.push("online");return {session:"read",name:"teste.json",size:incoming.length}},
  async readNext(){if(cursor++)return {done:true};return {done:false,data:incoming.toString("base64")}}
 };
 const window={Capacitor:{getPlatform:()=>"android",Plugins:{GrimorioFiles:api}}};
 vm.runInNewContext(source,{window,Blob,File,Uint8Array,btoa,atob,Error});
 return {api:window.GrimorioAndroidFiles,chunks,calls,incoming};
}
test("backup em blocos e autorização da pasta",async()=>{
 const f=fixture({ask:true}),input=Buffer.alloc(500000,97);
 await f.api.saveBackup(new Blob([input]),"teste.json");
 assert.deepEqual(Buffer.concat(f.chunks),input);
 assert.equal(f.chunks.length,3);
 assert.equal(f.calls[0],"status");assert.equal(f.calls[1],"folder");
 assert.equal(f.calls[2][1].export,false);assert.equal(f.calls[2][1].size,input.length);
 assert.ok(f.calls.includes("finish"));
});
test("exportação individual na pasta Grimório",async()=>{
 const f=fixture();await f.api.download(new Blob(["PDF"]),"teste.pdf");
 assert.equal(f.calls[1][1].export,true);assert.equal(f.calls[1][1].name,"teste.pdf");
});
test("PDF nativo por páginas, sem gravar imagem de página",async()=>{
 const f=fixture({ask:true});const result=await f.api.savePdf("teste.pdf",async pdf=>{await pdf.addFont({id:"GrimFont_"+"a".repeat(64),data:"AAAA"});await pdf.startPage({width:794,height:1123,margin:53,contentHeight:900,background:"#FFFFFF"});await pdf.draw([{kind:"text",text:"Grimório"}]);await pdf.endPage()});
 assert.equal(result.path,"Documents/Grimório/teste.pdf");assert.ok(f.calls.findIndex(x=>Array.isArray(x)&&x[0]==="addPdfFont")<f.calls.findIndex(x=>Array.isArray(x)&&x[0]==="startPage"));assert.ok(f.calls.some(x=>Array.isArray(x)&&x[0]==="drawPdf"&&x[1].ops[0].kind==="text"));assert.ok(f.calls.some(x=>Array.isArray(x)&&x[0]==="finishPdf"));assert.equal(f.chunks.length,0);
 const failed=fixture({fail:true});await assert.rejects(failed.api.savePdf("teste.pdf",pdf=>pdf.draw([])),/Falha simulada/);assert.ok(failed.calls.some(x=>Array.isArray(x)&&x[0]==="cancel"));assert.ok(!failed.calls.some(x=>Array.isArray(x)&&x[0]==="finishPdf"));
});
test("cancelamento antes da gravação",async()=>{
 const f=fixture({ask:true,cancel:true});
 await assert.rejects(f.api.saveBackup(new Blob(["a"]),"teste.json"),/Cancelado/);
 assert.equal(f.chunks.length,0);
});
test("falha no bloco não finaliza arquivo e cancela sessão",async()=>{
 const f=fixture({fail:true});
 await assert.rejects(f.api.saveBackup(new Blob(["a"]),"teste.json"),/Falha simulada/);
 assert.ok(!f.calls.includes("finish"));assert.ok(f.calls.some(x=>Array.isArray(x)&&x[0]==="cancel"));
});
test("importação local e seleção de backup online",async()=>{
 for(const online of [false,true]){
  const f=fixture();
  const file=await (online?f.api.pickOnlineBackup():f.api.pickBackup());
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),f.incoming);
  assert.ok(f.calls.includes(online?"online":"local"));
  if(online)assert.ok(!f.calls.includes("status"));
 }
});

const driveSource=readFileSync("public/drive-backup.js","utf8");
function driveFixture({days=1,last=0,accountId="a",wrongAccount=false,failUpload=false,due=0,scheduleAccount="",hour="03:00",wifi=false,retry=true,wifiAvailable=true}={}){
 const account={email:"test@example.invalid",id:"a"},storage=new Map([["grimorio-drive-account-v1",JSON.stringify(account)],["grimorio-drive-auto-v1",JSON.stringify({days,last,accountId,due,scheduleAccount,hour,wifi,retry})]]);
 const calls=[],requests=[],timers=[],listeners={};const elements=new Map();
 function el(id){if(!elements.has(id))elements.set(id,{value:"",textContent:"",closest(){return null},classList:{add(){},remove(){},toggle(){}},addEventListener(type,fn){listeners[id+":"+type]=fn},replaceChildren(){},setAttribute(){},removeAttribute(){}});return elements.get(id)}
 const document={hidden:false,body:{classList:{contains(){return false}}},getElementById:el,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(type,fn){listeners[type]=fn}};
 const window={GrimorioAndroidFiles:{isAndroid:()=>true},Capacitor:{Plugins:{GrimorioDrive:{async networkStatus(){return {wifi:wifiAvailable}},async authorize(options){calls.push(options);return {accessToken:"fake"}}}}},addEventListener(type,fn){listeners[type]=fn}};
 const fetch=async(url,opts={})=>{requests.push({url,opts});if(url.includes("/about?"))return {ok:true,json:async()=>({user:{emailAddress:account.email,permissionId:wrongAccount?"b":"a"}})};if(url.includes("/upload/"))return {ok:!failUpload,status:503,json:async()=>failUpload?{error:{message:"Offline"}}:{id:"copy"}};return {ok:true,json:async()=>({files:[{id:"folder"}]})}};
 vm.runInNewContext(driveSource,{window,document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},navigator:{onLine:true},setTimeout:fn=>timers.push(fn),setInterval:()=>{},fetch,Blob,Date,crypto:globalThis.crypto,console:{error(){},warn(){}},buildLocalBackup:async()=>({data:{missingMediaIds:[]},media:[]})});
 return {storage,calls,requests,run:()=>timers[0](),account,el,listeners};
}
test("backup automático usa a conta lembrada sem abrir seletor",async()=>{
 const f=driveFixture();await f.run();assert.equal(f.calls.length,1);assert.equal(f.calls[0].interactive,false);assert.equal(f.calls[0].accountName,f.account.email);assert.ok(f.requests.some(x=>x.url.includes("/upload/")));assert.ok(JSON.parse(f.storage.get("grimorio-drive-auto-v1")).last>0);await f.run();assert.equal(f.requests.filter(x=>x.url.includes("/upload/")).length,1);
});
test("backup automático desativado ou ainda não vencido não envia",async()=>{
 for(const options of [{days:0},{last:Date.now()}]){const f=driveFixture(options);await f.run();assert.equal(f.calls.length,0)}
});
test("conta diferente e falha no envio não confirmam backup",async()=>{
 for(const options of [{wrongAccount:true},{failUpload:true}]){const f=driveFixture(options);await f.run();assert.equal(JSON.parse(f.storage.get("grimorio-drive-auto-v1")).last,0);if(options.wrongAccount)assert.ok(!f.requests.some(x=>x.url.includes("/upload/")))}
});

test("migração mantém backup vencido e não antecipa o próximo",async()=>{
 const f=driveFixture({last:Date.now()-3*86400000});await f.run();
 assert.equal(f.requests.filter(x=>x.url.includes("/upload/")).length,1);
 const state=JSON.parse(f.storage.get("grimorio-drive-auto-v1"));
 assert.ok(state.due>Date.now());assert.equal(state.scheduleAccount,"a");assert.equal(new Date(state.due).getHours(),3);
});
test("programação existente respeita horário, Wi-Fi e falhas",async()=>{
 const now=Date.now();
 const future=driveFixture({due:now+3600000,scheduleAccount:"a"});await future.run();assert.equal(future.calls.length,0);
 const offline=driveFixture({due:now-3600000,scheduleAccount:"a",wifi:true,wifiAvailable:false});await offline.run();assert.equal(offline.calls.length,0);assert.equal(JSON.parse(offline.storage.get("grimorio-drive-auto-v1")).due,now-3600000);
 const failed=driveFixture({due:now-3600000,scheduleAccount:"a",failUpload:true,retry:false});await failed.run();const state=JSON.parse(failed.storage.get("grimorio-drive-auto-v1"));assert.equal(state.last,0);assert.ok(state.due>now);
});
test("lista local, leitura por identidade e exclusão específica",async()=>{const f=fixture();const [file]=await f.api.listBackups();assert.equal(file.name,"teste.json");const data=await f.api.readBackup(file.id);assert.deepEqual(Buffer.from(await data.arrayBuffer()),f.incoming);await f.api.deleteBackup(file);const call=f.calls.find(x=>Array.isArray(x)&&x[0]==="delete");assert.equal(call[1].id,"test");assert.equal(call[1].modified,"123");assert.equal(call[1].size,String(f.incoming.length))});

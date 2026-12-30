import assert from 'node:assert/strict';

export async function checkUpdate(session){
 await session(async page=>{
  const result=await page.evaluate(async()=>{
   const src=await GrimorioMedia.register(document.createElement('canvas').toDataURL());
   const photo=GrimorioMedia.cropView(src,[0,0,10,10,300,150]);
   const tree={id:'old',title:'Família',people:[{id:'p1',name:'Lua',x:0,y:0,photo},{id:'p2',name:'Sol',x:1,y:0}],rels:[{id:'r1',a:'p1',b:'p2',type:'parent'}],versions:[{private:true}]};
   const timeline=GrimorioChronology.test.demoTimeline();timeline.events[0].photos=[photo];
   const results=[];
   for(const [kind,value] of [['tree',tree],['timeline',timeline]]){
    const data=await GrimorioProjects.build(kind,value);
    let copy,wrong=false,changed=false;
    const file=()=>new File([JSON.stringify(data)],'teste.json');
    await GrimorioProjects.receive(kind,file(),v=>{copy=v});
    try{await GrimorioProjects.receive(kind==='tree'?'timeline':'tree',file(),()=>{})}catch{wrong=true}
    data.project.title='outro';
    try{await GrimorioProjects.receive(kind,file(),()=>{})}catch{changed=true}
    results.push([copy.id!==value.id,wrong,changed,!data.project.versions,data.media.length,
     (kind==='tree'?copy.people[0].photo:copy.events[0].photos[0])===photo]);
   }
   return results
  });
  assert.deepEqual(result,Array(2).fill([true,true,true,true,1,true]));
 });
 console.log('PASS: JSON individual, recortes, identificação, integridade e privacidade');
 await session(async page=>{
  await page.evaluate(async()=>{
   createNewNote();
   const src=await GrimorioMedia.register(document.createElement('canvas').toDataURL());
   writeEditorContent('<p><b>Início</b></p><div class="illustrated-list illustrated-grid" contenteditable="false"><div class="illustrated-group" data-sheet-image-id="original"><img class="illustrated-image-preview" src="'+src+'"><div class="illustrated-text" contenteditable="true">Foto</div></div></div><table><tbody><tr><td>Valor</td></tr></tbody></table><p>Fim</p>');
   recordEditorHistory()
  });
  await page.locator('#viewerNoteBody .illustrated-text').first().click();
  await page.locator('[data-ill-action="grid-layout"]').click({timeout:5000});
  await page.locator('.grid-dispositions [data-layout="right"]').click();
  assert.equal(await page.locator('.illustrated-group').evaluate(el=>getComputedStyle(el).flexDirection),'row-reverse');
  await page.locator('#viewerNoteBody .illustrated-text').first().click();
  await page.locator('[data-ill-action="grid-layout"]').click({timeout:5000});
  await page.locator('.grid-dispositions [data-layout="blank"]').click();
  assert.equal(await page.locator('.illustrated-group').count(),2);
  await page.evaluate(()=>handleViewerNoteAction('blocks'));
  const rows=page.locator('.block-picker section button');
  for(const index of [0,1,2])await rows.nth(index).click();
  await page.locator('.block-picker footer').getByText('Duplicar').click();
  assert.equal(await page.locator('#viewerNoteBody table').count(),2);
  assert.equal(await page.evaluate(()=>new Set([...editableBody.querySelectorAll('[data-sheet-image-id]')].map(n=>n.dataset.sheetImageId)).size),4);
  await page.evaluate(()=>applyEditorHistory(-1));
  assert.equal(await page.locator('#viewerNoteBody table').count(),1);
  await page.evaluate(()=>{saveNoteEditing();openNoteViewer(noteItems[0].id);handleViewerNoteAction('select-text')});
  assert.match(await page.evaluate(()=>getSelection().toString()),/Início[\s\S]*Valor[\s\S]*Fim/);
  await page.evaluate(()=>handleViewerNoteAction('blocks'));
  for(const index of [0,1,2])await rows.nth(index).click();
  await page.locator('.block-picker footer').getByText('Copiar').click();
  await page.evaluate(()=>{closeNoteViewer();createNewNote();handleViewerNoteAction('paste-blocks')});
  await page.locator('.block-picker footer').getByText('No fim da nota').click();
  assert.equal(await page.locator('#viewerNoteBody b').textContent(),'Início');
  assert.equal(await page.locator('#viewerNoteBody table').count(),1);
  assert.ok((await page.locator('#viewerNoteBody img').getAttribute('src')).startsWith('data:image'));
  await page.evaluate(()=>handleViewerNoteAction('blocks'));
  await rows.filter({hasText:'Tabela'}).click();
  await page.locator('.block-picker footer').getByText('Mover').click();
  await rows.filter({hasText:'Início'}).click();
  assert.equal(await page.evaluate(()=>editableBody.querySelector('table').nextElementSibling.tagName),'P');
  await page.evaluate(()=>handleViewerNoteAction('blocks'));
  await rows.filter({hasText:'Tabela'}).click();
  await page.locator('.block-picker footer').getByText('Recortar').click();
  assert.equal(await page.locator('#viewerNoteBody table').count(),0);
  await page.evaluate(()=>applyEditorHistory(-1));
  assert.equal(await page.locator('#viewerNoteBody table').count(),1);
  await page.evaluate(()=>{
   const text=editableBody.querySelector('.illustrated-text');text.innerHTML='<br><br>';text.focus();
   const r=document.createRange();r.setStart(text,1);r.collapse(true);setTypingCaret(r)
  });
  await page.keyboard.press('Backspace');
  assert.equal(await page.locator('#viewerNoteBody .illustrated-text').first().locator('br').count(),1);
  assert.equal(await page.locator('#viewerNoteBody .illustrated-group').count(),2)
 });
 console.log('PASS: grade, apagar linha, copiar entre notas, duplicar, desfazer e selecionar texto');
 await session(async page=>{
  await page.evaluate(()=>{
   const item={key:'one',name:'Capa.png',album:'Fotos',bucket:'1',modified:1};
   window.Capacitor={getPlatform:()=>'android',Plugins:{GrimorioPicker:{
    listFiles:async({mode,hidden})=>({allowed:true,items:mode==='photos'?[item,...(hidden?[{...item,key:'two',name:'.teste.png'}]:[])]:mode==='json'?[{key:'json',name:'Nota.json'}]:[{key:'doc',folder:true,name:'Documentos'}]}),
    thumbnail:async()=>({src:document.createElement('canvas').toDataURL()}),releaseEntries:async()=>{}
   }}};
   GrimorioAndroidFiles.readPicked=async(key,img)=>new File(['ok'],key,{type:img?'image/png':'application/json'});
   const input=document.createElement('input');input.type='file';input.multiple=true;
   input.onchange=()=>window.received=[...input.files].map(f=>f.name);GrimorioPicker.image(input)
  });
  const panel=page.locator('.device-picker');
  await panel.locator('[data-options]').click();
  await panel.locator('input').check();
  await panel.locator('[data-options]').click();
  await panel.getByText('Pastas',{exact:true}).click();
  await panel.getByText('Fotos (2)').click();
  await panel.locator('[aria-label=".teste.png"]').click();
  await panel.getByText('Importar (1)').click();
  assert.deepEqual(await page.evaluate(()=>window.received),['two']);
  await page.evaluate(()=>{window.chosen=GrimorioPicker.json('note')});
  await panel.getByText('Nota.json').click();
  assert.equal(await page.evaluate(async()=>(await window.chosen).type),'application/json');
  await page.evaluate(()=>{window.dest=GrimorioPicker.destination('nota.pdf')});
  await panel.getByText('Documentos',{exact:true}).click();
  await panel.getByText('Selecionar esta pasta').click();
  assert.equal(await page.evaluate(()=>window.dest),'doc');
  await page.evaluate(()=>{
   GrimorioPicker.release();
   createNewNote();writeEditorContent('<p>Nota interrompida</p><div class="illustrated-list illustrated-grid" contenteditable="false"><div class="illustrated-group" data-sheet-image-id="bloco"><div class="illustrated-text" contenteditable="true">Foto</div></div></div>');
   illustratedImageApi.chooseImage(editableBody.querySelector('.illustrated-group'),'files')
  });
  await panel.waitFor();
  await page.reload();
  await page.waitForFunction(()=>!document.body.classList.contains('grim-booting'));
  await page.evaluate(()=>{
   window.Capacitor={getPlatform:()=>'android',Plugins:{GrimorioPicker:{listFiles:async()=>({items:[],allowed:true}),releaseEntries:async()=>{}}}};
   GrimorioPicker.recover()
  });
  await page.locator('#dialogYes').click();
  await panel.waitFor({timeout:5000});
  assert.match(await page.locator('#viewerNoteBody').textContent(),/Nota interrompida/);
  await panel.locator('[data-back]').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('grimorio-picker-v1')),null)
 });
 console.log('PASS: seletores Android simulados, ocultos, pastas, miniaturas e JSON');
}

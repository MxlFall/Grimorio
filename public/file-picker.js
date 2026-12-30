// Separate entry points prevent image selection from exposing documents and vice versa.
window.GrimorioPicker=(()=>{
 'use strict';
 const pending='grimorio-picker-v1',prefs='grimorio-picker-options';
 let current=null,plugin;
 function native(){
  if(!GrimorioAndroidFiles.isAndroid())return null;
  return plugin??=window.Capacitor.Plugins?.GrimorioPicker||window.Capacitor.registerPlugin?.('GrimorioPicker')
 }
 function remember(state){
  try{if(state)localStorage.setItem(pending,JSON.stringify({...state,time:Date.now()}));else localStorage.removeItem(pending)}catch{}
 }
 function system(accept,multiple=false){
  return new Promise(resolve=>{
   const input=document.createElement('input');input.type='file';input.accept=accept;input.multiple=multiple;
   input.onchange=()=>resolve([...input.files]);input.oncancel=()=>resolve([]);input.click()
  })
 }
 function choose(mode,context,multiple=false){
  const api=native(),image=mode==='image',folder=mode==='folder';
  if(current)return Promise.reject(Error('Conclua a seleção em andamento.'));
  remember(context);
  return new Promise(resolve=>{
   const panel=document.createElement('dialog');panel.className='grim-panel device-picker';
   panel.innerHTML='<header><button data-back aria-label="Voltar">←</button><strong></strong><button data-options aria-label="Preferências">⋮</button></header><aside hidden><label><input type="checkbox"> Mostrar arquivos e pastas ocultos</label><select aria-label="Ordenar"><option value="date">Mais recentes</option><option value="name">Nome</option></select><select aria-label="Miniaturas"><option value="5">Pequenas</option><option value="4">Médias</option><option value="3">Grandes</option></select></aside><nav></nav><small role="status"></small><section></section><footer></footer>';
   const q=s=>panel.querySelector(s),list=q('section'),foot=q('footer'),nav=q('nav'),status=q('small'),options=q('aside');
   const [order,size]=options.querySelectorAll('select'),hidden=q('input');
   let settings={};try{settings=JSON.parse(localStorage.getItem(prefs))||{}}catch{}
   order.value=settings.sort==='name'?'name':'date';size.value=['3','4','5'].includes(settings.size)?settings.size:'4';
   hidden.checked=settings.hidden===true;size.hidden=!image;
   let stack=[],tab=image?'photos':'folders',photos=null,locked=false,revision=0,queue=[],running=0,observer;
   const selected=new Map();
   function button(host,label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.onclick=async()=>{if(locked)return;try{await fn(b)}catch(e){if(e.code!=='CANCELLED')status.textContent=e.message||'Falha na seleção.'}};
    host.append(b);return b
   }
   function finish(value){
    if(!panel.isConnected)return;
    revision++;queue=[];observer?.disconnect();panel.close();panel.remove();current=null;if(!folder||value===null)remember(null);
    if(!folder||!value)api.releaseEntries().catch(()=>{});
    resolve(value)
   }
   function back(){
    if(locked)return;
    if(!options.hidden)options.hidden=true;
    else if(stack.length){stack.pop();refresh()}
    else finish(null)
   }
   current={back};panel.oncancel=e=>{e.preventDefault();back()};q('[data-back]').onclick=back;
   q('[data-options]').onclick=()=>options.hidden=!options.hidden;
   options.onchange=()=>{
    try{localStorage.setItem(prefs,JSON.stringify({hidden:hidden.checked,sort:order.value,size:size.value}))}catch{}
    if(!hidden.checked)selected.clear();
    stack=[];photos=null;refresh()
   };
   function pump(){
    while(queue.length&&running<3){
     const el=queue.shift();if(!el.isConnected||!el.visible||el.busy||el.hasAttribute('src'))continue;
     running++;el.busy=true;
     api.thumbnail({key:el.dataset.key}).then(({src})=>{if(el.visible&&el.isConnected)el.src=src}).catch(()=>{}).finally(()=>{el.busy=false;running--;pump()})
    }
   }
   function preview(b,item){
    const img=document.createElement('img');img.alt='';img.dataset.key=item.key;b.prepend(img);observer.observe(img)
   }
   function updateFooter(){
    foot.replaceChildren();
    if(folder){
     const dir=stack.at(-1);
     if(dir)button(foot,'Selecionar esta pasta',()=>finish(dir.key));
     else button(foot,'Documents/Grimório',()=>finish(''));
    }else button(foot,'Seletor do Android',async()=>{
     const files=await system(image?'image/*':'.json,application/json',multiple);
     if(files.length)finish(files)
    });
    if(tab==='folders'&&!stack.length)button(foot,'Autorizar pasta',async()=>{
     await api.allowFolder({write:folder});await refresh()
    });
    if(multiple)button(foot,'Importar ('+selected.size+')',()=>read([...selected.values()])).disabled=!selected.size
   }
   async function read(items){
    locked=true;const files=[];
    try{
     for(const item of items){
      status.textContent='Lendo '+item.name+'…';
      files.push(await GrimorioAndroidFiles.readPicked(item.key,image))
     }
     finish(files)
    }finally{locked=false}
   }
   async function refresh(){
    const rev=++revision,dir=stack.at(-1);
    const sorted=items=>items.sort((a,b)=>Number(b.folder)-Number(a.folder)||(order.value==='date'?b.modified-a.modified:0)||a.name.localeCompare(b.name,'pt-BR',{numeric:true}));
    q('strong').textContent=dir?.name||(image?'Escolher imagens':folder?'Pasta de destino':'Importar JSON');
    list.replaceChildren();nav.replaceChildren();observer?.disconnect();queue=[];updateFooter();
    status.textContent='Consultando…';list.style.setProperty('--cols',size.value);
    if(image)for(const [id,label] of [['photos','Todas'],['folders','Pastas']]){
     const b=button(nav,label,()=>{stack=[];tab=id;return refresh()});b.setAttribute('aria-pressed',String(id===tab))
    }
    try{
     let rows=[];
     if(image&&!dir){
      photos??=await api.listFiles({mode:'photos',hidden:hidden.checked});
      if(rev!==revision)return;
      if(!photos.allowed)button(nav,'Permitir fotos',async()=>{await api.allowPhotos();photos=null;await refresh()});
      if(tab==='photos')rows=[...photos.items];
      else{
       const albums=new Map();
       for(const item of photos.items){
        if(!albums.has(item.bucket))albums.set(item.bucket,{name:item.album,folder:true,modified:item.modified,images:[]});
        albums.get(item.bucket).images.push(item)
       }
       rows=[...albums.values()]
      }
     }
     if(tab==='folders'){
      if(dir?.images)rows=[...dir.images];
      else rows.push(...(await api.listFiles({mode,parent:dir?.key||'',hidden:hidden.checked})).items)
     }
     if(rev!==revision)return;
     status.textContent=stack.map(d=>d.name).join(' › ')||(image&&tab==='folders'?'Álbuns e pastas autorizadas':folder?context.name:'');
     if(!rows.length)status.textContent=image&&tab==='photos'?'Sem fotos disponíveis. Permita o acesso ou autorize uma pasta em Pastas.':'Nenhum item disponível. Confira as permissões da pasta.';
     const grid=image&&rows.every(r=>!r.folder);
     list.classList.toggle('thumbnails',grid);
     observer=new IntersectionObserver(events=>{
      for(const {target,isIntersecting} of events){
       target.visible=isIntersecting;
       if(isIntersecting)queue.push(target);else target.removeAttribute('src')
      }
      pump()
     },{root:list,rootMargin:'120px'});
     sorted(rows);let index=0;
     function page(){
      for(const item of rows.slice(index,index+100)){
       const label=item.images?item.name+' ('+item.images.length+')':item.name;
       const b=button(list,grid?'':label,el=>{
        if(item.folder){stack.push(item);return refresh()}
        if(!multiple)return read([item]);
        if(selected.has(item.key))selected.delete(item.key);else selected.set(item.key,item);
        el.setAttribute('aria-pressed',String(selected.has(item.key)));updateFooter()
       });
       b.setAttribute('aria-label',label);
       if(item.folder){
        if(item.images)preview(b,item.images[0]);else b.classList.add('directory')
       }else if(image){preview(b,item);b.setAttribute('aria-pressed',String(selected.has(item.key)))}
      }
      index+=100;
      if(index<rows.length)button(list,'Ver mais',b=>{b.remove();page()}).className='more'
     }
     page();list.scrollTop=0
    }catch(e){if(rev===revision)status.textContent=e.message||'Pasta indisponível.'}
   }
   document.body.append(panel);panel.showModal();refresh()
  })
 }
 function image(input,context={}){
  if(!native()){input.click();return}
  if(typeof noteEditMode!=='undefined'&&noteEditMode){
   if(flushNoteDraft(true))context.note=String(noteEditDraft.id)
  }
  choose('image',{...context,utility:activeUtility,type:'image'},input.multiple).then(files=>{
   if(!files){input.dispatchEvent(new Event('cancel'));return}
   const transfer=new DataTransfer();for(const f of files)transfer.items.add(f);
   input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))
  }).catch(e=>toast(e.message,3500,'error'))
 }
 async function json(kind,folder){
  const files=await (native()?choose('json',{type:kind,folder}):system('.json,application/json'));
  return files?.[0]||null
 }
 async function destination(name){
  if(!native())return null;
  const key=await choose('folder',{type:'output',name,note:typeof viewingNoteId!=='undefined'&&!$('#noteViewer')?.classList.contains('hidden')?viewingNoteId:null,utility:activeUtility});
  if(key===null)throw Object.assign(Error('Seleção cancelada.'),{code:'CANCELLED'});
  return key
 }
 function openUtility(name){
  setUtility('Utilidades');renderUtilities();
  const tile=[...document.querySelectorAll('#utilityGrid .utility-tile')].find(el=>el.textContent.trim()===name);
  tile?.click()
 }
 function recover(){
  if(!native())return;
  let state;try{state=JSON.parse(localStorage.getItem(pending))}catch{}
  if(!state)return;
  remember(null);
  if(Date.now()-state.time>86400000)return;
  showConfirm('Operação interrompida','O Android reiniciou o Grimório. Deseja retomar a seleção?',async()=>{
   if(state.type==='folder'){setUtility('Backup');showLocalBackups();return}
   if(state.type==='note'){const file=await json('note',state.folder);if(file)importSingleNote(file,state.folder);return}
   if(state.type==='backup'){importBackupFromOtherLocation();return}
   if(state.type==='inspect'){const file=await json('inspect');if(file)inspectLocalBackupFile(file);return}
   if(state.type==='tree'){openUtility('Vínculos');window.PergaminhosVinculosOptionAction('import');return}
   if(state.type==='timeline'){openUtility('Cronologia');window.GrimorioChronology.menuAction('import');return}
   if(state.note!=null){
    const id=String(state.note),n=noteItems.find(x=>String(x.id)===id);
    setUtility('Pergaminhos');
    if(state.type==='output'&&n){
     openNoteViewer(n.id);const ext=state.name.split('.').pop().toLowerCase();
     if(['pdf','txt','json','docx','html'].includes(ext))handleViewerNoteAction(ext);return
    }
    const row=readNoteDrafts().find(x=>x.id===id);
    if(row)resumeNoteDraft(row);else if(n){openNoteViewer(n.id);openNoteEditor(n,'content',false)}
    if(!noteEditMode||String(noteEditDraft.id)!==id)return;
    const group=[...editableBody.querySelectorAll('.illustrated-group')].find(g=>state.group&&g.dataset.sheetImageId===state.group);
    if(group){illustratedImageApi.chooseImage(group,'files');return}
    const slot=[...editableBody.querySelectorAll('[data-photo-slot]')].find(g=>state.slot&&g.dataset.photoSlot===state.slot);
    if(slot){choosePhotoSlot(slot,'files');return}
    if(Number.isInteger(state.replace)&&state.replace>=0){
     const target=editableBody.querySelectorAll('[data-editor-image="true"]:not([data-photo-slot])')[state.replace];
     if(ordinaryImageEditable(target)){chooseEditorImage(true,ordinaryImageContext(true,target));return}
    }
    if(state.path){
     try{
      let node=editableBody;for(const i of state.path)node=node.childNodes[i];
      const range=document.createRange();range.setStart(node,state.offset);range.collapse(true);
      if(dividerInsertionPoint(range)){savedImageInsertRange=range;chooseEditorImage();return}
     }catch{}
    }
    toast('Confira a nota e selecione novamente o local da imagem.',4000,'info');return
   }
   if(state.type==='image'&&['Cronologia','Vínculos','Calendário'].includes(state.utility)){
    openUtility(state.utility);toast('Abra o item para escolher a imagem novamente.',4000,'info')
   }else if(state.type==='image'){
    openUtility('Galeria');document.querySelector('[data-folder="library"]')?.click();document.querySelector('[data-add-gallery]')?.click()
   }else if(['Cronologia','Vínculos'].includes(state.utility)){
    openUtility(state.utility);toast('Abra o projeto para repetir a exportação.',3500,'info')
   }
   else toast('Selecione novamente o arquivo a exportar.',3500,'info')
  },{label:'Retomar',destructive:false})
 }
 function caret(range){
  if(!range)return {};
  const path=[];let node=range.startContainer;
  while(node&&node!==editableBody){path.unshift([...node.parentNode.childNodes].indexOf(node));node=node.parentNode}
  return {path,offset:range.startOffset}
 }
 return {image,json,destination,caret,recover,
  folderPending(start){if(start)remember({type:'folder'});else remember(null)},
  back(){if(!current)return false;current.back();return true},release(){remember(null);if(native())native().releaseEntries().catch(()=>{})}}
})();

// Keep rich content inside the app. Never interpret HTML from the system clipboard.
window.GrimorioNoteTools=(()=>{
 'use strict';
 let clipboard='';
 const writable=()=>noteEditMode&&canEditElement('matrix')&&!sheetEditing();
 function menu(icons){
  let html=noteEditMode?'':noteMenuItem('select-text','Selecionar tudo',icons.copy);
  html+=noteMenuItem('blocks','Selecionar elementos',icons.duplicate);
  if(clipboard&&writable())html+=noteMenuItem('paste-blocks','Colar elementos',icons.copy);
  return html
 }
 function selectText(){
  const r=document.createRange();r.selectNodeContents(editableBody);
  const s=getSelection();s.removeAllRanges();s.addRange(r)
 }
 function freshIds(root){
  for(const [key,type] of Object.entries({sheetImageId:'image-group',sheetChoiceId:'choice',chartId:'chart',photoSlot:'photo'})){
   for(const el of root.querySelectorAll('[data-'+key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())+']'))el.dataset[key]=newPermanentId(type)
  }
  for(const el of root.querySelectorAll('[data-note-field]')){
   const f=readNoteField(el);if(f)drawNoteField(el,{...f,id:newNoteFieldId()})
  }
  for(const el of root.querySelectorAll('[data-note-answer]')){
   const a=readPresetAnswer(el);if(a)drawPresetAnswer(el,{...a,id:newPermanentId('answer')},el.dataset.answerSelected)
  }
 }
 function summary(node){
  const type=[['.illustrated-grid','Grade de imagens'],['.illustrated-list','Lista ilustrada'],['table','Tabela'],['[data-note-webchart]','Gráfico'],['[data-note-divider]','Divisor'],['[data-note-field]','Campo'],['[data-photo-slot]','Espaço para imagem'],['img','Imagem']].find(([s])=>node.matches?.(s)||node.querySelector?.(s));
  const text=node.textContent.replace(/[\u200b\ufeff]/g,'').trim().slice(0,100);
  return [type?.[1],text].filter(Boolean).join(' · ')||'Linha em branco'
 }
 function open(pasting){
  const draft=noteEditDraft,editing=noteEditMode,source=document.createElement('div');
  const snapshot=editing?editorSnapshot().html:activeViewerNote()?.contentHtml;
  source.innerHTML=editing?GrimorioMedia.unpack(snapshot):snapshot||editableBody.innerHTML;
  const nodes=[...source.childNodes],selected=new Set();
  const panel=document.createElement('dialog');panel.className='grim-panel block-picker';
  panel.innerHTML='<header><button type="button" data-block-close aria-label="Fechar">×</button><strong></strong></header><section></section><footer></footer>';
  const head=panel.querySelector('strong'),list=panel.querySelector('section'),foot=panel.querySelector('footer');
  const close=()=>panel.close();
  panel.onclose=()=>panel.remove();panel.querySelector('button').onclick=close;
  function button(parent,label,fn){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b
  }
  function chosen(){return nodes.filter(n=>selected.has(n))}
  function html(){
   const box=document.createElement('div');
   for(const node of chosen())box.append(node.cloneNode(true));
   return box.innerHTML
  }
  function change(action,anchor){
   if(!writable()||draft!==noteEditDraft||snapshot!==editorSnapshot().html){close();toast('A nota mudou. Selecione os elementos novamente.');return}
   const remove=['cut','move'].includes(action);
   if(remove&&chosen().some(n=>n.matches?.('[data-text-locked="true"]')||n.querySelector?.('[data-text-locked="true"]'))){
    close();toast('Desbloqueie o texto antes de movê-lo.');return
   }
   if(action==='cut')clipboard=html();
   if(remove)for(const n of chosen())n.remove();
   if(action!=='cut'){
    const part=document.createDocumentFragment();
    if(action==='move')part.append(...chosen());
    else{
     const t=document.createElement('template');t.innerHTML=action==='paste'?clipboard:html();
     freshIds(t.content);part.append(t.content)
    }
    source.insertBefore(part,anchor||null)
   }
   close();recordEditorHistory();writeEditorContent(source.innerHTML||'<br>');recordEditorHistory();
   toast(action==='cut'?'Elementos recortados.':'Nota atualizada.',1800,'success')
  }
  function row(n,fn){
   const b=button(list,summary(n),fn),img=n.matches?.('img')?n:n.querySelector?.('img');
   if(img){const thumb=document.createElement('img');thumb.src=img.src;thumb.alt='';b.prepend(thumb)}
   return b
  }
  function destination(action){
   head.textContent='Inserir antes de…';list.replaceChildren();foot.replaceChildren();
   for(const n of nodes)if(!selected.has(n))row(n,()=>change(action,n));
   button(foot,'No fim da nota',()=>change(action,null));list.scrollTop=0
  }
  if(pasting)destination('paste');
  else{
   const update=()=>{
    head.textContent=selected.size?selected.size+' selecionado(s)':'Selecionar elementos';
    for(const b of foot.children)b.disabled=!selected.size
   };
   for(const n of nodes){
    const b=row(n,()=>{if(selected.has(n))selected.delete(n);else selected.add(n);b.setAttribute('aria-pressed',String(selected.has(n)));update()});
    b.setAttribute('aria-pressed','false')
   }
   button(foot,'Copiar',()=>{clipboard=html();close();toast('Na nota de destino, use Editar → Opções → Colar elementos.',4200,'success')});
   if(writable()){
    button(foot,'Recortar',()=>change('cut'));
    button(foot,'Duplicar',()=>change('duplicate',chosen().at(-1).nextSibling));
    button(foot,'Mover',()=>destination('move'))
   }
   update()
  }
  document.body.append(panel);panel.showModal()
 }
 function handle(action){
  if(!['select-text','blocks','paste-blocks'].includes(action))return false;
  closePopovers();
  if(action==='select-text')selectText();
  else if(action==='blocks'||clipboard&&writable())open(action==='paste-blocks');
  return true
 }
 document.addEventListener('keydown',e=>{
  if(!noteEditMode&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&editableBody.getClientRects().length&&
    !e.target.closest('input,textarea,[contenteditable="true"],dialog')&&(editableBody.contains(getSelection()?.anchorNode)||editableBody.contains(e.target))){
   e.preventDefault();selectText()
  }
 });
 return {handle,menu}
})();

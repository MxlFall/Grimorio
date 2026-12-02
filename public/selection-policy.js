/* Prevent native selection on labels, menus, and locked content without blocking editing. */
(()=>{
'use strict';
function isEditable(node){
 const el=node?.nodeType===3?node.parentElement:node;
 if(!el?.closest)return false;
 if(el.closest('#viewerNoteTitle')||el.closest('#viewerNoteBody[contenteditable="false"]')&&!el.closest('button,select,input,textarea,[role="button"],img'))return true;
 const field=el.closest('input,textarea');
 if(field)return !field.closest('[data-text-locked="true"]')&&!field.readOnly&&!field.disabled&&(field.tagName==='TEXTAREA'||!['checkbox','radio','range','button','submit','file','color','hidden','reset','image'].includes(field.type));
 return el.isContentEditable===true&&!el.closest('button,select,[data-text-locked="true"]');
}
document.addEventListener('selectstart',event=>{if(!isEditable(event.target))event.preventDefault()},true);
})();
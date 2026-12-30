/* Exportação local de Pergaminhos. Nenhum conteúdo é enviado a servidor. */
(()=>{
'use strict';
const Q=s=>document.querySelector(s), E=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
const esc=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'\ufffd').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const fileName=n=>String(n.title||'Sem título').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,120);
const css= 'html{box-sizing:border-box}*,*:before,*:after{box-sizing:inherit} .grim-export-paper{font:15px/1.5 Arial,sans-serif;overflow-wrap:anywhere;white-space:normal;background:#fff;color:#222;padding:0;max-width:100%}.grim-export-title{font:700 24px/1.25 Georgia,serif;margin:0 0 20px;white-space:pre-wrap;overflow-wrap:anywhere}.grim-export-body{white-space:pre-wrap;line-height:1.5;word-spacing:normal;letter-spacing:normal}.grim-export-body p,.grim-export-body div:not([class]){margin:0;line-height:inherit}.grim-export-body img{max-width:100%;height:auto;object-fit:contain}.grim-export-body .editor-image-block{display:block;width:100%;clear:both;line-height:0;margin:8px 0;break-inside:avoid}.grim-export-body .editor-image-block img{display:block}.grim-export-body table{border-collapse:collapse;max-width:100%;width:auto;margin:8px auto;white-space:normal}.grim-export-body td,.grim-export-body th{border:1px solid currentColor;padding:5px;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}.grim-export-body tr{break-inside:avoid}.grim-export-body th{font-weight:700}.grim-export-body ul,.grim-export-body ol{padding-left:24px;margin:4px 0}.grim-export-body blockquote{margin:6px 0 6px 16px;padding-left:10px;border-left:2px solid currentColor}.grim-export-body .illustrated-list{display:block;width:100%;margin:8px 0}.grim-export-body .illustrated-grid [data-layout=wide],.grim-export-body .illustrated-grid [data-layout=left],.grim-export-body .illustrated-grid [data-layout=right]{grid-column:span 2}.grim-export-body .illustrated-grid .illustrated-group[data-layout=left]{flex-direction:row}.grim-export-body .illustrated-grid .illustrated-group[data-layout=right]{flex-direction:row-reverse}.grim-export-body .illustrated-grid .illustrated-group[data-layout=blank]{visibility:hidden}.grim-export-body .illustrated-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:8px 0}.grim-export-body .illustrated-group{display:flex;align-items:flex-start;gap:8px;margin:5px 0;break-inside:avoid}.grim-export-body .illustrated-grid .illustrated-group{flex-direction:column;align-items:center;text-align:center}.grim-export-body .illustrated-image-preview{width:72px;height:auto;object-fit:cover}.grim-export-body .illustrated-text{min-width:0;overflow-wrap:anywhere}.grim-export-body .note-webchart-block,.grim-export-body figure{break-inside:avoid}.grim-export-body svg{max-width:100%;height:auto}.grim-export-body .export-missing{display:inline-block;min-width:72px;padding:6px;border:1px dashed #999;font-size:12px;color:#666;line-height:1.4}.grim-export-body .export-check{font-weight:bold;margin-right:5px}.grim-export-body .export-note-field{white-space:pre-wrap}.grim-export-body hr{border:0;border-top:1px solid currentColor;margin:8px 0}.grim-export-attachments{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px}.grim-export-attachments img{width:calc(50% - 4px);height:auto;object-fit:contain}.grim-export-body [style*="text-align: justify"]{text-align-last:start}';
const overlayCSS=css+'#grimNoteExport{position:fixed;inset:0;z-index:2147483001;background:var(--paper,#f1ede4);color:var(--ink,#302a24);display:flex;flex-direction:column;overflow:hidden;font:13px/1.35 system-ui,sans-serif}#grimNoteExport header{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px;background:var(--accent,#806344);color:var(--on-accent,#fff);padding-top:calc(8px + env(safe-area-inset-top))}#grimNoteExport header strong{flex:1 1 130px}#grimNoteExport button{border:1px solid var(--line,#b8aa98);border-radius:5px;background:var(--paper-light,#faf7f1);color:var(--ink,#302a24);padding:7px 9px;min-height:34px;font:600 12px system-ui,sans-serif;cursor:pointer}#grimNoteExport button:disabled{opacity:.5}#grimNoteExport .export-scroll{flex:1;min-height:0;overflow:auto;padding:10px 12px 22px}#grimNoteExport .grim-export-paper{margin:0 auto;max-width:794px;width:100%;padding:20px;min-height:200px;box-shadow:0 2px 8px #0002}#grimNoteExport .export-status{padding:7px 12px;margin:0;font-size:12px;color:var(--muted,#806344);background:var(--paper-light,#faf7f1);white-space:pre-wrap}#grimNoteExport [hidden]{display:none!important}@media print{@page{size:A4;margin:14mm}html.grim-export-print,html.grim-export-print body{height:auto!important;overflow:visible!important;min-height:0!important;background:#fff!important;position:static!important}body.grim-export-printing>*:not(#grimNoteExport){display:none!important}body.grim-export-printing #grimNoteExport{display:block!important;position:static!important;inset:auto!important;height:auto!important;overflow:visible!important;background:#fff!important;color:#222!important}body.grim-export-printing #grimNoteExport header,body.grim-export-printing #grimNoteExport .export-status{display:none!important}body.grim-export-printing #grimNoteExport .export-scroll{display:block!important;overflow:visible!important;padding:0!important;height:auto!important}body.grim-export-printing #grimNoteExport .grim-export-paper{display:block!important;box-shadow:none!important;max-width:none!important;width:auto!important;padding:0!important;min-height:0!important;margin:0!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
const pdfControlsCSS='#grimNoteExport .grim-pdf-options{padding:7px 10px;display:grid;gap:6px;background:var(--paper-light);border-bottom:1px solid var(--line)}#grimNoteExport .grim-pdf-options fieldset{margin:0;padding:0;min-width:0;border:0;display:flex;flex-wrap:wrap;gap:4px;align-items:center}#grimNoteExport .grim-pdf-options legend{font:500 11px system-ui;color:var(--muted);margin-bottom:3px}#grimNoteExport .grim-pdf-options button{font-size:11px;min-height:30px;padding:4px 8px;flex:1 1 auto}#grimNoteExport .grim-pdf-options button.is-current{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}#grimNoteExport .grim-pdf-stage{position:relative;margin:0 auto}#grimNoteExport .grim-pdf-stage .grim-export-paper{width:var(--pdf-w);max-width:none;min-height:var(--pdf-h);padding:var(--pdf-m);margin:0;transform-origin:top left;box-sizing:border-box}';
function installStyle(){if(!Q('#grimNoteExportStyles')){const st=E('style',overlayCSS+pdfControlsCSS);st.id='grimNoteExportStyles';document.head.append(st)}}
function missing(label='Imagem indisponível'){const e=E('span','['+label+']');e.className='export-missing';return e}
function waitImage(img){return new Promise(resolve=>{if(img.complete){resolve(img.naturalWidth>0);return}const done=()=>{clearTimeout(timer);img.removeEventListener('load',done);img.removeEventListener('error',done);resolve(img.naturalWidth>0)};const timer=setTimeout(done,5000);img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true})})}
function setStyle(target,source,props){if(!source)return;const c=getComputedStyle(source);for(const k of props){const v=c[k];if(v)target.style[k]=v}}
const textProps=['fontFamily','fontSize','fontWeight','fontStyle','color','backgroundColor','textDecorationLine','textDecorationColor','textAlign','verticalAlign','lineHeight'];
function safeClone(source){const clone=source.cloneNode(true),orig=[source,...source.querySelectorAll('*')],copies=[clone,...clone.querySelectorAll('*')];for(let i=0;i<copies.length;i++){const c=copies[i],o=orig[i];if(!o||!c.style)continue;if(!['SVG','PATH','CIRCLE','LINE','POLYGON','POLYLINE','G','RECT','TEXT','TSPAN'].includes(c.tagName.toUpperCase()))setStyle(c,o,textProps);else{const cs=getComputedStyle(o);for(const k of ['fill','stroke','strokeWidth','fontFamily','fontSize','fontWeight','color','opacity'])if(cs[k])c.style[k]=cs[k]}if(c.tagName==='IMG'){c.removeAttribute('loading');c.loading='eager';const src=o.getAttribute('src')||'';if(/^grim-media-v1:/.test(src)){try{c.src=window.GrimorioMedia.unpack(src)}catch(_){c.removeAttribute('src')}}else if(src)c.src=src}}
 return clone}
function sanitise(root){for(const el of [...root.querySelectorAll('script,iframe,object,embed,link,meta,style,video,audio,canvas,form')])el.remove();for(const el of [root,...root.querySelectorAll('*')]){for(const a of [...el.attributes])if(/^on/i.test(a.name)||['contenteditable','tabindex','autofocus','srcdoc','srcset','ping','formaction','draggable','inputmode','spellcheck','aria-readonly','role'].includes(a.name))el.removeAttribute(a.name);if(el.hasAttribute('id'))el.removeAttribute('id');if(el.tagName==='A'){const href=el.getAttribute('href')||'';if(!/^https?:\/\//i.test(href))el.removeAttribute('href');el.removeAttribute('target')}if(el.style){for(const name of [...el.style])if(/url\s*\(|expression\s*\(/i.test(el.style.getPropertyValue(name)))el.style.removeProperty(name);if(el.style.position==='fixed'||el.style.position==='sticky')el.style.position='static';el.style.removeProperty('min-height');el.style.removeProperty('max-height');el.style.removeProperty('overflow');el.style.removeProperty('z-index');el.style.removeProperty('pointer-events');if(el.classList.contains('note-body-editable'))el.classList.remove('note-body-editable')}}
}
async function prepare(n){
 installStyle();
 const paper=E('article'),heading=E('h1',n.title||'Sem título'),body=E('div');paper.className='grim-export-paper';heading.className='grim-export-title';body.className='grim-export-body';
 const live=Q('#viewerNoteBody'),liveTitle=Q('#viewerNoteTitle'),visible=live&&live.getClientRects().length&&String(typeof viewingNoteId==='undefined'?'':viewingNoteId)===String(n.id)&&!noteEditMode;
 if(visible){const clone=safeClone(live);body.append(...clone.childNodes);setStyle(body,live,['fontFamily','fontSize','color','lineHeight']);setStyle(heading,liveTitle,['fontFamily','fontSize','fontWeight','fontStyle','color','textAlign','textDecorationLine'])}
 else if(n.contentHtml){const tpl=E('template');tpl.innerHTML=window.GrimorioMedia.unpack(n.contentHtml);body.append(tpl.content.cloneNode(true))}
 else body.textContent=String(n.content||'');
 body.style.fontFamily=n.defaultFont||body.style.fontFamily||'Arial,sans-serif';body.style.fontSize=n.defaultFontSize?Number(n.defaultFontSize)+'px':body.style.fontSize||'15px';body.style.color=n.defaultFontColor||body.style.color||(typeof noteDefaultInk==='function'?noteDefaultInk(n):'#222');body.style.lineHeight='1.5';if(n.defaultBackground)paper.style.backgroundColor=n.defaultBackground;else if(typeof noteDefaultPaper==='function')paper.style.backgroundColor=noteDefaultPaper(n);else if(visible)paper.style.backgroundColor=getComputedStyle(Q('#noteViewer')).backgroundColor;heading.style.color=n.titleColor||heading.style.color||body.style.color;heading.style.fontFamily=n.titleFont||heading.style.fontFamily||'Georgia,serif';
 // Static form values, selected responses, explanations and checks; never export editing buttons.
 for(const b of [...body.querySelectorAll('[data-note-field]')]){let f;try{f=JSON.parse(b.dataset.noteField)}catch(_){}const el=E(f?.multiline?'div':'span',f?.value||'');el.className='export-note-field';for(const k of textProps)if(b.style[k])el.style[k]=b.style[k];b.replaceWith(el)}
 for(const b of body.querySelectorAll('.cbx')){const mark=E('span',({'0':'□','1':'✓','2':'✕'})[b.dataset.s]||'□');mark.className='export-check';b.replaceWith(mark)}
 for(const b of body.querySelectorAll('[data-note-explanation]')){const txt=b.dataset.noteExplanation;if(txt){const e=E('span',' ('+txt+')');e.style.fontStyle='italic';b.replaceWith(e)}else b.remove()}
 for(const b of body.querySelectorAll('.answer-value')){const el=E('span',b.textContent);b.replaceWith(el)}
 for(const b of body.querySelectorAll('button,input,textarea,.note-field-edit,.photo-slot-edit,.note-webchart-edit,.sheet-repeat-add,.sheet-repeat-remove,[data-element-apply]'))b.remove();
 for(const b of body.querySelectorAll('[data-field-caret-line]'))if(!b.textContent.replace(/[\u200b\ufeff\s]/g,'')&&!b.querySelector('img,svg,table'))b.remove();
 for(const b of body.querySelectorAll('[data-photo-slot]'))if(!b.querySelector('img'))b.append(missing('Espaço para imagem'));
 for(const b of body.querySelectorAll('.illustrated-group'))if(b.dataset.layout==='blank')b.replaceChildren();else if(!b.querySelector('img'))b.prepend(missing('Sem imagem'));
 const attached=new Set([...body.querySelectorAll('img')].map(i=>i.getAttribute('src')));
 for(const raw of Array.isArray(n.photos)?n.photos:[]){if(typeof raw!=='string'||!raw)continue;let src;try{src=window.GrimorioMedia.unpack(raw)}catch(_){continue}if(attached.has(src))continue;let gallery=body.querySelector('.grim-export-attachments');if(!gallery){gallery=E('div');gallery.className='grim-export-attachments';body.append(gallery)}const im=E('img');im.src=src;im.alt='Imagem anexada';gallery.append(im);attached.add(src)}
 sanitise(body);paper.append(heading,body);
 let unavailable=0;await Promise.all([...body.querySelectorAll('img')].map(async im=>{const src=im.getAttribute('src')||'';if(!src||!/^data:image\//i.test(src)){im.replaceWith(missing(im.alt||'Imagem indisponível'));unavailable++;return}try{if(window.GrimorioMedia.describe(src).missing)unavailable++}catch(_){}if(!await waitImage(im)){im.replaceWith(missing(im.alt||'Imagem indisponível'));unavailable++}}));
 const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);let node;while(node=walk.nextNode())node.data=node.data.replace(/[\u200b\ufeff]/g,'');
 return {paper,body,heading,unavailable};
}
function fontBytes(asset){return Uint8Array.from(atob(asset.data),ch=>ch.charCodeAt(0))}
function sfntInfo(asset){
 if(!['ttf','otf'].includes(asset.ext))return null;
 const bytes=fontBytes(asset),v=new DataView(bytes.buffer);if(bytes.length<12)return null;
 const tables=v.getUint16(4);if(12+tables*16>bytes.length)return null;
 let flags=null;for(let i=0;i<tables;i++){const pos=12+i*16;if(v.getUint32(pos)!==0x4f532f32)continue;const offset=v.getUint32(pos+8),len=v.getUint32(pos+12);if(len>=10&&offset+len<=bytes.length)flags=v.getUint16(offset+8)}
 return {flags,bytes}
}
function canEmbed(asset,kind){
 const info=sfntInfo(asset);if(!info)return kind==='html'&&['woff','woff2'].includes(asset.ext);if(info.flags===null)return false;
 const f=info.flags;if(f&0x2||f&0x200)return false;
 if(kind==='pdf'&&(f&0x100))return false;
 if(kind==='docx')return asset.ext==='ttf'&&((f&0x000e)===0||!!(f&0x8));
 if(kind==='html'&&(f&0x4)&&!(f&0x8))return false;
 return true
}
async function exportFonts(paper,kind){
 const assets=await window.GrimorioFonts.exportAssets(paper.outerHTML);
 return assets.filter(asset=>canEmbed(asset,kind))
}
function htmlFontCss(assets){const mime={ttf:'font/ttf',otf:'font/otf',woff:'font/woff',woff2:'font/woff2'};return assets.map(a=>'@font-face{font-family:"'+a.id+'";src:url(data:'+mime[a.ext]+';base64,'+a.data+');font-style:normal;font-weight:normal;font-display:swap}').join('')}
function htmlString(n,paper,fontCss=''){return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(n.title||'Sem título')+'</title><style>'+fontCss+css+'body{margin:0;padding:24px;background:#eee}.grim-export-paper{width:min(100%,794px);margin:auto;padding:24px}@media print{@page{size:A4;margin:14mm}body{padding:0;background:#fff}.grim-export-paper{width:auto;max-width:none;padding:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>'+paper.outerHTML+'</body></html>'}
async function html(n){const d=await prepare(n),fonts=await exportFonts(d.paper,'html'),saved=await downloadNoteFile(fileName(n)+'.html',htmlString(n,d.paper,htmlFontCss(fonts)),'text/html;charset=utf-8');if(d.unavailable)toast(d.unavailable+' imagem(ns) indisponível(is) foram sinalizadas.',4500,'info');return saved}
function closePreview(){Q('#grimExportPageRule')?.remove();Q('#grimNoteExport')?.remove();document.body.classList.remove('grim-export-printing');document.documentElement.classList.remove('grim-export-print');document.body.style.removeProperty('overflow')}
function screenGeometry(){
 const body=Q('#viewerNoteBody'),viewer=Q('#noteViewer'),rect=body?.getBoundingClientRect(),v=viewer?.getBoundingClientRect();
 const visible=rect?.width>0&&v?.width>0,margin=visible?Math.max(10,Math.min(32,parseFloat(getComputedStyle(viewer).paddingLeft)||17)):17;
 const width=visible?Math.round(rect.width+2*margin):Math.max(280,Math.min(754,Math.round(innerWidth)));
 const height=Math.max(420,Math.min(1800,Math.round(window.visualViewport?.height||innerHeight||844)));
 return {width,height,margin};
}
function pageGeometry(format,screen={}){
 const w=format==='screen'?screen.width:format==='landscape'?1122.52:793.7,h=format==='screen'?screen.height:format==='landscape'?793.7:1122.52,m=format==='screen'?screen.margin:52.91;
 return {width:w,height:h,margin:m,contentWidth:w-2*m,maxHeight:h-2*m,format};
}
function paperColor(paper){
 const c=paper.style.backgroundColor;if(visibleColor(c))return c;
 const note=Q('#noteViewer'),theme=getComputedStyle(document.body).getPropertyValue('--paper').trim();
 return (note&&visibleColor(getComputedStyle(note).backgroundColor)?getComputedStyle(note).backgroundColor:theme)||'#fff';
}
function brightness(c){const m=String(c).match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);return m&&m.length===4 ? .2126*Number(m[1])+.7152*Number(m[2])+.0722*Number(m[3]) : 0}
function applyPdfAppearance(paper,source,background){
 paper.style.backgroundColor=background==='white'?'#fff':paperColor(source);
 if(background!=='white')return;
 for(const el of paper.querySelectorAll('.grim-export-title,.grim-export-body,.grim-export-body *')){
  if(!el.style||brightness(el.style.color)<=185||visibleColor(el.style.backgroundColor))continue;
  let colored=false;for(let par=el.parentElement;par&&par!==paper;par=par.parentElement){if(visibleColor(par.style.backgroundColor)){colored=true;break}}
  if(!colored)el.style.color='#242424';
 }
}
function pdf(n){
 const screen=screenGeometry(),android=window.GrimorioAndroidFiles?.isAndroid()===true;
 return prepare(n).then(d=>{
 closePreview();
 const overlay=E('section');overlay.id='grimNoteExport';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Exportar PDF');
 const head=E('header'),title=E('strong','Exportar PDF'),print=E('button','Imprimir / salvar'),download=E('button',android?'Salvar PDF':'Baixar PDF'),back=E('button','Voltar');for(const b of [print,download,back])b.type='button';back.dataset.pdfBack='true';head.append(title,print,download,back);
 const controls=E('div');controls.className='grim-pdf-options';
 function choices(label,name,values){const g=E('fieldset');g.append(E('legend',label));for(const [v,t] of values){const b=E('button',t);b.type='button';b.dataset.pdfOption=name;b.dataset.value=v;g.append(b)}controls.append(g);return g}
 choices('Formato da página','format',android?[['a4','A4 retrato'],['landscape','A4 paisagem']]:[['a4','A4 retrato'],['landscape','A4 paisagem'],['screen','Tela do aplicativo']]);
 choices('Fundo','background',[['white','Branco'],['original','Cor da nota']]);
 const status=E('p');status.className='export-status';status.setAttribute('role','status');
 const scroll=E('div');scroll.className='export-scroll';const stage=E('div');stage.className='grim-pdf-stage';scroll.append(stage);overlay.append(head,controls,status,scroll);document.body.append(overlay);document.body.style.overflow='hidden';
 const style=E('style');style.id='grimExportPageRule';document.head.append(style);
 let format='a4',background='white',geometry=pageGeometry(format,screen),paper=null,busy=false;
 function fit(){if(!paper)return;const scale=Math.min(1,Math.max(1,scroll.clientWidth-24)/geometry.width);paper.style.transform='scale('+scale+')';stage.style.width=(geometry.width*scale)+'px';stage.style.height=(Math.max(geometry.height,paper.offsetHeight)*scale)+'px'}
 function refresh(){
  geometry=pageGeometry(format,screen);paper=d.paper.cloneNode(true);applyPdfAppearance(paper,d.paper,background);
  paper.style.setProperty('--pdf-w',geometry.width+'px');paper.style.setProperty('--pdf-h',geometry.height+'px');paper.style.setProperty('--pdf-m',geometry.margin+'px');stage.replaceChildren(paper);
  for(const b of controls.querySelectorAll('button')){const on=b.dataset.value===(b.dataset.pdfOption==='format'?format:background);b.setAttribute('aria-pressed',String(on));b.classList.toggle('is-current',on)}
  status.textContent=(format==='screen'?'Largura e proporção da tela atual. Notas longas continuam em outras páginas.':'Página A4 '+(format==='landscape'?'na horizontal.':'na vertical.'))+(d.unavailable?' '+d.unavailable+' imagem(ns) indisponível(is).':'')+(android?' Elementos inteiros são mantidos juntos. Tabelas longas quebram entre linhas. Salvar em Documents/Grimório.':' Baixar PDF respeita o formato escolhido.');
  const mm=x=>(x*25.4/96).toFixed(3)+'mm';
  style.textContent='@media print{@page{size:'+mm(geometry.width)+' '+mm(geometry.height)+';margin:'+mm(geometry.margin)+'}html.grim-export-print,body.grim-export-printing{background:'+paper.style.backgroundColor+'!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}body.grim-export-printing #grimNoteExport .grim-export-paper{width:'+mm(geometry.contentWidth)+'!important;max-width:none!important;min-height:0!important;transform:none!important;padding:0!important;background:'+paper.style.backgroundColor+'!important}body.grim-export-printing #grimNoteExport .grim-pdf-stage{width:auto!important;height:auto!important;margin:0!important}body.grim-export-printing #grimNoteExport .grim-pdf-options{display:none!important}}';
  fit();Promise.all([...paper.querySelectorAll('img')].map(waitImage)).then(fit)
 }
 controls.addEventListener('click',e=>{const b=e.target.closest('[data-pdf-option]');if(!b||busy)return;if(b.dataset.pdfOption==='format')format=b.dataset.value;else background=b.dataset.value;refresh()});
 const observer=new ResizeObserver(fit);observer.observe(scroll);
 back.onclick=()=>{if(busy)return;observer.disconnect();closePreview()};
 if(android){print.remove()}
 print.onclick=()=>{if(busy)return;document.body.classList.add('grim-export-printing');document.documentElement.classList.add('grim-export-print');const old=document.title;document.title=n.title||'Nota';try{window.print()}catch(e){status.textContent='A impressão não está disponível. Use Baixar PDF.'}finally{document.title=old;document.body.classList.remove('grim-export-printing');document.documentElement.classList.remove('grim-export-print')}};
 download.onclick=async()=>{if(busy)return;busy=true;for(const b of overlay.querySelectorAll('button'))b.disabled=true;status.textContent='Preparando o arquivo PDF…';try{const saved=android?await window.GrimorioAndroidFiles.savePdf(fileName(n)+'.pdf',writer=>nativePdf(paper,geometry,writer)):await downloadNoteFile(fileName(n)+'.pdf',await rasterPdf(paper,geometry),'application/pdf');status.textContent=saved?'PDF salvo em '+saved.path:'Arquivo PDF preparado.'}catch(e){console.error(e);status.textContent=e.code==='CANCELLED'?'Exportação cancelada.':'Não foi possível salvar o PDF: '+e.message+(android?'':'. Use Imprimir / salvar.')}finally{busy=false;for(const b of overlay.querySelectorAll('button'))b.disabled=false}};
 refresh();back.focus({preventScroll:true});return overlay
 })
}
function offscreen(paper,width=698){const host=E('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:'+width+'px;pointer-events:none;z-index:-1';const clone=paper.cloneNode(true);clone.style.width='100%';clone.style.maxWidth='none';clone.style.padding='0';clone.style.margin='0';host.append(clone);document.body.append(host);return {host,clone}}
async function svgImage(svg){const c=svg.cloneNode(true);c.setAttribute('xmlns','http://www.w3.org/2000/svg');const rect=svg.getBoundingClientRect(),view=svg.viewBox?.baseVal;const w=Math.max(1,Math.round(rect.width||view?.width||300)),h=Math.max(1,Math.round(rect.height||view?.height||200));c.setAttribute('width',w);c.setAttribute('height',h);const xml=new XMLSerializer().serializeToString(c),url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);const im=E('img');im.src=url;if(!await waitImage(im))throw Error('Gráfico não pôde ser convertido');return im}
async function pngBytes(img,max=1800){if(!await waitImage(img))throw Error('Imagem não disponível');const w=img.naturalWidth,h=img.naturalHeight,ratio=Math.min(1,max/Math.max(w,h)),c=E('canvas');c.width=Math.max(1,Math.round(w*ratio));c.height=Math.max(1,Math.round(h*ratio));const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);const b=await new Promise(resolve=>c.toBlob(resolve,'image/png'));c.width=c.height=1;if(!b)throw Error('Imagem não pôde ser convertida');return {data:new Uint8Array(await b.arrayBuffer()),width:w,height:h}}
const hex=c=>{const m=String(c||'').match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);return m?m.slice(1,4).map(v=>Math.min(255,+v).toString(16).padStart(2,'0')).join('').toUpperCase():'222222'};
const visibleColor=c=>c&&!['transparent','rgba(0, 0, 0, 0)'].includes(c);
// Work on the export clone only. Atomic blocks are never cropped by a page boundary.
const atomicSelector='img,svg,figure,.note-webchart-block,[data-note-webchart],.editor-image-block,.illustrated-group,[data-photo-slot]';
function fitPdfBlocks(root,geometry){
 const limit=geometry.maxHeight-12,width=geometry.contentWidth;
 for(const im of root.querySelectorAll('img,svg')){
  const r=im.getBoundingClientRect();if(!r.width||!r.height)continue;
  const ratio=Math.min(1,limit/r.height,width/r.width);
  if(ratio<1){im.style.setProperty('width',r.width*ratio+'px','important');im.style.setProperty('height',r.height*ratio+'px','important');im.style.setProperty('max-width','100%','important');im.style.setProperty('max-height','none','important');im.style.objectFit='contain'}
 }
 const blocks=[...root.querySelectorAll('table,'+atomicSelector)].reverse();
 for(const block of blocks){
  if(block.matches('img,svg'))continue;
  const r=block.getBoundingClientRect();if(!r.width||!r.height)continue;
  let target=r.height;
  if(block.matches('table')&&!block.querySelector('[rowspan]:not([rowspan="1"])')&&r.height>limit){
   target=Math.max(1,...[...block.rows].map(row=>row.getBoundingClientRect().height+4));
  }
  const scale=Math.min(1,limit/target,width/r.width);
  if(scale<1){block.style.zoom=String(scale*.995)}
 }
}
function pageRects(root,geometry){const base=root.getBoundingClientRect(),ops=[],breaks=[],protect=[];const rect=r=>({x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height});
 function walk(el){const c=getComputedStyle(el);if(c.display==='none'||c.visibility==='hidden')return;const box=rect(el.getBoundingClientRect());if(!box.w&&!box.h)return;
 let zoom=1;for(let node=el;node&&node!==root;node=node.parentElement){const value=parseFloat(getComputedStyle(node).zoom);if(Number.isFinite(value)&&value>0)zoom*=value}
 const fontSize=(parseFloat(c.fontSize)||15)*zoom,font=c.fontStyle+' '+c.fontWeight+' '+fontSize+'px '+c.fontFamily;
 const maxHeight=geometry?.maxHeight||Infinity,atomic=el.matches(atomicSelector)||el.matches('tr')||el.matches('table')&&box.h<=maxHeight;
 if(atomic&&box.h<=maxHeight){protect.push([box.y,box.y+box.h]);breaks.push(box.y,box.y+box.h)}
 if((el.matches('img,svg')||el.matches('tr'))&&box.h>maxHeight+0.1)throw Error('Um elemento excede a área útil da página. Escolha A4 retrato ou reduza o elemento.');
 if(visibleColor(c.backgroundColor))ops.push({kind:'rect',...box,fill:c.backgroundColor});
 for(const side of ['Top','Right','Bottom','Left']){const v=parseFloat(c['border'+side+'Width'])*zoom;if(v&&c['border'+side+'Style']!=='none'){const b={...box};if(side==='Top')b.h=v;else if(side==='Bottom'){b.y+=b.h-v;b.h=v}else if(side==='Left')b.w=v;else{b.x+=b.w-v;b.w=v}ops.push({kind:'rect',...b,fill:c['border'+side+'Color']})}}
 if(el.tagName==='IMG'){ops.push({kind:'image',...box,el});protect.push([box.y,box.y+box.h]);return}
 if(el.tagName.toUpperCase()==='SVG'){ops.push({kind:'svg',...box,el});protect.push([box.y,box.y+box.h]);return}
 if(el.tagName==='LI'){const list=el.parentElement,ordered=list?.tagName==='OL',n=[...list.children].indexOf(el)+1;ops.push({kind:'text',x:box.x-17,y:box.y,w:17,h:parseFloat(c.lineHeight)||20,text:ordered?n+'.':'•',font,color:c.color,sz:fontSize})}
 for(const n of el.childNodes){if(n.nodeType===1){walk(n);continue}if(n.nodeType!==3||!n.data)continue;const r=document.createRange(),data=n.data;const re=/\S+|[^\S\n]+/gu;let m;while(m=re.exec(data)){r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const rs=[...r.getClientRects()];if(rs.length<=1){if(!rs.length||!m[0].trim())continue;const b=rect(rs[0]);if(b.w&&b.h){ops.push({kind:'text',...b,text:m[0],font,color:c.color,sz:fontSize,deco:c.textDecorationLine});breaks.push(b.y+b.h);protect.push([b.y,b.y+b.h])}}
 else{let i=m.index;for(const ch of m[0]){const len=ch.length;r.setStart(n,i);r.setEnd(n,i+len);const b=rect(r.getBoundingClientRect());if(ch.trim()&&b.w&&b.h){ops.push({kind:'text',...b,text:ch,font,color:c.color,sz:fontSize,deco:c.textDecorationLine});breaks.push(b.y+b.h);protect.push([b.y,b.y+b.h])}i+=len}}}}
 if(/^(P|DIV|H[1-6]|TR|LI|TABLE|BLOCKQUOTE|FIGURE)$/.test(el.tagName))breaks.push(box.y+box.h)
 }walk(root);return {ops,breaks,protect,height:Math.ceil(base.height),width:base.width}}
// Android output uses PdfDocument; the WebView supplies only layout and image assets.
function nativeColor(value,ctx,cache){const key=value||'#222222';if(cache.has(key))return cache.get(key);ctx.fillStyle='#222222';ctx.fillStyle=key;const c=ctx.fillStyle,result=/^#[0-9a-f]{6}$/i.test(c)?c:'#'+hex(c);if(cache.size<512)cache.set(key,result);return result}
function fontFamily(font){const family=String(font||'').replace(/^.*?\b[\d.]+px\s*/,'').toLowerCase();if(/monospace|courier|consolas/.test(family))return 'monospace';if(/sans|arial|roboto|helvetica|verdana|tahoma|calibri/.test(family))return 'sans-serif';if(/serif|georgia|times|cinzel|garamond|palatino/.test(family))return 'serif';return 'sans-serif'}
function encodeImage(bytes){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text)}
function pageEnd(p,y,maxHeight){
 const end=Math.min(Math.max(1,p.height),y+maxHeight);if(end>=p.height)return end;
 // Retreat to the earliest intersected protected element, even if the page becomes mostly blank.
 // Repeat because a table, caption, or a text line can overlap that new boundary.
 let boundary=end,changed=true;while(changed){changed=false;for(const [a,z] of p.protect){if(a<boundary-.0001&&z>boundary+.0001){if(a<=y+.0001)throw Error('Não há uma quebra segura para este elemento. Reduza-o ou altere a orientação da página.');boundary=a;changed=true}}}
 if(boundary<end)return boundary;
 const safe=p.breaks.filter(b=>b>y+maxHeight*.6&&b<=end&&!p.protect.some(([a,z])=>a<b-.0001&&z>b+.0001));
 return safe.length?Math.max(...safe):end
}
async function nativePdf(paper,geometry,writer){
 const {host,clone}=offscreen(paper,geometry.contentWidth);clone.style.transform='none';clone.style.minHeight='0';
 try{
  await document.fonts?.ready;await Promise.all([...clone.querySelectorAll('img')].map(waitImage));
  fitPdfBlocks(clone,geometry);
  const p=pageRects(clone,geometry);const embedded=new Set();if(writer.addFont){for(const asset of await exportFonts(clone,'pdf')){await writer.addFont({id:asset.id,data:asset.data});embedded.add(asset.id)}}if(p.height>160000)throw Error('Documento muito longo para PDF');
  const canvas=E('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d'),colors=new Map(),background=nativeColor(paperColor(clone),ctx,colors),width=geometry.width,height=geometry.height,margin=geometry.margin;
  let y=0,count=0;const total=Math.max(1,p.height);
  while(y<total){
   if(++count>180)throw Error('Limite de 180 páginas atingido');
   const end=pageEnd(p,y,geometry.maxHeight);
   await writer.startPage({width,height,margin,contentHeight:end-y,background});
   let ops=[];const flush=async()=>{if(ops.length){const batch=ops;ops=[];await writer.draw(batch)}};
   for(const o of p.ops){
    if(o.y+o.h<=y||o.y>=end)continue;
    const box={x:o.x,y:o.y-y,w:o.w,h:o.h};
    if(o.kind==='rect')ops.push({kind:'rect',...box,color:nativeColor(o.fill,ctx,colors)});
    else if(o.kind==='text'){
     ctx.font=o.font;const metrics=ctx.measureText(o.text),baseline=box.y+(o.h-(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent||o.sz))/2+(metrics.actualBoundingBoxAscent||o.sz*.8);
     ops.push({kind:'text',...box,text:o.text,size:o.sz,baseline,color:nativeColor(o.color,ctx,colors),family:fontFamily(o.font),fontId:[...embedded].find(id=>o.font.includes(id))||'',bold:/\b(?:bold|[6-9]00)\b/i.test(o.font),italic:/\b(?:italic|oblique)\b/i.test(o.font),underline:!!o.deco?.includes('underline'),strike:!!o.deco?.includes('line-through')});
    }else if(o.kind==='image'||o.kind==='svg'){
     await flush();const im=o.kind==='svg'?await svgImage(o.el):o.el,png=await pngBytes(im,1400);
     await writer.draw([{kind:'image',...box,data:encodeImage(png.data)}]);
    }
    if(ops.length>=160)await flush()
   }
   await flush();await writer.endPage();y=end;await new Promise(resolve=>setTimeout(resolve,0))
  }
  return count
 }finally{host.remove()}
}
function pdfFromJpegs(pages,geometry=pageGeometry('a4')){const pw=(geometry.width*.75).toFixed(3),ph=(geometry.height*.75).toFixed(3);const enc=new TextEncoder(),parts=[],offsets=[0];let size=0;const append=v=>{const b=typeof v==='string'?enc.encode(v):v;parts.push(b);size+=b.length};const obj=(i,body)=>{offsets[i]=size;append(i+' 0 obj\n');if(Array.isArray(body)){for(const v of body)append(v)}else append(body);append('\nendobj\n')};append('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');pages.forEach((p,i)=>{const a=3+i*3,b=a+1,c=a+2;obj(a,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Im0 '+b+' 0 R >> >> /Contents '+c+' 0 R >>');obj(b,['<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.bytes.length+' >>\nstream\n',p.bytes,'\nendstream']);const stream='q '+pw+' 0 0 '+ph+' 0 0 cm /Im0 Do Q\n';obj(c,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream')});const xref=size;append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return new Blob(parts,{type:'application/pdf'})}
async function rasterPdf(paper,geometry=pageGeometry('a4')){
 const {host,clone}=offscreen(paper,geometry.contentWidth);clone.style.transform='none';clone.style.minHeight='0';try{await document.fonts?.ready;await Promise.all([...clone.querySelectorAll('img')].map(waitImage));const maxHeight=geometry.maxHeight;fitPdfBlocks(clone,geometry);const p=pageRects(clone,geometry);if(p.height>160000)throw Error('Documento muito longo para PDF direto');for(const op of p.ops)if(op.kind==='svg'){try{op.el=await svgImage(op.el);op.kind='image'}catch(_){op.kind='text';op.text='[Gráfico indisponível]';op.font='14px Arial';op.color='#333';op.sz=14}}
 const pages=[];let y=0;const margin=geometry.margin,w=geometry.width,h=geometry.height,scale=Math.min(2,2000/Math.max(w,h));while(y<Math.max(1,p.height)){if(pages.length>=180)throw Error('Limite de páginas atingido');const end=pageEnd(p,y,maxHeight);
 const c=E('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('Memória insuficiente');ctx.scale(scale,scale);ctx.fillStyle=paperColor(clone);ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(margin,margin,p.width,Math.max(1,end-y));ctx.clip();ctx.translate(margin,margin-y);
 for(const o of p.ops){if(o.y+o.h<y||o.y>end)continue;if(o.kind==='rect'){ctx.fillStyle=o.fill;ctx.fillRect(o.x,o.y,o.w,o.h)}else if(o.kind==='image'){if(o.el.naturalWidth)ctx.drawImage(o.el,o.x,o.y,o.w,o.h)}else if(o.kind==='text'){ctx.font=o.font;ctx.fillStyle=o.color;ctx.textBaseline='alphabetic';const metrics=ctx.measureText(o.text),baseline=o.y+(o.h-(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent||o.sz))/2+(metrics.actualBoundingBoxAscent||o.sz*.8);ctx.fillText(o.text,o.x,baseline);if(o.deco?.includes('underline')||o.deco?.includes('line-through')){ctx.fillRect(o.x,baseline+(o.deco.includes('underline')?2:-o.sz*.35),o.w,Math.max(.7,o.sz*.05))}}}
 ctx.restore();const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.9));const width=c.width,height=c.height;c.width=c.height=1;if(!blob)throw Error('Não foi possível montar a página');pages.push({width,height,bytes:new Uint8Array(await blob.arrayBuffer())});if(end>=p.height)break;y=end;await new Promise(resolve=>setTimeout(resolve,0))}
 return pdfFromJpegs(pages,geometry);
 }finally{host.remove()}}
async function docxBlob(n){
 const d=await prepare(n);applyPdfAppearance(d.paper,d.paper,'white');const {host,clone}=offscreen(d.paper,650);try{await document.fonts?.ready;await Promise.all([...clone.querySelectorAll('img')].map(waitImage));const files=[],rels=[],images=new Map(),embeddedFonts=await exportFonts(clone,'docx');let i=0;for(const el of [...clone.querySelectorAll('img,svg')]){try{const im=el.tagName.toUpperCase()==='SVG'?await svgImage(el):el,png=await pngBytes(im),id=++i,r=el.getBoundingClientRect(),w=Math.max(1,r.width||png.width),h=Math.max(1,r.height||png.height*w/png.width),ratio=Math.min(1,620/w,760/h);const cx=Math.round(w*ratio*9525),cy=Math.round(h*ratio*9525);files.push({name:'word/media/image'+id+'.png',data:png.data});rels.push('<Relationship Id="rId'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image'+id+'.png"/>');images.set(el,'<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="Imagem '+id+'"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="Imagem '+id+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>')}catch(_){images.set(el,'<w:r><w:t>[Imagem ou gráfico indisponível]</w:t></w:r>')}}
 const run=(txt,c)=>{const font=(c.fontFamily||'Arial').split(',')[0].replace(/["']/g,'').trim(),sz=Math.round(Math.max(7,Math.min(100,(parseFloat(c.fontSize)||15)*.75))*2),bold=Number(c.fontWeight)>=600||c.fontWeight==='bold',deco=c.textDecorationLine||'';return '<w:r><w:rPr><w:rFonts w:ascii="'+esc(font)+'" w:hAnsi="'+esc(font)+'"/><w:color w:val="'+hex(c.color)+'"/><w:sz w:val="'+sz+'"/>'+(bold?'<w:b/>':'')+(c.fontStyle==='italic'?'<w:i/>':'')+(deco.includes('underline')?'<w:u w:val="single"/>':'')+(deco.includes('line-through')?'<w:strike/>':'')+(visibleColor(c.backgroundColor)?'<w:shd w:val="clear" w:fill="'+hex(c.backgroundColor)+'"/>':'')+'</w:rPr>'+String(txt).split('\n').map((t,k)=>(k?'<w:br/>':'')+'<w:t xml:space="preserve">'+esc(t)+'</w:t>').join('')+'</w:r>'};
 const para=(content,el)=>{const c=getComputedStyle(el),a=({center:'center',right:'right',end:'right',justify:'both'})[c.textAlign]||'left';return '<w:p><w:pPr><w:jc w:val="'+a+'"/><w:spacing w:after="80" w:line="300" w:lineRule="auto"/></w:pPr>'+content+'</w:p>'};
 const inline=(node,style)=>{if(node.nodeType===3)return run(node.data,style);if(node.nodeType!==1||getComputedStyle(node).display==='none')return '';if(images.has(node))return images.get(node);if(node.tagName==='BR')return '<w:r><w:br/></w:r>';const c=getComputedStyle(node);return [...node.childNodes].map(ch=>inline(ch,c)).join('')};
 const blockTags=/^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|PRE|TABLE|FIGURE|HR|SECTION|ARTICLE|DETAILS)$/;
 function blocks(el){let out='',buffer='';const c=getComputedStyle(el);const flush=()=>{if(buffer){out+=para(buffer,el);buffer=''}};for(const ch of el.childNodes){if(ch.nodeType===3){if(ch.data)buffer+=run(ch.data,c);continue}if(ch.nodeType!==1||getComputedStyle(ch).display==='none')continue;if(ch.tagName==='TABLE'){flush();out+=table(ch);continue}if(ch.tagName==='HR'){flush();out+='<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:color="808080"/></w:pBdr></w:pPr></w:p>';continue}if(ch.tagName==='UL'||ch.tagName==='OL'){flush();let k=0;for(const li of ch.children){if(li.tagName!=='LI')continue;out+=para(run(ch.tagName==='OL'?++k+'. ':'• ',getComputedStyle(li))+[...li.childNodes].map(x=>inline(x,getComputedStyle(li))).join(''),li)}continue}if(blockTags.test(ch.tagName)){flush();if([...ch.children].some(x=>blockTags.test(x.tagName)))out+=blocks(ch);else out+=para([...ch.childNodes].map(x=>inline(x,getComputedStyle(ch))).join(''),ch);continue}buffer+=inline(ch,c)}flush();return out}
 function table(el){const trs=[...el.rows];if(!trs.length)return '';const cols=Math.max(1,...trs.map(tr=>[...tr.cells].reduce((sum,c)=>sum+(c.colSpan||1),0))),grid='<w:tblGrid>'+Array.from({length:cols},()=>'<w:gridCol w:w="'+Math.floor(10000/cols)+'"/>').join('')+'</w:tblGrid>';return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(x=>'<w:'+x+' w:val="single" w:sz="5" w:color="888888"/>').join('')+'</w:tblBorders></w:tblPr>'+grid+trs.map(tr=>'<w:tr>'+[...tr.cells].map(td=>'<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>'+(td.colSpan>1?'<w:gridSpan w:val="'+td.colSpan+'"/>':'')+'</w:tcPr>'+(blocks(td)||'<w:p/>')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'}
 const ns='http://schemas.openxmlformats.org/',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',documentXml=xml+'<w:document xmlns:w="'+ns+'wordprocessingml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships" xmlns:wp="'+ns+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+ns+'drawingml/2006/main" xmlns:pic="'+ns+'drawingml/2006/picture"><w:body>'+blocks(clone)+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>';
 let fontParts='';if(embeddedFonts.length){
  const entries=[],fontRels=[];
  for(let index=0;index<embeddedFonts.length;index++){
   const asset=embeddedFonts[index],bytes=fontBytes(asset),raw=crypto.getRandomValues(new Uint8Array(16)),hexKey=Array.from(raw,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase(),guid='{'+hexKey.slice(0,8)+'-'+hexKey.slice(8,12)+'-'+hexKey.slice(12,16)+'-'+hexKey.slice(16,20)+'-'+hexKey.slice(20)+'}',key=Array.from(raw).reverse(),rid='rIdFont'+(index+1),filename='font'+(index+1)+'.odttf';
   for(let k=0;k<32;k++)bytes[k]^=key[k%16];
   files.push({name:'word/fonts/'+filename,data:bytes});
   entries.push('<w:font w:name="'+asset.id+'"><w:altName w:val="'+esc(asset.name)+'"/><w:embedRegular r:id="'+rid+'" w:fontKey="'+guid+'"/></w:font>');
   fontRels.push('<Relationship Id="'+rid+'" Type="'+ns+'officeDocument/2006/relationships/font" Target="fonts/'+filename+'"/>');
  }
  files.push({name:'word/fontTable.xml',data:xml+'<w:fonts xmlns:w="'+ns+'wordprocessingml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships">'+entries.join('')+'</w:fonts>'},{name:'word/_rels/fontTable.xml.rels',data:xml+'<Relationships xmlns="'+ns+'package/2006/relationships">'+fontRels.join('')+'</Relationships>'});
  rels.push('<Relationship Id="rIdFontTable" Type="'+ns+'officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>');
  fontParts='<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>';
 }
 files.push({name:'[Content_Types].xml',data:xml+'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+fontParts+'</Types>'},{name:'_rels/.rels',data:xml+'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},{name:'word/document.xml',data:documentXml},{name:'word/_rels/document.xml.rels',data:xml+'<Relationships xmlns="'+ns+'package/2006/relationships">'+rels.join('')+'</Relationships>'});return {blob:makeStoredZip(files),unavailable:d.unavailable};
 }finally{host.remove()}}
async function docx(n){const d=await docxBlob(n),saved=await downloadNoteFile(fileName(n)+'.docx',d.blob,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');if(d.unavailable)toast(d.unavailable+' imagem(ns) indisponível(is) foram sinalizadas.',4500,'info');return saved}
window.GrimorioRichExport={pdf,docx,html,test:{prepare,canEmbed,htmlFontCss,exportFonts,nativePdf,pageEnd,rasterPdf,docxBlob,htmlString,pageGeometry,screenGeometry,applyPdfAppearance}};
})();
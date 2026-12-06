(()=>{
'use strict';
const CLIENT_KEY='grimorio-drive-client-id';
const DEVICE_KEY='grimorio-drive-device-id';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME='Grimório';
const ACCOUNT_KEY='grimorio-drive-account-v1',AUTO_KEY='grimorio-drive-auto-v1',DAY=86400000;
function stored(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch(_){return fallback}}
let account=stored(ACCOUNT_KEY,null);
if(!account||typeof account.email!=='string'||!account.email||typeof account.id!=='string'||!account.id)account=null;
const validTime=value=>typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
let auto=stored(AUTO_KEY,{});
if(!auto||typeof auto!=='object'||Array.isArray(auto))auto={};
const invalidStoredHour=auto.hour!==undefined&&!validTime(auto.hour);
auto={days:[0,1,3,7].includes(auto.days)?auto.days:0,last:Number.isFinite(auto.last)&&auto.last>0?auto.last:0,accountId:typeof auto.accountId==='string'?auto.accountId:'',message:typeof auto.message==='string'?auto.message:'',hour:validTime(auto.hour)?auto.hour:'03:00',wifi:auto.wifi===true,retry:auto.retry!==false,due:Number.isFinite(auto.due)&&auto.due>0?auto.due:0,scheduleAccount:typeof auto.scheduleAccount==='string'?auto.scheduleAccount:''};
if(invalidStoredHour){auto.due=0;auto.scheduleAccount='';auto.message='Horário inválido recuperado para 03:00.';try{localStorage.setItem(AUTO_KEY,JSON.stringify(auto))}catch(_){}}
let accessToken=null,tokenExpiresAt=0,tokenClient=null,folderId=null,busy=false,androidConnected=!!account,nextAttempt=0,checking=false;
const isAndroid=()=>window.GrimorioAndroidFiles?.isAndroid()===true;
const $=id=>document.getElementById(id);
const status=(message,error=false)=>{const el=$('driveBackupStatus');if(el){el.textContent=message;el.classList.toggle('error',!!error)}};
const clientInput=()=> $('driveClientId');
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id='device-'+(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2));localStorage.setItem(DEVICE_KEY,id)}return id}
function clientId(){return (clientInput()?.value||localStorage.getItem(CLIENT_KEY)||'').trim()}
function setBusy(value){busy=value;document.querySelectorAll('[data-drive-action],[data-drive-restore],[data-drive-delete],[data-drive-inspect],#driveAutoFrequency,#driveAutoTimeOpen,#driveAutoTimePicker button,#driveAutoWifi,#driveAutoRetry,[data-auto-days]').forEach(b=>b.disabled=value)}
function renderConnection(){
 if(!isAndroid())return;
 $('driveConnect')?.classList.toggle('hidden',!!account);$('driveDisconnect')?.classList.toggle('hidden',!account);
 const label=$('driveAccountLabel');if(label)label.textContent=account?'Conta conectada: '+account.email:'Nenhuma conta conectada.';const summary=$('driveSummaryAccount');if(summary)summary.textContent=account?account.email:'Conta não conectada';
 renderAuto();
}

function slotAfter(now,hour,days=1,anchor=0){
 if(!validTime(hour)||![1,3,7].includes(days))throw Error('Programação de backup inválida.');
 const [hh,mm]=hour.split(':').map(Number),candidate=new Date(anchor||now);candidate.setHours(hh,mm,0,0);
 if(anchor){candidate.setDate(candidate.getDate()+days);if(candidate.getTime()<=now){const delta=Math.max(0,Math.floor((now-candidate.getTime())/86400000/days));candidate.setDate(candidate.getDate()+delta*days);while(candidate.getTime()<=now)candidate.setDate(candidate.getDate()+days)}}else if(candidate.getTime()<=now)candidate.setDate(candidate.getDate()+1);
 return candidate.getTime()
}
window.GrimorioDriveSchedule={slotAfter,validTime};
function ensureSchedule(){
 if(!account||!auto.days)return;
 if(auto.scheduleAccount===account.id&&auto.due)return;
 // Migrate an already enabled legacy schedule without losing an overdue backup.
 const legacy=!auto.scheduleAccount&&!auto.due,now=Date.now(),last=auto.accountId===account.id?auto.last:0;
 auto.scheduleAccount=account.id;
 if(legacy&&last){
  const [hh,mm]=auto.hour.split(':').map(Number),candidate=new Date(last);
  candidate.setDate(candidate.getDate()+auto.days);candidate.setHours(hh,mm,0,0);
  auto.due=candidate.getTime();
 }else if(legacy&&!last){auto.due=now}
 else{auto.due=slotAfter(now,auto.hour)}
 saveAuto()
}
function renderAuto(){
 const select=$('driveAutoFrequency'),label=$('driveAutoStatus');if(select)select.value=String(auto.days);document.querySelectorAll('[data-auto-days]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.autoDays)===auto.days)));
 for(const [id,key] of [['driveAutoWifi','wifi'],['driveAutoRetry','retry']]){const el=$(id);if(el)el.checked=auto[key]}
 const timeLabel=$('driveAutoTimeLabel');if(timeLabel)timeLabel.textContent=auto.hour;
 if(label){const last=account&&auto.accountId===account.id&&auto.last?'Última cópia: '+new Date(auto.last).toLocaleString('pt-BR')+'. ':'Nenhuma cópia confirmada nesta conta. ';const due=auto.days&&auto.due&&account&&auto.scheduleAccount===account.id?'Próxima prevista: '+new Date(auto.due).toLocaleString('pt-BR')+(Date.now()>=auto.due?' (pendente). ':'. '):'';label.textContent=(auto.days?'Automático: a cada '+auto.days+' dia(s), às '+auto.hour+'. ':'Automático desativado. ')+last+due+(auto.message||'')}
}
function saveAuto(){try{localStorage.setItem(AUTO_KEY,JSON.stringify(auto))}catch(e){console.warn('Não foi possível guardar a programação do backup',e)}renderAuto()}
function advanceSlot(){auto.due=slotAfter(Date.now(),auto.hour,auto.days,auto.due);nextAttempt=0}
function markSuccess(message,automatic){if(!isAndroid()||!account)return;auto={...auto,last:Date.now(),accountId:account.id,message};if(automatic&&auto.days)advanceSlot();saveAuto()}
async function wifiConnected(){try{const cap=window.Capacitor,api=cap?.Plugins?.GrimorioDrive||cap?.registerPlugin?.('GrimorioDrive');return (await api.networkStatus()).wifi===true}catch(_){return false}}
async function checkAutomatic(){
 if(!isAndroid()||!account||!auto.days)return;ensureSchedule();renderAuto();
 if(checking||busy||document.hidden||document.body.classList.contains('grim-booting')||navigator.onLine===false||window.GrimorioStorageConflict||Date.now()<nextAttempt||Date.now()<auto.due)return;
 if(typeof buildLocalBackup!=='function'||window.GrimorioCanAutoBackup?.()===false)return;
 checking=true;try{if(auto.wifi&&!await wifiConnected()){auto.message='Pendente: aguardando Wi-Fi.';saveAuto();return}if(busy||document.hidden||!auto.days||Date.now()<auto.due||window.GrimorioCanAutoBackup?.()===false)return;
 nextAttempt=Date.now()+15*60*1000;await uploadBackup(true)}finally{checking=false}
}
async function requestToken(prompt=''){
 if(isAndroid()){
  const interactive=prompt==='select_account';
  if(!interactive&&!account)throw Error('Conecte a conta Google na seção Login.');
  const cap=window.Capacitor,api=cap.Plugins?.GrimorioDrive||cap.registerPlugin?.('GrimorioDrive');
  if(!api)throw Error('A autorização nativa do Drive não está disponível.');
  const result=await api.authorize({interactive,...(!interactive?{accountName:account.email}:{})});
  if(!result?.accessToken)throw Error('A autorização não retornou acesso ao Google Drive.');
  const response=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)',{headers:{Authorization:'Bearer '+result.accessToken}});
  if(!response.ok)throw Error('Não foi possível confirmar a conta Google.');
  const user=(await response.json()).user;
  if(!user?.emailAddress||!user?.permissionId)throw Error('Não foi possível identificar a conta Google.');
  if(!interactive&&user.permissionId!==account.id)throw Error('A conta retornada é diferente da conta conectada. Reconecte no Login.');
  if(interactive){const next={email:user.emailAddress,id:user.permissionId};localStorage.setItem(ACCOUNT_KEY,JSON.stringify(next));account=next;folderId=null;androidConnected=true;renderConnection()}
  accessToken=result.accessToken;tokenExpiresAt=Date.now()+45*60*1000;return accessToken;
 }
 return new Promise((resolve,reject)=>{try{if(!window.google?.accounts?.oauth2)throw new Error('O serviço de autenticação do Google ainda não carregou. Atualize a página e tente novamente.');const id=clientId();if(!id)throw new Error('Informe e salve o ID do cliente OAuth do Google primeiro.');const c=google.accounts.oauth2.initTokenClient({client_id:id,scope:DRIVE_SCOPE,callback:response=>{if(response?.error){reject(new Error(response.error_description||response.error));return}accessToken=response.access_token;tokenExpiresAt=Date.now()+(Number(response.expires_in)||3600)*1000-60000;resolve(accessToken)},error_callback:error=>reject(new Error(error?.message||'Não foi possível abrir a autenticação do Google.'))});c.requestAccessToken({prompt})}catch(e){reject(e)}})}
async function token(){if(accessToken&&Date.now()<tokenExpiresAt)return accessToken;return requestToken('')}
async function api(path,options={}){const t=await token();const response=await fetch('https://www.googleapis.com/drive/v3/'+path,{...options,headers:{Authorization:'Bearer '+t,...(options.headers||{})}});if(response.status===401){accessToken=null;tokenExpiresAt=0;folderId=null}if(!response.ok){let message='Erro do Google Drive ('+response.status+').';try{const data=await response.json();message=data.error?.message||message}catch(e){}throw new Error(message)}return response.status===204?null:response.json()}
async function ensureFolder(){if(folderId)return folderId;const q="name='"+FOLDER_NAME+"' and mimeType='application/vnd.google-apps.folder' and trashed=false";const found=await api('files?q='+encodeURIComponent(q)+'&pageSize=20&fields=files(id,name)');if(found.files?.length){folderId=found.files[0].id;return folderId}const created=await api('files?fields=id,name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:FOLDER_NAME,mimeType:'application/vnd.google-apps.folder'})});folderId=created.id;return folderId}
function backupName(date){const d=new Date(date||Date.now());const pad=n=>String(n).padStart(2,'0');return 'Grimório - Backup - '+pad(d.getDate())+'-'+pad(d.getMonth()+1)+'-'+d.getFullYear()+' ('+pad(d.getHours())+'-'+pad(d.getMinutes())+'-'+pad(d.getSeconds())+').json'}
async function uploadBackup(automatic=false){if(busy)return;setBusy(true);try{status(automatic?'Preparando backup automático…':'Preparando cópia…');if(isAndroid())await token();const payload=await buildLocalBackup();payload.driveBackup={automatic:!!automatic,deviceId:deviceId(),uploadedAt:new Date().toISOString(),copyId:crypto.randomUUID?crypto.randomUUID():'copy-'+Date.now()};const serialized=JSON.stringify(payload);if(new Blob([serialized]).size>300*1024*1024)throw Error('O backup ultrapassa o limite de restauração de 300 MB.');const folder=await ensureFolder();const metadata={name:backupName(payload.driveBackup.uploadedAt),mimeType:'application/json',parents:[folder],appProperties:{grimorio:'backup',deviceId:payload.driveBackup.deviceId,copyId:payload.driveBackup.copyId}};const boundary='grimorio_'+Math.random().toString(36).slice(2);const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+serialized+'\r\n--'+boundary+'--';const t=await token();const response=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'multipart/related; boundary='+boundary},body});if(response.status===401){accessToken=null;tokenExpiresAt=0;folderId=null}if(!response.ok){let msg='Não foi possível enviar a cópia ('+response.status+').';try{msg=(await response.json()).error?.message||msg}catch(e){}throw new Error(msg)}const saved=await response.json();if(!saved?.id)throw Error('O Drive não confirmou a criação da cópia.');const message=(automatic?'Backup automático enviado.':'Cópia enviada ao Google Drive.')+(payload.data.missingMediaIds?.length?' '+payload.data.missingMediaIds.length+' original(is) ausente(s), referências preservadas.':'');markSuccess(message,automatic);status(message);if(!automatic){setBusy(false);await listBackups();window.closeBackupSections?.()}return saved}catch(e){console.error(e);const message=e.message||'Falha ao enviar a cópia.';status(message,true);if(automatic){auto.message=(auto.retry?'Envio pendente: ':'Envio falhou; próxima data programada. ')+message;if(!auto.retry&&auto.days)advanceSlot();saveAuto()}}finally{setBusy(false)}}
async function listBackups(){const list=$('driveBackupList');if(!list)return;if(busy)return;setBusy(true);try{status('Buscando cópias no Drive…');const folder=await ensureFolder();const q="'"+folder+"' in parents and trashed=false and appProperties has { key='grimorio' and value='backup' }";const files=[];let pageToken='';do{const data=await api('files?q='+encodeURIComponent(q)+'&pageSize=100&orderBy=createdTime%20desc&fields=nextPageToken,files(id,name,createdTime,size,appProperties)'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));files.push(...(data.files||[]));pageToken=data.nextPageToken||''}while(pageToken);list.replaceChildren();if(!files.length){const empty=document.createElement('small');empty.textContent='Nenhuma cópia encontrada nesta pasta.';list.append(empty)}files.forEach(file=>{const row=document.createElement('div');row.className='drive-backup-item';const info=document.createElement('div');info.className='drive-backup-info';const name=document.createElement('strong');name.textContent=file.name||'Backup do Grimório';const date=document.createElement('small');date.textContent=file.createdTime?new Date(file.createdTime).toLocaleString('pt-BR'):'Data indisponível';info.append(name,date);const actions=document.createElement('div');actions.className='drive-backup-actions';const restore=document.createElement('button');restore.type='button';restore.textContent='Restaurar';restore.dataset.driveRestore=file.id;restore.setAttribute('aria-label','Restaurar cópia');const remove=document.createElement('button');remove.type='button';remove.className='drive-backup-delete';remove.dataset.driveDelete=file.id;remove.setAttribute('aria-label','Excluir cópia');remove.title='Excluir cópia';remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m3 3v7m6-7v7"/></svg>';const inspect=document.createElement('button');inspect.type='button';inspect.textContent='Conferir';inspect.dataset.driveInspect=file.id;actions.append(inspect,restore,remove);row.append(info,actions);list.append(row)});status(files.length+' cópia(s) encontrada(s) no Drive.')}catch(e){console.error(e);status(e.message||'Não foi possível listar as cópias.',true)}finally{setBusy(false)}}
async function boundedBackupBlob(response,limit){
 if(!response.body?.getReader){const blob=await response.blob();if(blob.size>limit)throw Error('O backup ultrapassa o limite de 300 MB.');return blob}
 const reader=response.body.getReader(),parts=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){try{await reader.cancel()}catch(_){}throw Error('O backup ultrapassa o limite de 300 MB.')}parts.push(value)}return new Blob(parts,{type:'application/json'})}finally{reader.releaseLock()}
}
window.GrimorioDriveSchedule.boundedBackupBlob=boundedBackupBlob;
async function restoreBackup(id,inspect=false){if(busy)return;setBusy(true);try{status('Baixando cópia…');const t=await token();const response=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media',{headers:{Authorization:'Bearer '+t}});if(!response.ok)throw new Error('Não foi possível baixar esta cópia ('+response.status+').');const limit=300*1024*1024;if(Number(response.headers.get('Content-Length'))>limit)throw Error('O backup ultrapassa o limite de 300 MB.');const blob=await boundedBackupBlob(response,limit);const file=new File([blob],backupName(Date.now()),{type:'application/json'});status('Cópia baixada. O Grimório verificará sua integridade antes da confirmação.');setBusy(false);if(inspect)await inspectLocalBackupFile(file);else importLocalBackupFile(file)}catch(e){console.error(e);status(e.message||'Não foi possível restaurar esta cópia.',true)}finally{setBusy(false)}}
async function deleteBackup(id){if(busy)return;const modal=$('modalBackdrop'),yes=$('dialogYes');if(typeof window.showConfirm!=='function'||!modal||!yes){status('Não foi possível abrir a confirmação de exclusão.',true);return}window.showConfirm('Excluir cópia do Drive?','Esta cópia será apagada permanentemente do seu Google Drive. Essa ação não pode ser desfeita. Deseja continuar?',async()=>{if(busy)return;setBusy(true);try{status('Excluindo cópia…');await api('files/'+encodeURIComponent(id),{method:'DELETE'});status('Cópia excluída do Google Drive.');setBusy(false);await listBackups()}catch(e){console.error(e);status(e.message||'Não foi possível excluir esta cópia.',true)}finally{setBusy(false)}});yes.textContent='Excluir'}
function saveClient(){const id=clientId();if(!id||!id.endsWith('.apps.googleusercontent.com')){status('O ID do cliente parece inválido. Confira o valor no Google Cloud.',true);return}localStorage.setItem(CLIENT_KEY,id);tokenClient=null;accessToken=null;tokenExpiresAt=0;folderId=null;status('ID do cliente salvo neste dispositivo. Agora conecte a conta Google.')}
async function connect(){if(busy)return;try{setBusy(true);await requestToken('select_account');folderId=null;const folder=await ensureFolder();status('Conta Google conectada. Pasta “'+FOLDER_NAME+'” pronta no Drive.');$('driveLoginAccordion')?.removeAttribute('open');$('driveBackupAccordion')?.setAttribute('open','');$('driveCopiesSection')?.setAttribute('open','');$('driveConnect')?.classList.add('hidden');$('driveDisconnect')?.classList.remove('hidden');setBusy(false);await listBackups();nextAttempt=0;await checkAutomatic()}catch(e){console.error(e);status(e.message||'Falha ao conectar ao Google.',true)}finally{setBusy(false)}}
function disconnect(){if(busy)return;androidConnected=false;account=null;localStorage.removeItem(ACCOUNT_KEY);auto.days=0;auto.due=0;auto.scheduleAccount='';auto.message='';saveAuto();nextAttempt=0;renderConnection();if(accessToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(accessToken,()=>{});accessToken=null;tokenExpiresAt=0;tokenClient=null;folderId=null;$('driveConnect')?.classList.remove('hidden');$('driveDisconnect')?.classList.add('hidden');$('driveBackupList')?.replaceChildren();status('Sessão encerrada neste dispositivo. Para revogar a autorização Google, use as configurações da conta Google.')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-drive-action]');if(b){const action=b.dataset.driveAction;if(action==='save-client'){saveClient();if(!document.getElementById('driveBackupStatus')?.classList.contains('error'))document.getElementById('driveLoginAccordion')?.removeAttribute('open')}if(action==='connect')connect();if(action==='disconnect')disconnect();if(action==='upload')uploadBackup();if(action==='refresh'){$('driveCopiesSection')?.setAttribute('open','');listBackups()}return}const inspect=e.target.closest('[data-drive-inspect]');if(inspect){restoreBackup(inspect.dataset.driveInspect,true);return}const restore=e.target.closest('[data-drive-restore]');if(restore){restoreBackup(restore.dataset.driveRestore);return}const remove=e.target.closest('[data-drive-delete]');if(remove)deleteBackup(remove.dataset.driveDelete)});
// The picker never accepts keyboard text; only discrete validated values.
function setupTimePicker(){
 const panel=$('driveAutoTimePicker'),open=$('driveAutoTimeOpen'),lists=[$('driveAutoHour'),$('driveAutoMinute')];
 if(!panel||!open||lists.some(x=>!x))return;
 let draft=[0,0];
 const pad=n=>String(n).padStart(2,'0');
 const paint=(center=false)=>lists.forEach((list,i)=>{
  for(const b of list.children)b.setAttribute('aria-pressed',String(Number(b.dataset.timeValue)===draft[i]));
  if(center){const b=list.children[draft[i]];if(b)list.scrollTop=b.offsetTop-(list.clientHeight-b.offsetHeight)/2}
 });
 const close=()=>{if(panel.classList.contains('hidden'))return false;panel.classList.add('hidden');open.setAttribute('aria-expanded','false');return true};
 window.GrimorioDriveSchedule.cancelTimePicker=close;
 lists.forEach((list,i)=>{
  for(let n=0;n<(i===0?24:60);n++){const b=document.createElement('button');b.type='button';b.textContent=pad(n);b.dataset.timeValue=String(n);b.setAttribute('aria-pressed','false');list.append(b)}
  list.addEventListener('click',e=>{const b=e.target.closest('[data-time-value]');if(!b||busy||b.disabled)return;const n=Number(b.dataset.timeValue);if(!Number.isInteger(n)||n<0||n>=(i===0?24:60))return;draft[i]=n;paint()});
 });
 open.addEventListener('click',()=>{if(busy)return;if(!panel.classList.contains('hidden')){close();return}draft=auto.hour.split(':').map(Number);panel.classList.remove('hidden');open.setAttribute('aria-expanded','true');paint(true)});
 $('driveAutoTimeCancel')?.addEventListener('click',close);
 $('driveAutoSettings')?.addEventListener('toggle',e=>{if(!e.target.open)close()});
 $('driveBackupAccordion')?.addEventListener('toggle',e=>{if(!e.target.open)close()});
 $('driveAutoTimeSave')?.addEventListener('click',()=>{if(busy||panel.classList.contains('hidden'))return;const value=draft.map(pad).join(':');if(!validTime(value)){status('Escolha um horário válido.',true);return}
  if(value!==auto.hour){auto.hour=value;auto.due=auto.days?slotAfter(Date.now(),value):0;auto.message='';nextAttempt=0;saveAuto()}
  close();status('Horário automático salvo.')
 });
 renderAuto();
}
setupTimePicker();
// Backup is a dedicated screen; navigation is owned by setUtility.
const input=clientInput();if(input)input.value=localStorage.getItem(CLIENT_KEY)||'';
if(isAndroid()){
 $('driveClientId')?.closest('label')?.classList.add('hidden');
 document.querySelector('label[for="driveClientId"]')?.classList.add('hidden');
 $('driveClientId')?.classList.add('hidden');document.querySelector('[data-drive-action="save-client"]')?.classList.add('hidden');

 renderConnection();status(account?'Conta lembrada. Envie ou consulte os backups sem selecionar novamente a conta.':'Conecte a conta Google para listar as cópias autorizadas ou selecione um backup existente pelo Drive.');
 $('driveAutoSettings')?.classList.remove('hidden');
 $('driveAutoChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-auto-days]');if(!b||b.disabled||busy)return;const select=$('driveAutoFrequency');select.value=b.dataset.autoDays;select.dispatchEvent(new Event('change'))});
 $('driveAutoFrequency')?.addEventListener('change',e=>{const days=Number(e.target.value);if(![0,1,3,7].includes(days))return;auto.days=days;auto.due=days?slotAfter(Date.now(),auto.hour):0;auto.scheduleAccount=account?.id||'';auto.message='';nextAttempt=0;saveAuto();if(days)checkAutomatic()});
 $('driveAutoWifi')?.addEventListener('change',e=>{auto.wifi=e.target.checked;nextAttempt=0;saveAuto();checkAutomatic()});$('driveAutoRetry')?.addEventListener('change',e=>{auto.retry=e.target.checked;saveAuto()});ensureSchedule();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAutomatic()});window.addEventListener('online',checkAutomatic);window.addEventListener('focus',checkAutomatic);setInterval(checkAutomatic,60000);setTimeout(checkAutomatic,1500);
}else status(localStorage.getItem(CLIENT_KEY)?'ID do cliente salvo. Conecte a conta Google para começar.':'Configure o ID OAuth para habilitar a conexão.');
})();
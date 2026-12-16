/* Complete, local-only transfer. Source files are never removed or changed. */
(()=>{'use strict';
const by=id=>document.getElementById(id),KEY='mms-mood-library-v1',CHUNK=1024*1024,MAGIC='MMSARCH1\n',PREFIX=87;
const allowed=key=>/^mms-(mood-|layout-|player-)/.test(key);
const snapshot=()=>Object.fromEntries(Object.keys(localStorage).filter(allowed).map(key=>[key,localStorage.getItem(key)]));
const hash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
let busy=false,backupURL=null;
const box=document.createElement('section');box.id='mms-transfer';
box.innerHTML=`<h2 id="mms-backup-title">Backup</h2><p>Il backup completo include raccolte, playlist/categorie, preferiti, copertine personali e tutti i file salvati in MMS. Non cancella nulla dall’app attuale e non usa servizi cloud.</p><button id="mms-full-export" type="button">Salva backup completo</button><a id="mms-full-save" hidden>Salva MMS completo in File</a><p>Per recuperare la raccolta, scegli il backup completo salvato in File. Una raccolta diversa già presente non viene sovrascritta.</p><label for="mms-full-file">Ripristina backup</label><input id="mms-full-file" type="file" accept=".mms,application/octet-stream"><p id="mms-transfer-status" role="status" aria-live="polite">La raccolta attuale resta al sicuro qui.</p><button id="mms-transfer-reload" type="button" hidden>Apri la raccolta trasferita</button><details><summary>Passa a Brave</summary><p>Salva prima il backup completo qui sopra. Apri MMS in Brave e usa Ripristina backup per ritrovare brani, playlist e preferiti.</p><button id="mms-backup-brave" type="button">Apri MMS in Brave</button><p><a id="mms-brave-install" href="https://www.icloud.com/shortcuts/647e4cf4a12d48869cc2e724986bf16d" target="_blank" rel="noopener">⬇ Installa MMS in Brave</a></p><p>Installa il comando una sola volta. Poi, dal suo menu in Comandi Rapidi, scegli “Aggiungi alla schermata Home”. Il comando deve aprire direttamente MMS in Brave, senza passare dalla pagina YouTube. La raccolta si trasferisce con il backup.</p><input id="mms-shortcut-url" type="url" readonly aria-label="Indirizzo MMS per il comando Brave"><button id="mms-shortcut-copy" type="button">Copia indirizzo per l’icona</button><p>Questa configurazione serve una sola volta. Poi l’icona aprirà MMS in Brave, con YouTube nel player interno. Il blocco degli annunci dipende dalle protezioni di Brave.</p><p>Conserva l’icona e il backup originali finché hai verificato i brani nel nuovo avvio.</p></details>`;
const dialog=document.createElement('dialog');dialog.id='mms-backup-dialog';dialog.setAttribute('aria-labelledby','mms-backup-title');
const close=document.createElement('button');close.type='button';close.className='mms-backup-close';close.textContent='Chiudi';close.onclick=()=>dialog.close();dialog.append(close,box);document.body.append(dialog);
const style=document.createElement('style');style.textContent=`#mms-backup-dialog{color:#eefaff;background:linear-gradient(140deg,#071d29,#100c1e 65%,#241126);border:1px solid #42e7f2;border-radius:20px;padding:18px;width:min(460px,calc(100vw - 28px));max-height:calc(100dvh - 40px);box-sizing:border-box;box-shadow:0 0 24px #00d9f233;overflow:auto}#mms-backup-dialog::backdrop{background:#000b}#mms-backup-dialog #mms-transfer{padding:0;margin:0;border:0;background:none;box-shadow:none}#mms-backup-dialog h2{margin:0 80px 18px 0}#mms-backup-dialog p{font-size:14px;line-height:1.45}#mms-backup-dialog .mms-backup-close{float:right;min-height:40px}#mms-brave-install,#mms-full-export,#mms-full-restore,#mms-full-save{display:block;width:100%;box-sizing:border-box;min-height:46px;margin:10px 0;text-align:center;padding:12px;border-radius:12px;color:#fff;font-weight:700;text-decoration:none;background:linear-gradient(135deg,#075163,#072b3b);border:1px solid #24e8ed}#mms-full-restore{background:linear-gradient(135deg,#502345,#201127);border-color:#ff68ca}#mms-full-save[hidden]{display:none}#mms-full-file{display:block;width:100%;box-sizing:border-box;min-height:48px;color:#eefaff;border:1px solid #ff68ca;border-radius:12px;padding:8px;background:#201127}#mms-full-file::file-selector-button{min-height:40px;padding:8px 12px;border:1px solid #ff68ca;border-radius:9px;color:#fff;background:#502345}#mms-backup-dialog details{margin-top:16px}#mms-backup-dialog label[for="mms-full-file"]{display:block;background:none;border:0;text-align:left;padding:0;min-height:0}`;document.head.append(style);
function openBackup(){if(!dialog.open)dialog.showModal()}
const actions=by('export').parentElement;
const legacy=document.createElement('details');legacy.innerHTML='<summary>Vecchi backup JSON</summary><p>Solo elenco brani, playlist e preferiti: i file musicali non sono inclusi.</p>';
by('export').textContent='Esporta elenco JSON';by('import').textContent='Importa vecchio JSON';legacy.append(by('export'),by('import'));box.append(legacy);
function addLauncher(parent){if(!parent)return;const button=document.createElement('button');button.type='button';button.textContent='Backup';button.className='mms-backup-open';button.onclick=openBackup;parent.append(button)}
addLauncher(actions);addLauncher(by('mm-tools')||by('top-nav'));
const restore=by('mms-full-file');restore.removeAttribute('accept');restore.setAttribute('aria-label','Ripristina backup');box.querySelector('label[for="mms-full-file"]').id='mms-full-restore';
by('mms-backup-brave').onclick=()=>{const url=new URL('.',location.href);url.searchParams.set('player','internal');url.searchParams.set('transfer','1');location.href='brave://open-url?url='+encodeURIComponent(url.href)};
by('mms-open-in-brave')?.before(Object.assign(document.createElement('button'),{type:'button',textContent:'Backup e passaggio a Brave',onclick:openBackup}));
const status=by('mms-transfer-status'),exportButton=by('mms-full-export'),input=by('mms-full-file'),save=by('mms-full-save');
const icon=document.createElement('a');icon.href='./mms-shortcut-icon.png';icon.download='MMS-icona-Brave.png';icon.id='mms-shortcut-icon';icon.textContent='Scarica l’icona con le cuffie neon originali';
const iconHint=document.createElement('p');iconHint.textContent='Quando aggiungi il comando alla Home, tocca l’icona e scegli questa immagine. L’icona attuale resta separata e disponibile.';
by('mms-shortcut-copy').after(icon,iconHint);
const shortcut=new URL('.',location.href);shortcut.searchParams.set('player','internal');by('mms-shortcut-url').value=shortcut.href;
by('mms-shortcut-copy').onclick=async()=>{try{await navigator.clipboard.writeText(shortcut.href);status.textContent='Indirizzo copiato. Usalo nell’azione Brave di Comandi Rapidi.'}catch{by('mms-shortcut-url').select();status.textContent='Seleziona e copia l’indirizzo qui sopra.'}};
function setBusy(value){busy=value;exportButton.disabled=value;input.disabled=value;restore.disabled=value}
async function records(){
 const database=await db();return new Promise((resolve,reject)=>{
  const tx=database.transaction('files','readonly'),store=tx.objectStore('files'),keys=store.getAllKeys(),values=store.getAll();
  tx.oncomplete=()=>resolve(keys.result.map((id,i)=>({id,blob:values.result[i]})));tx.onerror=tx.onabort=()=>reject(tx.error||Error('Archivio non leggibile.'));
 });
}
function list(storage){const items=JSON.parse(storage[KEY]||'[]');if(!Array.isArray(items))throw Error('Raccolta non valida.');return items}
async function hashes(blob){const result=[];for(let p=0;p<blob.size;p+=CHUNK)result.push(await hash(blob.slice(p,p+CHUNK)));return result}
exportButton.onclick=async()=>{
 if(busy)return;save.hidden=true;setBusy(true);
 try{
  status.textContent='Controllo dei file e preparazione del backup…';
  const storage=snapshot(),files=await records(),library=list(storage);
  const missing=library.filter(item=>item.type==='local'&&!files.some(file=>file.id===item.id));
  if(missing.length)throw Error(missing.length+' brani risultano già senza file su questo dispositivo. Reimporta gli originali prima del trasferimento completo.');
  const descriptors=[];
  for(let i=0;i<files.length;i++){
   const {id,blob}=files[i];if(!(blob instanceof Blob))throw Error('Un file dell’archivio non è leggibile. Nessun dato modificato.');
   status.textContent='Verifica file '+(i+1)+' / '+files.length+'…';
   descriptors.push({id,size:blob.size,type:blob.type,name:blob instanceof File?blob.name:null,lastModified:blob instanceof File?blob.lastModified:null,hashes:await hashes(blob)});
  }
  const now=snapshot();if(now[KEY]!==storage[KEY]||now['mms-mood-categories-v2']!==storage['mms-mood-categories-v2'])throw Error('La raccolta è cambiata durante il backup. Riprova senza modificarla.');
  const header=new Blob([JSON.stringify({version:1,chunkBytes:CHUNK,created:new Date().toISOString(),storage,files:descriptors})],{type:'application/json'});
  const prefix=MAGIC+String(header.size).padStart(12,'0')+'\n'+await hash(header)+'\n';
  const archive=new Blob([prefix,header,...files.map(file=>file.blob)],{type:'application/octet-stream'});
  if(backupURL)URL.revokeObjectURL(backupURL);backupURL=URL.createObjectURL(archive);
  save.href=backupURL;save.download='MMS-backup-completo.mms';save.hidden=false;
  status.textContent='Backup verificato: '+library.length+' brani, '+files.length+' file ('+(archive.size/1048576).toFixed(1)+' MB). Premi “Salva MMS completo in File”.';
 }catch(error){status.textContent=error.message||'Backup non riuscito. I dati originali sono intatti.'}finally{setBusy(false)}
};
async function parseArchive(file){
 const prefix=await file.slice(0,PREFIX).text();
 if(prefix.length!==PREFIX||!prefix.startsWith(MAGIC)||!/^\d{12}$/.test(prefix.slice(9,21))||prefix[21]!=='\n'||prefix[86]!=='\n')throw Error('Non è un backup MMS completo valido.');
 const length=Number(prefix.slice(9,21));if(length<=0||length>16*1048576||PREFIX+length>file.size)throw Error('Intestazione del backup non valida.');
 const header=file.slice(PREFIX,PREFIX+length);if(await hash(header)!==prefix.slice(22,86))throw Error('Backup danneggiato: intestazione non integra.');
 const data=JSON.parse(await header.text());
 if(data.version!==1||data.chunkBytes!==CHUNK||!data.storage||typeof data.storage!=='object'||Array.isArray(data.storage)||!Array.isArray(data.files))throw Error('Formato del backup non supportato.');
 for(const [key,value]of Object.entries(data.storage))if(!allowed(key)||typeof value!=='string')throw Error('Impostazioni del backup non valide.');
 const library=list(data.storage),ids=new Set();let offset=PREFIX+length;
 for(let i=0;i<data.files.length;i++){
  const item=data.files[i],tag=typeof item.id+':'+String(item.id);
  if(!['string','number'].includes(typeof item.id)||(typeof item.id==='number'&&!Number.isFinite(item.id))||ids.has(tag)||!Number.isSafeInteger(item.size)||item.size<0||typeof item.type!=='string'||!Array.isArray(item.hashes)||item.hashes.length!==Math.ceil(item.size/CHUNK)||!item.hashes.every(h=>/^[a-f0-9]{64}$/.test(h))||offset+item.size>file.size)throw Error('Indice dei file non valido.');
  ids.add(tag);item.blob=file.slice(offset,offset+item.size,item.type);offset+=item.size;
  status.textContent='Verifica backup: file '+(i+1)+' / '+data.files.length+'…';
  if(JSON.stringify(await hashes(item.blob))!==JSON.stringify(item.hashes))throw Error('Backup danneggiato: un file non è integro. Nessun dato importato.');
 }
 if(offset!==file.size||library.some(item=>item.type==='local'&&!data.files.some(file=>file.id===item.id)))throw Error('Backup incompleto. Nessun dato importato.');
 return data;
}
function restoreStorage(previous){for(const [key]of previous)localStorage.removeItem(key);for(const [key,value]of previous)if(value!==null)localStorage.setItem(key,value)}
input.onchange=async()=>{
 const file=input.files[0];if(!file||busy)return;setBusy(true);
 try{
  const data=await parseArchive(file),before=snapshot(),current=list(before),incoming=list(data.storage);
  if(current.length&&before[KEY]!==data.storage[KEY])throw Error('Qui esiste già una raccolta diversa: importazione fermata per non sovrascriverla. Il backup e le due raccolte restano intatti.');
  const existing=await records(),additions=[];
  for(const item of data.files){
   const old=existing.find(record=>record.id===item.id);
   if(old){if(!(old.blob instanceof Blob)||old.blob.size!==item.size||JSON.stringify(await hashes(old.blob))!==JSON.stringify(item.hashes))throw Error('Un file con lo stesso identificativo è diverso: nessun dato sovrascritto.');}
   else additions.push(item);
  }
  if(localStorage.getItem(KEY)!==(before[KEY]??null))throw Error('La raccolta è cambiata. Riprova senza modificarla.');
  const previous=Object.keys(data.storage).map(key=>[key,localStorage.getItem(key)]),database=await db();
  await new Promise((resolve,reject)=>{
   const tx=database.transaction('files','readwrite');let failure=null;
   tx.oncomplete=resolve;
   tx.onerror=()=>{};
   tx.onabort=()=>{try{restoreStorage(previous)}catch{}reject(failure||tx.error||Error('Importazione annullata: archivio precedente conservato.'))};
   try{
    for(const item of additions){const blob=typeof item.name==='string'?new File([item.blob],item.name,{type:item.type,lastModified:Number.isFinite(item.lastModified)?item.lastModified:Date.now()}):item.blob;tx.objectStore('files').add(blob,item.id)}
    for(const [key,value]of Object.entries(data.storage))localStorage.setItem(key,value);
   }catch(error){failure=error;tx.abort()}
  });
  status.textContent='Trasferimento verificato: '+incoming.length+' brani e '+data.files.length+' file disponibili. Playlist/categorie e preferiti sono inclusi. L’app originale non è stata modificata.';
  try{sessionStorage.setItem('mms-transfer-receipt',JSON.stringify({songs:incoming.length,files:data.files.length}))}catch{}
  // Reload immediately so older in-memory library arrays cannot overwrite the restored data.
  const url=new URL(location.href);url.searchParams.set('player','internal');url.searchParams.delete('transfer');location.replace(url.href);
 }catch(error){status.textContent=error.name==='QuotaExceededError'?'Spazio insufficiente. Importazione annullata; nessun brano esistente è stato sovrascritto.':error.message||'Importazione non riuscita. Nessun dato originale eliminato.'}finally{input.value='';setBusy(false)}
};
by('mms-transfer-reload').onclick=()=>{const url=new URL(location.href);url.searchParams.set('player','internal');url.searchParams.delete('transfer');location.href=url.href};
let receipt=null;try{receipt=JSON.parse(sessionStorage.getItem('mms-transfer-receipt')||'null');sessionStorage.removeItem('mms-transfer-receipt')}catch{}
if(receipt&&Number.isInteger(receipt.songs)&&Number.isInteger(receipt.files))status.textContent='Trasferimento completato: '+receipt.songs+' brani e '+receipt.files+' file. Controlla raccolte e preferiti; l’app originale è intatta.';
if(new URL(location.href).searchParams.get('transfer')==='1'||receipt){
 by('mm-nav')?.querySelector('button')?.click();if(!by('mm-panel')&&typeof openFold==='function')openFold('discover');
 openBackup();
}
})();

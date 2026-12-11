/* One active source by default. Overlap is an explicit, session-only choice. */
(()=>{'use strict';
const d=document,by=id=>d.getElementById(id);
let enabled=false,last=null,context=null;
let recordBus=null,recorder=null,recordURL=null,recordTimer=null,recordStarted=0;
const gains=new Map(),urls=new Map();
const youtube=()=>typeof yt!=='undefined'?yt:null;
const media=()=>[...d.querySelectorAll('audio,video')];
function pauseOthers(source){
 for(const el of media())if(el!==source)el.pause();
 if(source!=='youtube')try{youtube()?.pauseVideo()}catch{}
}
function claim(source){
 last=source;if(!enabled)pauseOthers(source);
 else if(source==='youtube')try{youtube()?.setVolume(Number(by('mms-mixer-yt-volume').value))}catch{}
}
window.mmsPlayback={get mixing(){return enabled},claim};
d.addEventListener('play',e=>{if(e.target instanceof HTMLMediaElement)claim(e.target)},true);
// The YouTube callback calls this same coordinator, including native iframe Play.
const box=d.createElement('details');box.id='mms-mixer';
box.innerHTML=`<summary>Mixer · 3 piste</summary>
 <div class="mms-mixer-body">
 <p>Ascolto normale: un Play mette in pausa le altre sorgenti.</p>
 <label class="mms-mixer-mode"><input id="mms-mixer-enable" type="checkbox"> Attiva Mixer — consenti più brani insieme</label>
 <p id="mms-mixer-status" role="status" aria-live="polite">Mixer spento. Un brano alla volta.</p>
 <div class="mms-mixer-decks"></div>
 <label for="mms-mixer-fade">Dissolvenza A ↔ B</label><input id="mms-mixer-fade" type="range" min="0" max="100" value="50">
 <p class="notice">La pista C ha un volume indipendente dalla dissolvenza A/B.</p>
 <div class="mms-mixer-rec"><strong>Registrazione del mix</strong><p>REC registra le piste locali A, B e C con i volumi del Mixer. L’audio YouTube non viene registrato.</p><div class="mms-rec-actions"><button id="mms-rec-start" type="button">● REC</button><button id="mms-rec-stop" type="button" disabled>■ Stop REC</button><output id="mms-rec-time" aria-label="Durata registrazione">00:00</output></div><p id="mms-rec-status" role="status" aria-live="polite">Pronto a registrare.</p><a id="mms-rec-save" hidden>Salva registrazione</a><audio id="mms-rec-preview" controls hidden preload="metadata"></audio></div>
 <div class="mms-mixer-youtube"><strong>YouTube integrato</strong><p>Avvia un brano dal player MMS. Con Mixer attivo può accompagnare le piste locali.</p><button id="mms-mixer-yt-pause" type="button">Pausa YouTube</button><label for="mms-mixer-yt-volume">Volume YouTube</label><input id="mms-mixer-yt-volume" type="range" min="0" max="100" value="100"></div>
 <button id="mms-mixer-stop" type="button">Ferma tutte le sorgenti</button>
 <p class="notice">Le piste del Mixer non modificano la raccolta. YouTube richiede Internet; app e schede esterne hanno comandi separati.</p>
 </div>`;
const decks=[];
for(const name of ['A','B','C']){
 const card=d.createElement('div');card.className='mms-mixer-deck';
 card.innerHTML=`<h3>Pista ${name}</h3><label for="mms-mixer-library-${name}">Brano scaricato nella raccolta</label><select id="mms-mixer-library-${name}"><option value="">Scegli un brano locale</option></select><label for="mms-mixer-file-${name}">Oppure scegli un file dal dispositivo</label><input id="mms-mixer-file-${name}" type="file" accept="audio/*,video/mp4"><audio id="mms-mixer-audio-${name}" controls preload="metadata"></audio><p class="mms-mixer-track" role="status">Nessun brano caricato</p><label for="mms-mixer-volume-${name}">Volume pista ${name}</label><input id="mms-mixer-volume-${name}" type="range" min="0" max="100" value="80">`;
 box.querySelector('.mms-mixer-decks').append(card);
 decks.push({name,card,audio:card.querySelector('audio'),select:card.querySelector('select'),file:card.querySelector('[type=file]'),level:card.querySelector('[type=range]'),status:card.querySelector('.mms-mixer-track'),token:0});
}
const main=d.querySelector('main');main.insertBefore(box,main.querySelector('.layout'));
const toggle=by('mms-mixer-enable'),status=by('mms-mixer-status'),fade=by('mms-mixer-fade');
function levels(){
 const x=Number(fade.value)/100;
 decks.forEach((deck,i)=>{
  const value=Number(deck.level.value)/100*(i===0?Math.min(1,2*(1-x)):i===1?Math.min(1,2*x):1);
  const gain=gains.get(deck.audio);
  if(gain)gain.gain.setTargetAtTime(value,context.currentTime,.015);
  else deck.audio.volume=value;
 });
}
function connect(){
 try{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return false;
  context ||= new AudioCtx();
  for(const deck of decks)if(!gains.has(deck.audio)){
   const source=context.createMediaElementSource(deck.audio),gain=context.createGain();
   source.connect(gain);gain.connect(context.destination);if(recordBus)gain.connect(recordBus);deck.audio.volume=1;gains.set(deck.audio,gain);
  }
  context.resume().catch(()=>{});levels();return true;
 }catch{status.textContent='Usa i controlli volume del dispositivo se il browser non consente la dissolvenza.';return false}
}
toggle.addEventListener('change',()=>{
 enabled=toggle.checked;
 box.querySelector('summary').textContent=enabled?'Mixer attivo · 3 piste':'Mixer · 3 piste';
 if(enabled){connect();status.textContent='Mixer attivo. Puoi avviare più piste e YouTube insieme.'}
 else {pauseOthers(last);status.textContent='Mixer spento. Resta attiva solo l’ultima sorgente avviata.'}
});
fade.addEventListener('input',levels);
function refreshLibrary(){
 let list=[];try{list=JSON.parse(localStorage.getItem('mms-mood-library-v1')||'[]')}catch{}
 if(!Array.isArray(list))list=[];
 for(const deck of decks){
  const current=deck.select.value;deck.select.replaceChildren(new Option('Scegli un brano locale',''));
  for(const song of list.filter(s=>s.type==='local'&&s.id))deck.select.add(new Option(song.title||'Brano locale',String(song.id)));
  deck.select.value=current;
 }
}
function load(deck,blob,title){
 deck.audio.pause();deck.audio.removeAttribute('src');deck.audio.load();
 const previous=urls.get(deck.audio);if(previous)URL.revokeObjectURL(previous);
 const url=URL.createObjectURL(blob);urls.set(deck.audio,url);deck.audio.src=url;deck.status.textContent=title;
}
for(const deck of decks){
 deck.level.addEventListener('input',levels);
 deck.audio.addEventListener('play',connect);
 deck.audio.addEventListener('error',()=>{deck.status.textContent='File non riproducibile su questo dispositivo. Scegli un altro file.'});
 deck.file.addEventListener('change',()=>{++deck.token;const file=deck.file.files[0];if(file){deck.select.value='';load(deck,file,file.name)}});
 deck.select.addEventListener('change',async()=>{
  const token=++deck.token,id=deck.select.value;if(!id)return;
  try{
   // Reuse the app's read-only media lookup; never write or migrate saved files.
   let list=[];try{list=JSON.parse(localStorage.getItem('mms-mood-library-v1')||'[]')}catch{}
   const song=Array.isArray(list)?list.find(s=>String(s.id)===id&&s.type==='local'):null;
   const blob=song?await dbOp('get',song.id):null;
   if(token!==deck.token)return;
   if(!blob){deck.status.textContent='File non disponibile. Scegli il file originale dal dispositivo.';return}
   deck.file.value='';load(deck,blob,song.title||'Brano locale');
  }catch{if(token===deck.token)deck.status.textContent='Impossibile leggere il file salvato. Scegli il file dal dispositivo.'}
 });
}
box.addEventListener('toggle',()=>{if(box.open)refreshLibrary()});
by('mms-mixer-yt-pause').onclick=()=>{try{youtube()?.pauseVideo()}catch{}};
by('mms-mixer-yt-volume').oninput=e=>{try{youtube()?.setVolume(Number(e.target.value))}catch{}};
by('mms-mixer-stop').onclick=()=>{
 media().forEach(el=>el.pause());try{youtube()?.pauseVideo()}catch{}
 if(recorder&&recorder.state!=='inactive')recorder.stop();
 last=null;status.textContent=enabled?'Tutte le sorgenti in pausa. Mixer ancora attivo.':'Tutte le sorgenti in pausa. Mixer spento.';
};
const recStart=by('mms-rec-start'),recStop=by('mms-rec-stop'),recStatus=by('mms-rec-status'),recTime=by('mms-rec-time'),recSave=by('mms-rec-save'),recPreview=by('mms-rec-preview');
function recUI(active){
 recStart.disabled=active;recStop.disabled=!active;box.classList.toggle('mms-is-recording',active);
 if(recordTimer){clearInterval(recordTimer);recordTimer=null}
 if(active){recordStarted=Date.now();recTime.textContent='00:00';recordTimer=setInterval(()=>{const s=Math.floor((Date.now()-recordStarted)/1000);recTime.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},1000)}
}
if(!window.MediaRecorder){recStart.disabled=true;recStatus.textContent='Registrazione non disponibile in questo browser. Il Mixer resta utilizzabile.'}
recStart.onclick=async()=>{
 if(recStart.disabled)return;
 if(!decks.some(deck=>deck.audio.getAttribute('src'))){recStatus.textContent='Carica prima almeno una pista locale A, B o C.';return}
 recStart.disabled=true;
 try{
  if(!connect())throw Error('Registrazione audio non disponibile su questo dispositivo.');
  await context.resume();if(context.state!=='running')throw Error('Premi nuovamente REC per attivare l’audio.');
  if(!recordBus){recordBus=context.createMediaStreamDestination();for(const gain of gains.values())gain.connect(recordBus)}
  const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));
  const current=new MediaRecorder(recordBus.stream,mime?{mimeType:mime}:undefined),chunks=[];
  recorder=current;
  current.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  current.onerror=()=>{recStatus.textContent='Registrazione interrotta dal browser. Se disponibile, salva il frammento registrato.';if(current.state!=='inactive')current.stop();recUI(false)};
  current.onstop=()=>{
   recUI(false);if(recorder===current)recorder=null;
   if(!chunks.length){recStatus.textContent='Nessun audio registrato. Riprova con una pista in riproduzione.';return}
   const blob=new Blob(chunks,{type:current.mimeType||chunks[0].type});
   recPreview.pause();recPreview.removeAttribute('src');recPreview.load();
   if(recordURL)URL.revokeObjectURL(recordURL);recordURL=URL.createObjectURL(blob);
   const extension=blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm';
   recSave.href=recordURL;recSave.download='MMS-Mix-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+extension;recSave.hidden=false;
   recPreview.src=recordURL;recPreview.hidden=false;recStatus.textContent='Registrazione pronta. Ascoltala oppure premi Salva registrazione.';
  };
  recPreview.pause();current.start(1000);recUI(true);recStatus.textContent='REC attivo — registra le piste A, B e C. Avvia o regola le piste durante la registrazione.';
 }catch(error){recorder=null;recUI(false);recStatus.textContent=error.message||'Impossibile avviare la registrazione.'}
};
recStop.onclick=()=>{if(recorder&&recorder.state!=='inactive'){recStop.disabled=true;recStatus.textContent='Preparazione della registrazione…';recorder.stop()}};
levels();refreshLibrary();
})();

/* One active source by default. Overlap is an explicit, session-only choice. */
(()=>{'use strict';
const d=document,by=id=>d.getElementById(id);
let enabled=false,last=null,context=null;
let recordBus=null,recorder=null,recordURL=null,recordTimer=null,recordStarted=0;
let autoMedley=null,medleyTimer=null;
const gains=new Map(),urls=new Map();
const youtube=()=>typeof yt!=='undefined'?yt:null;
const media=()=>[...d.querySelectorAll('audio,video')];
function pauseOthers(source){
 for(const el of media())if(el!==source)el.pause();
 if(source!=='youtube')try{youtube()?.pauseVideo()}catch{}
}
function claim(source){
 if(autoMedley&&!autoMedley.tracks.some(track=>track.deck.audio===source))finishMedley('Medley fermato: hai avviato un’altra sorgente.');
 last=source;if(!enabled)pauseOthers(source);
 else if(source==='youtube')try{youtube()?.setVolume(Number(by('mms-mixer-yt-volume').value))}catch{}
}
window.mmsPlayback={get mixing(){return enabled},claim};
d.addEventListener('play',e=>{if(e.target instanceof HTMLMediaElement)claim(e.target)},true);
// The YouTube callback calls this same coordinator, including native iframe Play.
const box=d.createElement('details');box.id='mms-mixer';box.open=true;
box.innerHTML=`<summary>Mixer · 3 piste</summary>
 <div class="mms-mixer-body">
 <label class="mms-mixer-mode"><input id="mms-mixer-enable" type="checkbox"> MIX ON · sovrapponi le piste</label>
 <p id="mms-mixer-status" role="status" aria-live="polite">Mixer spento. Un brano alla volta.</p>
 <div class="mms-mixer-decks"></div>
 <div class="mms-medley"><div class="mms-rec-actions"><button id="mms-medley-start" type="button">▶ Medley automatico</button><button id="mms-medley-stop" type="button" disabled>■ Ferma medley</button></div>
 <details><summary>Durata e transizioni</summary><fieldset id="mms-medley-tracks"><legend>Piste incluse</legend><label><input id="mms-medley-use-A" type="checkbox" checked> A</label><label><input id="mms-medley-use-B" type="checkbox" checked> B</label><label><input id="mms-medley-use-C" type="checkbox" checked> C</label></fieldset>
 <label for="mms-medley-length">Durata per brano</label><select id="mms-medley-length"><option value="30">30 secondi</option><option value="45" selected>45 secondi</option><option value="60">60 secondi</option><option value="0">Brani interi</option></select><label for="mms-medley-fade">Sovrapposizione tra i brani</label><select id="mms-medley-fade"><option value="3">3 secondi</option><option value="5" selected>5 secondi</option><option value="8">8 secondi</option></select>
 <p class="notice">Gli estratti partono dalla posizione scelta nelle piste; Brani interi parte dall’inizio. Per il medley in diretta mantieni MMS in primo piano. Con REC puoi salvarlo come un unico brano.</p></details><p id="mms-medley-status" role="status" aria-live="polite">Carica 2 o 3 file nelle piste, poi avvia il medley A → B → C. Puoi usare REC per salvarlo.</p></div>
 <label for="mms-mixer-fade">Dissolvenza A ↔ B</label><input id="mms-mixer-fade" type="range" min="0" max="100" value="50">
 <p class="notice">A ↔ B: dissolvenza · C: volume indipendente.</p>
 <div class="mms-mixer-master"><div class="mms-mixer-rec"><strong>REC · mix locale</strong><p>Registra A + B + C, escluso YouTube.</p><div class="mms-rec-actions"><button id="mms-rec-start" type="button">● REC</button><button id="mms-rec-stop" type="button" disabled>■ Stop REC</button><output id="mms-rec-time" aria-label="Durata registrazione">00:00</output></div><p id="mms-rec-status" role="status" aria-live="polite">Pronto a registrare.</p><a id="mms-rec-save" hidden>Salva registrazione</a><audio id="mms-rec-preview" controls hidden preload="metadata"></audio></div>
 <div class="mms-mixer-youtube"><strong>YouTube</strong><p>Dal player MMS.</p><button id="mms-mixer-yt-pause" type="button">Pausa YT</button><label for="mms-mixer-yt-volume">Volume YT</label><input id="mms-mixer-yt-volume" type="range" min="0" max="100" value="100"></div></div>
 <button id="mms-mixer-stop" type="button">Ferma tutte le sorgenti</button>
 <p class="notice">Raccolta intatta · YouTube solo online, nel player MMS.</p>
 </div>`;
const decks=[];
for(const name of ['A','B','C']){
 const card=d.createElement('div');card.className='mms-mixer-deck';
 card.innerHTML=`<h3>Pista ${name}</h3><label class="mms-mixer-sr" for="mms-mixer-library-${name}">Brano dalla raccolta per pista ${name}</label><select id="mms-mixer-library-${name}"><option value="">Raccolta…</option></select><label class="mms-mixer-file-button" for="mms-mixer-file-${name}">+ File</label><input class="mms-mixer-file-input" id="mms-mixer-file-${name}" type="file" accept="audio/*,video/mp4"><audio id="mms-mixer-audio-${name}" hidden preload="metadata"></audio><p class="mms-mixer-track" role="status" title="Nessun brano caricato">Nessun brano</p><button class="mms-deck-play" type="button" aria-label="Riproduci pista ${name}" disabled>▶</button><label class="mms-mixer-sr" for="mms-mixer-seek-${name}">Posizione pista ${name}</label><input id="mms-mixer-seek-${name}" class="mms-deck-seek" type="range" min="0" max="100" value="0" disabled><output class="mms-deck-time">0:00</output><div class="mms-fader"><label for="mms-mixer-volume-${name}">VOL</label><input id="mms-mixer-volume-${name}" type="range" min="0" max="100" value="80" aria-label="Volume pista ${name}"><output class="mms-deck-level">80%</output></div>`;
 box.querySelector('.mms-mixer-decks').append(card);
 decks.push({name,card,audio:card.querySelector('audio'),select:card.querySelector('select'),file:card.querySelector('[type=file]'),level:by('mms-mixer-volume-'+name)||card.querySelector('.mms-fader input'),status:card.querySelector('.mms-mixer-track'),token:0});
}
const player=by('mm-panel')||by('mms-player');
const volumeRow=by('mm-volume-row');
if(volumeRow)volumeRow.after(box);else player.append(box);
const openMixer=()=>{
 if(by('mm-panel'))by('mm-nav').querySelector('button').click();
 else {player.hidden=false;if(typeof openFold==='function')openFold('mms-player')}
 box.open=true;box.scrollIntoView({block:'start',behavior:'smooth'});
};
const mixerButton=d.createElement('button');mixerButton.type='button';mixerButton.textContent='🎚 Mixer';mixerButton.setAttribute('aria-label','Apri Mixer');mixerButton.onclick=openMixer;
(by('mm-tools')||by('top-nav')).append(mixerButton);
// Expand the existing DOM in place: moving media elements can interrupt playback on iOS.
const viewTools=d.createElement('div');viewTools.className='mms-mixer-view-tools';
const medleySummary=box.querySelector('.mms-medley>details>summary');
medleySummary.innerHTML='<span class="mms-focus-long-label">Durata e transizioni</span><span class="mms-focus-short-label">Opzioni</span>';
const viewButton=d.createElement('button');viewButton.type='button';viewButton.id='mms-mixer-expand';viewButton.textContent='⤢ Espandi Mixer';viewButton.setAttribute('aria-expanded','false');viewButton.setAttribute('aria-controls','mms-mixer');viewTools.append(viewButton);
box.querySelector('.mms-mixer-body').prepend(viewTools);
let focusedMixer=null,viewportFrame=0;
function fitMixer(){
 if(!focusedMixer)return;
 const viewport=window.visualViewport,values={'--mms-focus-height':Math.round(viewport?.height||innerHeight)+'px','--mms-focus-width':Math.round(viewport?.width||innerWidth)+'px','--mms-focus-top':Math.round(viewport?.offsetTop||0)+'px','--mms-focus-left':Math.round(viewport?.offsetLeft||0)+'px'};
 for(const [key,value]of Object.entries(values))if(box.style.getPropertyValue(key)!==value)box.style.setProperty(key,value);
}
function resizeMixer(){if(focusedMixer&&!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;fitMixer()})}
function mixerView(expand){
 if(expand){
  if(focusedMixer)return;
  focusedMixer={x:scrollX,y:scrollY,active:d.activeElement,htmlOverflow:d.documentElement.style.overflow,bodyOverflow:d.body.style.overflow};
  box.open=true;box.classList.add('mms-mixer-focus');d.body.classList.add('mms-mixer-focused');d.documentElement.style.overflow='hidden';d.body.style.overflow='hidden';fitMixer();box.scrollTop=0;
  viewButton.textContent='⤡ Torna al player';viewButton.setAttribute('aria-expanded','true');viewButton.focus({preventScroll:true});
 }else if(focusedMixer){
  const previous=focusedMixer;focusedMixer=null;cancelAnimationFrame(viewportFrame);viewportFrame=0;
  box.classList.remove('mms-mixer-focus');d.body.classList.remove('mms-mixer-focused');d.documentElement.style.overflow=previous.htmlOverflow;d.body.style.overflow=previous.bodyOverflow;
  for(const key of ['--mms-focus-height','--mms-focus-width','--mms-focus-top','--mms-focus-left'])box.style.removeProperty(key);
  viewButton.textContent='⤢ Espandi Mixer';viewButton.setAttribute('aria-expanded','false');previous.active?.focus?.({preventScroll:true});window.scrollTo(previous.x,previous.y);
 }
}
viewButton.onclick=()=>mixerView(!focusedMixer);
box.querySelector('summary').addEventListener('click',event=>{if(focusedMixer)event.preventDefault()});
box.addEventListener('keydown',event=>{
 if(!focusedMixer)return;
 if(event.key==='Escape'){event.preventDefault();mixerView(false)}
 else if(event.key==='Tab'){
  const items=[...box.querySelectorAll('button,input,select,a[href],summary,[tabindex]')].filter(element=>!element.disabled&&element.tabIndex>=0&&element.getClientRects().length&&getComputedStyle(element).visibility!=='hidden');
  const first=items[0],last=items[items.length-1];if(event.shiftKey&&d.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&d.activeElement===last){event.preventDefault();first?.focus()}
 }
});
window.addEventListener('resize',resizeMixer);window.visualViewport?.addEventListener('resize',resizeMixer);window.visualViewport?.addEventListener('scroll',resizeMixer);
const toggle=by('mms-mixer-enable'),status=by('mms-mixer-status'),fade=by('mms-mixer-fade');
function levels(){
 const x=Number(fade.value)/100;
 decks.forEach((deck,i)=>{
  const value=Number(deck.level.value)/100*(autoMedley?.fading?0:autoMedley?.weights.get(deck)??(autoMedley?0:i===0?Math.min(1,2*(1-x)):i===1?Math.min(1,2*x):1));
  const gain=gains.get(deck.audio);
  if(gain&&!autoMedley?.fading)gain.gain.setTargetAtTime(value,context.currentTime,.015);
  else deck.audio.volume=value;
  deck.card.querySelector('.mms-deck-level').textContent=deck.level.value+'%';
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
 if(autoMedley){const chosen=toggle.checked;finishMedley('Medley fermato.');toggle.checked=chosen}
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
  const current=deck.select.value;deck.select.replaceChildren(new Option('Raccolta…',''));
  for(const song of list.filter(s=>s.type==='local'&&s.id))deck.select.add(new Option(song.title||'Brano locale',String(song.id)));
  deck.select.value=current;
 }
}
async function load(deck,blob,title){
 const token=deck.token;
 deck.loading=true;deck.error=null;
 if(autoMedley)finishMedley('Medley fermato: selezione dei brani cambiata.');
 deck.audio.pause();deck.audio.removeAttribute('src');deck.audio.load();
 const previous=urls.get(deck.audio);if(previous)URL.revokeObjectURL(previous);
 deck.status.textContent='Preparazione del file…';
 try{
  const ready=window.mmsPrepareMedia?await window.mmsPrepareMedia(blob,true):blob;
  if(token!==deck.token)return;
  const url=URL.createObjectURL(ready);urls.set(deck.audio,url);deck.audio.src=url;deck.title=title;deck.mime=ready.type;deck.loading=false;deck.status.textContent=title;deck.status.title=title;
  // iOS may defer metadata until Play. Do not leave Play disabled after the emptied event.
  deck.update();deck.audio.load();
 }catch(error){if(token===deck.token){deck.loading=false;deck.error=error.message||'Impossibile leggere il file salvato.';deck.status.textContent=deck.error;deck.status.title=deck.error;deck.update()}}
}
for(const deck of decks){
 const play=deck.card.querySelector('.mms-deck-play'),seek=deck.card.querySelector('.mms-deck-seek'),time=deck.card.querySelector('.mms-deck-time');
 function update(){
  const duration=deck.audio.duration,position=deck.audio.currentTime||0;
  play.disabled=!!autoMedley||!deck.audio.getAttribute('src');play.textContent=deck.audio.paused?'▶':'Ⅱ';play.setAttribute('aria-label',(deck.audio.paused?'Riproduci':'Pausa')+' pista '+deck.name);
  const timed=Number.isFinite(duration)&&duration>0;seek.disabled=!!autoMedley||!timed;if(d.activeElement!==seek)seek.value=timed?String(position/duration*100):'0';
  time.textContent=Math.floor(position/60)+':'+String(Math.floor(position%60)).padStart(2,'0');
 }
 deck.update=update;
 play.onclick=()=>{if(deck.audio.paused)deck.audio.play().catch(error=>{deck.status.textContent=error.name==='NotAllowedError'?'Il browser richiede un nuovo tocco su Play.':'Avvio non riuscito: '+(error.name||'errore audio');by('mms-medley-status').textContent='Pista '+deck.name+' · '+deck.status.textContent});else deck.audio.pause()};
 seek.oninput=()=>{if(Number.isFinite(deck.audio.duration))deck.audio.currentTime=Number(seek.value)/100*deck.audio.duration};
 for(const event of ['play','pause','ended','loadedmetadata','emptied','timeupdate','durationchange'])deck.audio.addEventListener(event,update);
 deck.select.addEventListener('focus',refreshLibrary);
 deck.level.addEventListener('input',levels);
 deck.audio.addEventListener('play',connect);
 deck.audio.addEventListener('error',()=>{if(deck.loading||!deck.audio.getAttribute('src')||!deck.audio.error)return;const code=deck.audio.error.code;deck.error='Errore lettore '+code+' · '+(deck.mime||'tipo sconosciuto');deck.status.textContent=deck.error;deck.status.title=deck.error;by('mms-medley-status').textContent='Pista '+deck.name+' · '+deck.error;update()});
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
 if(autoMedley)finishMedley('Medley fermato.');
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
const medleyStart=by('mms-medley-start'),medleyStop=by('mms-medley-stop'),medleyStatus=by('mms-medley-status');
function finishMedley(message){
 const state=autoMedley;if(!state)return;autoMedley=null;
 clearTimeout(medleyTimer);medleyTimer=null;
 for(const track of state.tracks){track.deck.audio.pause();const gain=gains.get(track.deck.audio);if(gain){gain.gain.cancelScheduledValues(0);gain.gain.setValueAtTime(0,context.currentTime)}}
 for(const [element,disabled]of state.controls)element.disabled=disabled;
 for(const track of state.tracks)track.deck.audio.dispatchEvent(new Event('timeupdate'));
 enabled=state.previousMix;toggle.checked=enabled;box.querySelector('summary').textContent=enabled?'Mixer attivo · 3 piste':'Mixer · 3 piste';
 medleyStart.disabled=false;medleyStop.disabled=true;levels();
 medleyStatus.textContent=message;
}
function curve(out,volume){const values=new Float32Array(64);for(let i=0;i<values.length;i++)values[i]=volume*(out?Math.cos(i/(values.length-1)*Math.PI/2):Math.sin(i/(values.length-1)*Math.PI/2));return values}
async function medleyNext(state){
 if(state.busy||autoMedley!==state)return;
 const outgoing=state.tracks[state.index],incoming=state.tracks[state.index+1];
 if(!incoming){finishMedley('Medley terminato. Se REC è attivo, premi Stop REC per salvare.');return}
 state.busy=true;
 try{
  incoming.deck.audio.currentTime=incoming.start;await incoming.deck.audio.play();
  if(autoMedley!==state){incoming.deck.audio.pause();return}
  const seconds=Math.max(.05,Math.min(state.fade,outgoing.length/3,incoming.length/3,Math.max(.05,outgoing.end-outgoing.deck.audio.currentTime))),now=context.currentTime;
  state.fading={until:now+seconds,incoming};
  for(const [track,out]of [[outgoing,true],[incoming,false]]){
   const param=gains.get(track.deck.audio).gain,volume=Number(track.deck.level.value)/100*.7;
   param.cancelScheduledValues(0);param.setValueAtTime(out?volume:0,now);param.setValueCurveAtTime(curve(out,volume),now,seconds);
  }
 }catch{if(autoMedley===state)finishMedley('Il dispositivo ha interrotto l’avvio della pista successiva. Premi Medley per riprovare.')}
 finally{state.busy=false}
}
function medleyTick(state){
 if(autoMedley!==state)return;
 const current=state.tracks[state.index];
 if(context.state!=='running'){finishMedley('Medley interrotto dal dispositivo. Riapri MMS e premi Medley.');return}
 if(state.fading){
  if(context.currentTime>=state.fading.until){
   if(state.fading.ending){finishMedley('Medley terminato. Se REC è attivo, premi Stop REC per salvare.');return}
   current.deck.audio.pause();state.weights.set(current.deck,0);state.index++;state.weights.set(state.tracks[state.index].deck,.7);state.fading=null;levels();
   medleyStatus.textContent='Medley · pista '+state.tracks[state.index].deck.name+' ('+(state.index+1)+'/'+state.tracks.length+')';
  }
 }else if(!state.busy){
  const remaining=current.end-current.deck.audio.currentTime;
  if(state.index<state.tracks.length-1&&remaining<=Math.min(state.fade,current.length/3))medleyNext(state);
  else if(state.index===state.tracks.length-1&&remaining>0&&remaining<=Math.min(state.fade,current.length/3)){
   const now=context.currentTime,seconds=Math.max(.05,remaining),param=gains.get(current.deck.audio).gain,volume=Number(current.deck.level.value)/100*.7;
   param.cancelScheduledValues(0);param.setValueAtTime(volume,now);param.setValueCurveAtTime(curve(true,volume),now,seconds);state.fading={until:now+seconds,ending:true};
  }
  else if(current.deck.audio.ended||remaining<=.05)finishMedley('Medley terminato. Se REC è attivo, premi Stop REC per salvare.');
  else if(current.deck.audio.paused)finishMedley('Medley in pausa. Premi Medley automatico per ripartire.');
 }
 if(autoMedley===state)medleyTimer=setTimeout(()=>medleyTick(state),100);
}
medleyStop.onclick=()=>finishMedley('Medley fermato. Puoi usare di nuovo i comandi manuali.');
medleyStart.onclick=async()=>{
 if(autoMedley)return;
 const loaded=decks.filter(deck=>by('mms-medley-use-'+deck.name).checked&&deck.audio.getAttribute('src'));
 if(loaded.length<2){medleyStatus.textContent='Carica almeno due file nelle piste A, B o C.';return}
 medleyStatus.textContent='Preparazione del medley…';
 const controls=[...box.querySelectorAll('.mms-mixer-deck :is(button,input,select),#mms-mixer-fade,#mms-medley-length,#mms-medley-fade,#mms-medley-tracks input')].map(element=>[element,element.disabled]);
 const state={tracks:loaded.map(deck=>({deck,start:deck.audio.currentTime||0})),weights:new Map(),index:0,busy:true,fading:null,controls,previousMix:enabled,fade:Number(by('mms-medley-fade').value)};
 autoMedley=state;enabled=true;toggle.checked=true;box.querySelector('summary').textContent='Mixer · medley automatico';
 medleyStart.disabled=true;medleyStop.disabled=false;for(const [element]of controls)element.disabled=true;
 media().forEach(element=>element.pause());try{youtube()?.pauseVideo()}catch{}
 let timeout;
 try{
  if(!connect())throw Error('Medley non disponibile in questo browser.');
  for(const gain of gains.values()){gain.gain.cancelScheduledValues(0);gain.gain.setValueAtTime(0,context.currentTime)}
  // Prime every selected media element from this user gesture, including on iPhone.
  const priming=Promise.all(state.tracks.map(track=>track.deck.audio.play()));
  await Promise.race([priming,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Un file non è pronto o non è riproducibile.')),12000)})]);
  clearTimeout(timeout);
  if(autoMedley!==state){state.tracks.forEach(track=>track.deck.audio.pause());return}
  const limit=Number(by('mms-medley-length').value);
  for(const track of state.tracks){
   track.deck.audio.pause();const duration=track.deck.audio.duration;
   if(!Number.isFinite(duration)||duration<=.1)throw Error('Un file non ha una durata valida.');
   if(!limit||duration-track.start<.5)track.start=0;
   track.length=Math.min(limit||duration,duration-track.start);track.end=track.start+track.length;track.deck.audio.currentTime=track.start;
  }
  state.weights.set(state.tracks[0].deck,.7);levels();await state.tracks[0].deck.audio.play();
  if(autoMedley!==state)return;state.busy=false;medleyStatus.textContent='Medley · pista '+state.tracks[0].deck.name+' (1/'+state.tracks.length+')';medleyTick(state);
 }catch(error){if(autoMedley===state)finishMedley(error.message||'Impossibile avviare il medley. Le piste restano disponibili.')}
 finally{clearTimeout(timeout)}
};
window.addEventListener('pagehide',()=>{if(autoMedley)finishMedley('Medley fermato all’uscita dalla pagina.')});
levels();refreshLibrary();
})();

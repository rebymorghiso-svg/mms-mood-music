/* One active source by default. Overlap is an explicit, session-only choice. */
(()=>{'use strict';
const d=document,by=id=>d.getElementById(id);
let enabled=false,last=null,context=null;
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
box.innerHTML=`<summary>Mixer · 2 piste</summary>
 <div class="mms-mixer-body">
 <p>Ascolto normale: un Play mette in pausa le altre sorgenti.</p>
 <label class="mms-mixer-mode"><input id="mms-mixer-enable" type="checkbox"> Attiva Mixer — consenti più brani insieme</label>
 <p id="mms-mixer-status" role="status" aria-live="polite">Mixer spento. Un brano alla volta.</p>
 <div class="mms-mixer-decks"></div>
 <label for="mms-mixer-fade">Dissolvenza A ↔ B</label><input id="mms-mixer-fade" type="range" min="0" max="100" value="50">
 <div class="mms-mixer-youtube"><strong>YouTube integrato</strong><p>Avvia un brano dal player MMS. Con Mixer attivo può accompagnare le piste locali.</p><button id="mms-mixer-yt-pause" type="button">Pausa YouTube</button><label for="mms-mixer-yt-volume">Volume YouTube</label><input id="mms-mixer-yt-volume" type="range" min="0" max="100" value="100"></div>
 <button id="mms-mixer-stop" type="button">Ferma tutte le sorgenti</button>
 <p class="notice">Le piste del Mixer non modificano la raccolta. YouTube richiede Internet; app e schede esterne hanno comandi separati.</p>
 </div>`;
const decks=[];
for(const name of ['A','B']){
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
  const value=Number(deck.level.value)/100*(i===0?Math.min(1,2*(1-x)):Math.min(1,2*x));
  const gain=gains.get(deck.audio);
  if(gain)gain.gain.setTargetAtTime(value,context.currentTime,.015);
  else deck.audio.volume=value;
 });
}
function connect(){
 try{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  context ||= new AudioCtx();
  for(const deck of decks)if(!gains.has(deck.audio)){
   const source=context.createMediaElementSource(deck.audio),gain=context.createGain();
   source.connect(gain);gain.connect(context.destination);deck.audio.volume=1;gains.set(deck.audio,gain);
  }
  context.resume().catch(()=>{});levels();
 }catch{status.textContent='Usa i controlli volume del dispositivo se il browser non consente la dissolvenza.'}
}
toggle.addEventListener('change',()=>{
 enabled=toggle.checked;
 box.querySelector('summary').textContent=enabled?'Mixer attivo · più brani insieme':'Mixer · 2 piste';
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
 last=null;status.textContent=enabled?'Tutte le sorgenti in pausa. Mixer ancora attivo.':'Tutte le sorgenti in pausa. Mixer spento.';
};
levels();refreshLibrary();
})();

/* Shorter listening path; preserve the existing library and playback engines. */
(()=>{'use strict';
const by=id=>document.getElementById(id),method=by('method'),player=by('mms-player'),panel=by('mm-panel');
// Rebuild file-backed IDB blobs for iOS media; never rewrite the saved original.
window.mmsAudioOnlyMp4=async(file,buffer=null)=>{
 const bytes=new Uint8Array(buffer||await file.arrayBuffer()),view=new DataView(bytes.buffer);
 const type=p=>String.fromCharCode(...bytes.subarray(p,p+4));
 const write=(p,s)=>[...s].forEach((c,i)=>bytes[p+i]=c.charCodeAt(0));
 function boxes(start,end){const result=[];for(let p=start;p+8<=end&&result.length<10000;){let size=view.getUint32(p),head=8;if(size===1){if(p+16>end)throw Error('Contenitore MP4 incompleto.');size=view.getUint32(p+8)*4294967296+view.getUint32(p+12);head=16}else if(!size)size=end-p;if(!Number.isSafeInteger(size)||size<head||p+size>end)throw Error('Contenitore MP4 non valido.');result.push({p,end:p+size,head,type:type(p+4)});p+=size}return result}
 const top=boxes(0,bytes.length),movie=top.find(b=>b.type==='moov');if(!movie)throw Error('Traccia audio MP4 non disponibile.');
 const children=b=>boxes(b.p+b.head,b.end),tracks=children(movie).filter(b=>b.type==='trak');let audio=0;
 for(const track of tracks){const mdia=children(track).find(b=>b.type==='mdia'),handler=mdia&&children(mdia).find(b=>b.type==='hdlr');if(handler&&handler.p+handler.head+12<=handler.end&&type(handler.p+handler.head+8)==='soun')audio++;else write(track.p+4,'free')}
 if(!audio)throw Error('Questo MP4 non contiene una traccia audio utilizzabile.');
 const ftyp=top.find(b=>b.type==='ftyp');if(ftyp&&ftyp.p+ftyp.head+4<=ftyp.end)write(ftyp.p+ftyp.head,'M4A ');
 // Cover artwork is not needed by the audio decoder. Keep box lengths and chunk offsets unchanged.
 for(const udta of children(movie).filter(b=>b.type==='udta'))for(const meta of children(udta).filter(b=>b.type==='meta'))for(const ilst of boxes(meta.p+meta.head+4,meta.end).filter(b=>b.type==='ilst'))for(const cover of children(ilst).filter(b=>b.type==='covr'))write(cover.p+4,'free');
 return new Blob([bytes],{type:'audio/mp4'});
};
window.mmsPrepareMedia=async(file,audioOnly=false)=>{
 const apple=typeof isAppleMobile!=='undefined'&&isAppleMobile;
 const data=await (apple?file:file.slice(0,64)).arrayBuffer(),a=new Uint8Array(data);
 const tag=(p,n)=>String.fromCharCode(...a.subarray(p,p+n));let type=file.type;
 if(audioOnly&&tag(4,4)==='ftyp')return window.mmsAudioOnlyMp4(file,apple?data:null);
 if(tag(0,3)==='ID3'||(a[0]===255&&(a[1]&224)===224&&(a[1]&6)!==0))type='audio/mpeg';
 else if(tag(0,4)==='RIFF'&&tag(8,4)==='WAVE')type='audio/wav';
 else if(tag(4,4)==='ftyp')type=await mmsMp4TrackKind(file)==='video'?'video/mp4':'audio/mp4';
 else if(a[0]===255&&(a[1]&246)===240)type='audio/aac';
 else if(tag(0,4)==='fLaC')type='audio/flac';
 else if(tag(0,4)==='OggS')type='audio/ogg';
 if(!a.length)throw Error('Il file salvato è vuoto. L’originale non è stato modificato.');
 return apple?new Blob([data],{type}):type!==file.type?new Blob([file],{type}):file;
};
// Start listening inside MMS at every launch; external actions remain explicit.
method.value='mms';
try{
 localStorage.setItem('mms-mood-method',JSON.stringify('mms'));
 localStorage.setItem('mms-mood-method-v262-explicit','true');
}catch{}
for(const option of method.options)option.textContent=({mms:'Dentro MMS',https:'Apri nel browser',brave:'Apri in Brave (esterno)'})[option.value]||option.textContent;
if(typeof isAppleMobile!=='undefined'&&isAppleMobile){
 const help=document.createElement('details');help.id='mms-brave-help';
 const summary=document.createElement('summary');summary.textContent='Protezione annunci su iPhone';help.append(summary);
 const info=document.createElement('p');info.textContent='L’icona web sulla Home non usa le protezioni Brave. Puoi provare MMS dentro Brave con YouTube nel player interno. Il blocco degli annunci dipende da Brave e non è garantito per ogni video.';help.append(info);
 const data=document.createElement('p');data.textContent='Brave ha un archivio separato. La raccolta attuale resta qui: il backup completo qui sotto include anche i file audio/video salvati in MMS.';help.append(data);
 const launch=document.createElement('button');launch.type='button';launch.id='mms-open-in-brave';launch.textContent='Prova MMS in Brave';
 launch.onclick=()=>{const url=new URL('.',location.href);url.searchParams.set('player','internal');url.searchParams.set('transfer','1');location.href='brave://open-url?url='+encodeURIComponent(url.href)};help.append(launch);
 const steps=document.createElement('p');steps.textContent='Se la prova funziona: in Comandi Rapidi crea un comando Brave → Apri sito web con l’indirizzo di MMS, poi aggiungilo alla Home. Avvierai MMS in Brave con un tocco.';help.append(steps);
 method.after(help);
}
if(panel){
 by('mm-meta').before(player);
 const advanced=document.createElement('details');advanced.id='mms-youtube-options';
 const summary=document.createElement('summary');summary.textContent='Opzioni YouTube';advanced.append(summary);
 const options=[by('queue-toggle')?.closest('.actions'),by('queue-shuffle')?.closest('label'),by('queue-repeat')?.closest('label'),by('queue-external'),by('queue-list')?.closest('details')];
 for(const child of options)if(child)advanced.append(child);
 player.append(advanced);
 const sync=()=>panel.classList.toggle('mms-youtube-active',!player.hidden);
 new MutationObserver(sync).observe(player,{attributes:true,attributeFilter:['hidden']});sync();
}
const search=by('search'),searchBox=search.closest('.quick-search');
const go=[...searchBox.querySelectorAll('button')].find(button=>button.textContent.trim()==='Cerca');
function selectedSource(event){return (!go?event?.target?.closest('button[data-source]')?.dataset.source:null)||searchBox.querySelector('button[data-source][aria-pressed="true"]')?.dataset.source||'youtube'}
function updateSearch(){
 if(!go)return;
 const source=selectedSource();if(source==='local')return;
 const parsed=parse(search.value);
 const internal=method.value==='mms'&&parsed?.id&&['youtube','music'].includes(source);
 go.textContent=internal?'▶ Ascolta qui':'Cerca su '+({youtube:'YouTube',music:'YT Music',spotify:'Spotify'}[source]||'YouTube')+' ↗';
 search.placeholder=source==='spotify'?'Artista o titolo su Spotify':'Link YouTube o nome da cercare';
}
function directPlay(event){
 if(method.value!=='mms'||!['youtube','music'].includes(selectedSource(event)))return;
 if(event.type==='keydown'&&(event.key!=='Enter'||event.target!==search))return;
 if(event.type==='click'&&(go?event.target.closest('button')!==go:!event.target.closest('button[data-source]')))return;
 const parsed=parse(search.value);if(!parsed?.id)return;
 event.preventDefault();event.stopImmediatePropagation();
 const saved=library.find(song=>song.type!=='local'&&parse(song.url)?.id===parsed.id);
 queueStart(saved||{id:'mms-preview-'+parsed.id,title:'YouTube · ascolto dal link',url:parsed.url,type:'youtube',mood:current});
}
searchBox.addEventListener('click',directPlay,true);searchBox.addEventListener('keydown',directPlay,true);
search.addEventListener('input',updateSearch);method.addEventListener('change',updateSearch);
searchBox.querySelectorAll('button[data-source]').forEach(button=>button.addEventListener('click',()=>queueMicrotask(updateSearch)));
updateSearch();
// A pasted link is a preview until the user explicitly saves it through the existing form.
const save=document.createElement('button');save.type='button';save.id='mms-save-playing-link';save.textContent='＋ Salva nella raccolta';
player.append(save);
function previewState(){
 const song=queueActive?queue[queueIndex]:null,unsaved=!!song&&!library.some(item=>item.id===song.id);
 save.hidden=!unsaved;
 if(unsaved&&by('mm-fav')){by('mm-fav').disabled=true;by('mm-fav').title='Salva prima il brano nella raccolta'}
 else if(by('mm-fav'))by('mm-fav').removeAttribute('title');
}
save.onclick=()=>{
 const song=queue[queueIndex];if(!song)return;
 openFold('discover');by('url').value=song.url;by('title').value='';by('artist').value='';
 if(typeof lookupMetadata==='function')lookupMetadata();
 by('smart-save').scrollIntoView({block:'start'});
};
new MutationObserver(previewState).observe(by('queue-title'),{childList:true,subtree:true});previewState();
// Freeze the local listening order and prepare the next source before the ended gesture.
const continuous=by('continuous'),continuousKey='mms-player-local-continuous';let localSequence=null;
try{continuous.checked=localStorage.getItem(continuousKey)!=='false'}catch{continuous.checked=true}
function clearSequence(){if(localSequence?.ready)URL.revokeObjectURL(localSequence.ready.url);localSequence=null}
function prepareNext(state){
 const next=state.items[state.index+1];state.ready=null;state.error=null;
 state.pending=(async()=>{
  if(!next)return;
  try{
   const file=await dbOp('get',next.id);if(localSequence!==state)return;
   if(!file)throw Error('Il file del prossimo brano non è presente in questo archivio.');
   const blob=await window.mmsPrepareMedia(file,state.media.id==='audio');if(localSequence!==state)return;
   state.ready={song:next,url:URL.createObjectURL(blob)};
  }catch(error){if(localSequence===state)state.error=error.message||'Il prossimo file non è leggibile.'}
 })();
}
function trackLocal(media){
 if(!continuous.checked||!['audio','video'].includes(media.id))return;
 if(localSequence?.id===playingId&&localSequence.media===media)return;
 if(localSequence?.advancing===playingId){const state=localSequence;state.id=playingId;state.index++;state.advancing=null;prepareNext(state);return}
 clearSequence();const selected=library.find(s=>s.id===playingId);if(!selected)return;
 const candidates=(document.body.classList.contains('mms-minimal')?library:visible()).filter(s=>s.type==='local');
 const items=candidates.some(s=>s.id===selected.id)?candidates:library.filter(s=>s.type==='local'&&s.mood===selected.mood);
 const state={id:playingId,items:items.slice(),index:items.findIndex(s=>s.id===playingId),media};localSequence=state;prepareNext(state);
}
continuous.addEventListener('change',()=>{try{localStorage.setItem(continuousKey,String(continuous.checked))}catch{}clearSequence();if(continuous.checked)for(const id of ['audio','video'])if(!by(id).paused)trackLocal(by(id))});
document.addEventListener('play',event=>{if(['audio','video'].includes(event.target.id))trackLocal(event.target);else if(event.target instanceof HTMLMediaElement)clearSequence()},true);
const previousClaim=window.mmsPlayback?.claim;if(previousClaim)window.mmsPlayback.claim=function(source){if(source==='youtube')clearSequence();return previousClaim(source)};
for(const id of ['audio','video'])by(id).onended=()=>{
 const state=localSequence;if(!continuous.checked||!state||state.media!==by(id)||state.id!==playingId)return;
 if(!state.items[state.index+1]){by('playing').textContent='Riproduzione locale terminata.';clearSequence();return}
 function advance(){
  if(localSequence!==state||!continuous.checked||playingId!==state.id)return;
  const ready=state.ready;if(!ready){by('playing').textContent=state.error||'Il prossimo file non è pronto. Premi Play per riprendere.';return}
  if(!library.some(s=>s.id===ready.song.id)){by('playing').textContent='Il prossimo brano è stato rimosso dalla raccolta.';clearSequence();return}
  state.ready=null;state.advancing=ready.song.id;const previousURL=objectURL;objectURL=ready.url;playingId=ready.song.id;
  state.media.src=ready.url;state.media.hidden=false;by('playing').textContent=ready.song.title;
  state.media.play().catch(()=>{by('playing').textContent=ready.song.title+' · Il browser richiede un tocco su Play per continuare.'});
  if(previousURL)URL.revokeObjectURL(previousURL);
 }
 if(state.ready)advance();else{by('playing').textContent='Preparazione del prossimo brano…';state.pending.then(advance)}
};
window.addEventListener('pagehide',clearSequence);
})();

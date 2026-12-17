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
if(go){
const external=document.createElement('button');external.type='button';external.id='mms-source-external';external.style.cssText='width:100%;margin-top:7px;background:#102332;border:1px solid #38bdf8;color:#fff';external.textContent='↗ Apri fonte esterna';go.after(external);
const help=document.createElement('p');help.style.cssText='font-size:12px;color:#d8b8ff;margin:6px 0';external.after(help);
const results=document.createElement('div');results.id='mms-internal-results';help.after(results);
const spot=document.createElement('section');spot.hidden=true;spot.id='mms-spotify-player';const close=document.createElement('button');close.type='button';close.textContent='Chiudi lettore Spotify';const frame=document.createElement('iframe');frame.title='Lettore ufficiale Spotify';frame.style.cssText='width:100%;height:352px;border:0;border-radius:12px';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';spot.append(close,frame);(panel||searchBox).append(spot);
function clearSpotify(){spot.hidden=true;frame.removeAttribute('src')}
close.onclick=clearSpotify;
function selectedSource(){return searchBox.querySelector('button[data-source][aria-pressed="true"]')?.dataset.source||'youtube'}
const names={youtube:'YouTube',music:'YT Music',spotify:'Spotify'};
function sourceURL(q,source){const p=parse(q);if(p&&(source==='spotify'?p.source==='Spotify':!!p.id))return p.url;return (source==='spotify'?'https://open.spotify.com/search/':source==='music'?'https://music.youtube.com/search?q=':'https://www.youtube.com/results?search_query=')+encodeURIComponent(q)}
function remember(){try{sessionStorage.setItem('mms-source-query-v1',JSON.stringify({query:search.value,source:selectedSource()}))}catch{}}
function updateSearch(){const source=selectedSource();external.hidden=help.hidden=results.hidden=source==='local';if(source==='local')return;go.textContent='▶ Ascolta in MMS';go.style.borderColor='#bd65ff';external.textContent='↗ Apri '+names[source]+' all’esterno';search.placeholder='Titolo, artista o link del brano';help.textContent='MMS: link o brani già salvati. Esterno: ricerca completa su '+names[source]+'.';results.replaceChildren();remember()}
function compatible(p,source){return p&&(source==='spotify'?p.source==='Spotify':!!p.id)}
function playInside(p,song){results.replaceChildren();if(p.id){clearSpotify();queueStart(song||{id:'mms-preview-'+p.id,title:(p.source||'YouTube')+' · ascolto dal link',url:p.url,type:'youtube',mood:current});return}const u=new URL(p.url);const match=u.pathname.match(/^\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)\/?$/);if(!match){help.textContent='Incolla il link Spotify di un brano, album o playlist.';return}queueStop();for(const id of ['audio','video'])by(id)?.pause();openFold('mms-player');spot.hidden=false;frame.src='https://open.spotify.com/embed/'+match[1]+'/'+match[2];spot.scrollIntoView({block:'center'});help.textContent='Lettore ufficiale Spotify: durata, accesso e annunci dipendono da Spotify.'}
function internal(event){if(selectedSource()==='local')return;if(event.type==='keydown'&&(event.key!=='Enter'||event.target!==search))return;if(event.type==='click'&&event.target.closest('button')!==go)return;event.preventDefault();event.stopImmediatePropagation();const q=search.value.trim(),source=selectedSource();remember();results.replaceChildren();if(!q){search.focus();return}const p=parse(q);if(compatible(p,source)){playInside(p,library.find(song=>parse(song.url)?.url===p.url));return}const words=q.toLocaleLowerCase('it').split(/\s+/);const matches=library.filter(song=>song.type!=='local'&&compatible(parse(song.url),source)&&words.every(w=>(song.title+' '+(song.artist||'')).toLocaleLowerCase('it').includes(w))).slice(0,30);for(const song of matches){const b=document.createElement('button');b.type='button';b.textContent='▶ '+song.title+(song.artist?' — '+song.artist:'');b.onclick=()=>playInside(parse(song.url),song);results.append(b)}help.textContent=matches.length?'Scegli un brano dalla raccolta MMS.':'Nessun brano salvato trovato. Cerca all’esterno, copia il link e incollalo qui per ascoltare in MMS.'}
external.onclick=()=>{const q=search.value.trim();if(!q){search.focus();return}remember();const url=sourceURL(q,selectedSource());const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();help.textContent='Fonte aperta separatamente. Torna a MMS dal selettore app o dalla scheda precedente.'};
searchBox.addEventListener('click',internal,true);searchBox.addEventListener('keydown',internal,true);
search.addEventListener('input',updateSearch);searchBox.querySelectorAll('button[data-source]').forEach(b=>b.addEventListener('click',()=>queueMicrotask(updateSearch)));
try{const saved=JSON.parse(sessionStorage.getItem('mms-source-query-v1')||'null');if(saved){searchBox.querySelector('button[data-source="'+(['youtube','music','spotify'].includes(saved.source)?saved.source:'youtube')+'"]')?.click();search.value=String(saved.query||'')}}catch{}
updateSearch();
}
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

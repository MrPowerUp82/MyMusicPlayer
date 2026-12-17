'use strict';
const paths={library:'<rect x="4" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="m16 5 4-1 4 15-4 1z"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.9 8.7 8.9-8.7a5.5 5.5 0 0 0 0-7.8Z"/>',spark:'<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 14-2l1 2M19 16a8 8 0 0 1-14 2l-1-2"/>',plus:'<path d="M12 5v14M5 12h14"/>',folder:'<path d="M3 6h7l2 2h9v12H3z"/>',arrowLeft:'<path d="m12 5-7 7 7 7M5 12h15"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',install:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M9 18h6m-3-13v8m-3-3 3 3 3-3"/>',trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13 5h5v-5"/>',shrink:'<path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/>',play:'<path d="m9 5 12 7-12 7Z" fill="currentColor" stroke="none"/>',pause:'<path d="M8 5h3v14H8zM15 5h3v14h-3z" fill="currentColor" stroke="none"/>',prev:'<path d="M5 5v14m14-14L7 12l12 7Z" fill="currentColor"/>',next:'<path d="M19 5v14M5 5l12 7-12 7Z" fill="currentColor"/>',shuffle:'<path d="m18 3 4 4-4 4M18 13l4 4-4 4M2 7h3c5 0 9 10 14 10h3M2 17h3c5 0 9-10 14-10h3"/>',repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',volume:'<path d="M3 9v6h4l5 4V5L7 9zM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m10 2-1 3-3 1-3 0-1 4 2 2-1 3 2 3 3-1 2 2 1 3 4-1 1-3 3-1 2-3-2-2 1-3-2-3-3 1-2-2-1-3z"/>',music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5" fill="currentColor"/><ellipse cx="18" cy="16" rx="3" ry="2.5" fill="currentColor"/>'};
const icon=k=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>';
function putIcon(el,k){el.querySelector(':scope > svg.icon')?.remove();el.insertAdjacentHTML('afterbegin',icon(k));}
document.querySelectorAll('[data-icon]').forEach(el=>putIcon(el,el.dataset.icon));
const manage=$('manage');
function syncLibraryMenu(){manage.open=!compactLayout.matches;}
compactLayout.addEventListener('change',syncLibraryMenu);
syncLibraryMenu();
document.addEventListener('click',e=>{
  if(compactLayout.matches&&manage.open&&!manage.contains(e.target))manage.open=false;
});
manage.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&compactLayout.matches&&manage.open){
    manage.open=false;
    manage.querySelector('summary').focus();
  }
});
let saved=[],favorites=new Set(),onlyFavorites=false,folderView=false,selectedFolder=null,shuffle=false,repeat=false,history=[],installPrompt=null,busy=false,dbPromise,transient=[];
const SETTINGS_KEY='orbita.settings',PLAYBACK_KEY='orbita.playback';
let restoredPlayback=false,lastPlaybackSave=0,lastPlaybackJSON='';
function readPreference(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
}
let preferenceWarning=false;
function writePreference(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));}catch{
    if(!preferenceWarning){preferenceWarning=true;notify('Não foi possível salvar suas preferências neste navegador.');}
  }
}
const storedFavorites=readPreference('orbita.favorites',[]);
if(Array.isArray(storedFavorites))favorites=new Set(storedFavorites.filter(k=>typeof k==='string'));
const preferences=readPreference(SETTINGS_KEY,{});
function numericPreference(value,min,max,fallback){
  return typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
}
shuffle=preferences.shuffle===true;
repeat=preferences.repeat===true;
folderView=preferences.folderView===true;
onlyFavorites=!folderView&&preferences.onlyFavorites===true;
selectedFolder=folderView&&typeof preferences.selectedFolder==='string'?preferences.selectedFolder:null;
function savePreferences(){
  writePreference(SETTINGS_KEY,{
    volume:+$('volume').value,shuffle,repeat,onlyFavorites,folderView,selectedFolder,
    strength:+$('strength').value,quality:+$('quality').value
  });
}
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('orbita-music',1);r.onupgradeneeded=()=>r.result.createObjectStore('tracks',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return dbPromise;}
async function store(method,value){const conn=await db();return new Promise((resolve,reject)=>{const tx=conn.transaction('tracks',method==='getAll'?'readonly':'readwrite'),r=tx.objectStore('tracks')[method](...(value===undefined?[]:[value]));tx.oncomplete=()=>resolve(r.result);tx.onerror=tx.onabort=()=>reject(tx.error||r.error);});}
const keyFor=t=>t.id||('remote:'+t.url);
function infoFor(t){const raw=t.name.replace(/\.[^.]+$/,'');const i=raw.indexOf(' - ');return i>0?{title:raw.slice(i+3),artist:raw.slice(0,i)}:{title:raw,artist:'Artista desconhecido'};}
const active=()=>mode==='file'?tracks[index]:null;
function catalog(){const merged=new Map(libraryTracks.map(t=>[keyFor(t),t]));for(const t of [...saved,...transient])merged.set(keyFor(t),t);return [...merged.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));}
// Store the stable track ID rather than a list index, since the library may change.
function savePlayback(force=false){
  const t=active(),now=Date.now();
  if(!t||(!force&&now-lastPlaybackSave<2000))return;
  const seconds=position();
  const state={track:keyFor(t),position:Number.isFinite(seconds)?Math.max(0,seconds):0,
    queue:tracks.map(keyFor),history:history.map(i=>tracks[i]).filter(Boolean).slice(-300).map(keyFor)};
  const json=JSON.stringify(state);
  lastPlaybackSave=now;
  if(json===lastPlaybackJSON)return;
  writePreference(PLAYBACK_KEY,state);lastPlaybackJSON=json;
}
async function restorePlayback(){
  if(mode)return;
  const state=readPreference(PLAYBACK_KEY,null);
  if(!state||typeof state.track!=='string')return;
  const data=catalog().filter(t=>navigator.onLine||t.blob),byKey=new Map(data.map(t=>[keyFor(t),t]));
  if(!byKey.has(state.track))return;
  const queue=Array.isArray(state.queue)?[...new Set(state.queue)].map(k=>byKey.get(k)).filter(Boolean):[];
  if(!queue.length)queue.push(...data);
  if(!queue.some(t=>keyFor(t)===state.track))queue.push(byKey.get(state.track));
  const indices=new Map(queue.map((t,i)=>[keyFor(t),i]));
  history=Array.isArray(state.history)?state.history.map(k=>indices.get(k)).filter(Number.isInteger):[];
  setTracks(queue);
  restoredPlayback=true;
  await loadTrack(indices.get(state.track),{autoplay:false,resumeAt:numericPreference(state.position,0,Number.MAX_SAFE_INTEGER,0)});
}
// Public catalog paths are relative to musics/; local import paths include
// their original folder. Separate the roots so identically named folders
// from the public catalog and device remain independent.
function folderFor(t){
  const path=(t.path||t.name||'').split('/').filter(Boolean);
  path.pop();
  return [t.url?'musics':'Dispositivo',...path].join('/');
}
function groupedFolders(data){
  const groups=new Map();
  for(const t of data){
    const key=folderFor(t);
    groups.set(key,(groups.get(key)||0)+1);
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b,'pt-BR'));
}
function query(){return $('search').value.trim().toLocaleLowerCase('pt-BR');}
function folderOverview(){return folderView&&selectedFolder===null;}
function visible(data=catalog()){
  if(folderOverview())return [];
  const q=query();
  return data.filter(t=>(!folderView||folderFor(t)===selectedFolder)
    &&(!onlyFavorites||favorites.has(keyFor(t)))
    &&(!q||(t.name+' '+(t.path||'')).toLocaleLowerCase('pt-BR').includes(q)));
}
function collectionQueue(){
  const data=visible();
  return data.length||folderView?data:catalog();
}
function canContinue(){
  const t=active();
  return restoredPlayback&&t&&(!folderView||(!folderOverview()&&folderFor(t)===selectedFolder));
}
function renderFolders(all){
  const list=$('folderList'),q=query(),groups=groupedFolders(all).filter(([path])=>!q||path.toLocaleLowerCase('pt-BR').includes(q));
  list.replaceChildren();
  $('listCount').textContent=groups.length+(groups.length===1?' pasta':' pastas');
  if(!groups.length){
    const empty=document.createElement('div');empty.className='empty';
    empty.textContent=all.length?'Nenhuma pasta encontrada.':'Importe uma pasta ou adicione músicas para começar.';
    list.append(empty);return;
  }
  for(const [path,count] of groups){
    const item=document.createElement('div');item.setAttribute('role','listitem');
    const button=document.createElement('button');button.className='folder-card';button.dataset.folder=path;
    const cover=document.createElement('span');cover.className='cover';cover.innerHTML=icon('folder');
    const details=document.createElement('span');details.className='folder-details';
    const name=document.createElement('strong');name.textContent=path;
    const total=document.createElement('small');total.textContent=count+(count===1?' faixa':' faixas');
    details.append(name,total);button.append(cover,details);
    button.onclick=()=>openFolders(path);item.append(button);list.append(item);
  }
}
function like(t){if(!t)return;const k=keyFor(t);favorites.has(k)?favorites.delete(k):favorites.add(k);writePreference('orbita.favorites',[...favorites]);render();sync();}
function btn(k,label,action){const b=document.createElement('button');b.className='icon-btn';b.dataset.icon=k;b.innerHTML=icon(k);b.title=label;b.setAttribute('aria-label',label);b.onclick=action;return b;}
function render(){
const all=catalog(),overview=folderOverview(),data=visible(all),list=$('trackList');
list.replaceChildren();
$('folderList').hidden=!overview;$('trackList').hidden=overview;$('listColumns').hidden=overview;
$('folderBack').hidden=!folderView||overview;
$('listTitle').textContent=folderView?(selectedFolder===null?'Pastas':selectedFolder):onlyFavorites?'Favoritas':'Sua biblioteca';
$('search').placeholder=overview?'Buscar pastas':folderView?'Buscar na pasta':'Buscar na biblioteca';
$('search').setAttribute('aria-label',$('search').placeholder);
$('listCount').textContent=data.length+' faixas';
const selected=active();
if(overview){renderFolders(all);}else{
if(!data.length){const e=document.createElement('div');e.className='empty';const h=document.createElement('strong');h.textContent=onlyFavorites?'Nenhuma favorita encontrada':$('search').value?'Nenhuma faixa encontrada':folderView?'Nenhuma faixa nesta pasta':'Sua biblioteca está vazia';const p=document.createElement('p');p.textContent=onlyFavorites?'Use o coração de uma faixa para salvá-la.':$('search').value?'Experimente outro termo.':'Importe arquivos MP3, Opus ou uma pasta inteira. As músicas ficam neste dispositivo.';e.append(h,p);list.append(e);}
data.forEach((t,i)=>{const el=document.createElement('div');el.className='track-row'+(selected&&keyFor(selected)===keyFor(t)?' current':'');el.setAttribute('role','listitem');const info=infoFor(t),n=document.createElement('span');n.className='row-num';n.textContent=i+1;n.setAttribute('aria-hidden','true');const b=document.createElement('button');b.className='row-main';b.onclick=()=>playFrom(data,i);b.setAttribute('aria-label','Reproduzir '+info.title);const c=document.createElement('span');c.className='cover';c.innerHTML=icon('music');const text=document.createElement('span');text.className='row-text';const title=document.createElement('span');title.className='track-title';title.textContent=info.title;title.title=info.title;const artist=document.createElement('small');artist.textContent=info.artist+(t.blob?' · Offline':' · Online');artist.title=artist.textContent;text.append(title,artist);b.append(c,text);const folder=document.createElement('span');folder.className='folder';folder.textContent=folderFor(t);folder.title=folder.textContent;const actions=document.createElement('div');actions.className='row-actions';const heart=btn('heart','Favoritar '+info.title,()=>like(t));heart.setAttribute('aria-pressed',String(favorites.has(keyFor(t))));actions.append(heart);if(t.blob)actions.append(btn('trash','Remover cópia local de '+info.title,()=>removeLocal(t)));else if(t.url)actions.append(btn('download','Salvar offline: '+info.title,()=>downloadOne(t)));el.append(n,b,folder,actions);list.append(el);});
}
const offline=all.filter(t=>t.blob).length,continuing=canContinue();
$('library').disabled=folderView&&!overview&&!continuing&&!data.length;
$('library').textContent=continuing?'Continuar música':overview?'Ver pastas':folderView?'Reproduzir pasta':all.length?'Reproduzir biblioteca':'Adicionar músicas';
putIcon($('library'),overview?'folder':'play');$('libraryStatus').textContent=all.length+' faixas · '+offline+' disponíveis offline';$('saveOffline').hidden=!all.some(t=>t.url&&!t.blob);$('saveOffline').disabled=busy||!navigator.onLine;}
async function refresh(){const online=await scanLibrary();if(online)libraryTracks=online;try{saved=await store('getAll');}catch{notify('Armazenamento offline indisponível neste navegador.');}render();sync();await restorePlayback();}
async function importFiles(files){const list=Array.from(files).filter(f=>/\.(mp3|opus)$/i.test(f.name));if(!list.length){notify('Nenhum arquivo MP3 ou Opus encontrado.');return;}let count=0,temporary=0;for(const f of list){const path=f.webkitRelativePath||f.name,id='local:'+path+':'+f.size+':'+f.lastModified;const t={id,name:f.name,path,blob:f};try{await store('put',t);count++;}catch{transient=transient.filter(x=>x.id!==id);transient.push(t);temporary++;}}try{await navigator.storage?.persist?.();}catch{}await refresh();setView(false);$('search').value='';render();notify(count+' faixa(s) salva(s) offline'+(temporary?' · '+temporary+' apenas nesta sessão (armazenamento indisponível)':''));}
$('files').onchange=e=>{const list=Array.from(e.target.files);e.target.value='';importFiles(list);};$('folderFiles').onchange=e=>{const list=Array.from(e.target.files);e.target.value='';importFiles(list);};$('folderImport').onclick=()=>$('folderFiles').click();
async function removeLocal(t){if(!confirm('Remover apenas a cópia do aplicativo? O arquivo original não será alterado.'))return;try{await store('delete',keyFor(t));}catch{notify('Não foi possível remover a cópia.');return;}transient=transient.filter(x=>keyFor(x)!==keyFor(t));await refresh();}
async function saveRemote(t){const r=await fetch(t.url);if(!r.ok)throw Error('download');const blob=await r.blob();if(!blob.size)throw Error('empty');await store('put',{...t,id:keyFor(t),blob});}
async function downloadOne(t){if(busy)return;busy=true;render();try{await saveRemote(t);notify('Faixa salva offline.');}catch{notify('Falha ao salvar. Verifique a conexão e o espaço disponível.');}finally{busy=false;await refresh();}}
$('saveOffline').onclick=async()=>{if(busy)return;busy=true;const list=catalog().filter(t=>t.url&&!t.blob);render();let n=0;for(const t of list){try{await saveRemote(t);n++;notify('Salvando offline: '+n+'/'+list.length);}catch{notify('Download interrompido. As faixas concluídas foram salvas.');break;}}busy=false;await refresh();notify(n+' de '+list.length+' faixas salvas offline.');};
function sync(){const t=active(),playing=isPlaying(),b=$('play');if(b.dataset.state!==String(playing)){putIcon(b,playing?'pause':'play');b.dataset.state=String(playing);b.setAttribute('aria-label',playing?'Pausar':'Reproduzir');}$('like').disabled=!t;$('like').setAttribute('aria-pressed',String(!!t&&favorites.has(keyFor(t))));const visualState=playing?'Em reprodução':mode?'Pausado':'Aguardando música';
if($('visualStatus').textContent!==visualState)$('visualStatus').textContent=visualState;
$('stage').classList.toggle('playing',playing);
const info=t?infoFor(t):null;
const title=info?.title||(mode==='demo'?'Órbita — Demo':'Visualizador');
const artist=info?.artist||(mode==='demo'?'Composição original':'');
if($('stageTitle').textContent!==title){$('stageTitle').textContent=title;$('stageTitle').title=title;}
if($('stageArtist').textContent!==artist){$('stageArtist').textContent=artist;$('stageArtist').title=artist;$('stageArtist').hidden=!artist;}
updateRangeFill($('seek'));$('shuffle').setAttribute('aria-pressed',String(shuffle));$('repeat').setAttribute('aria-pressed',String(repeat));$('prev').disabled=mode!=='file'||(!history.length&&index===0&&!repeat&&position()<=3);$('next').disabled=mode!=='file'||(!repeat&&!shuffle&&index>=tracks.length-1)||tracks.length<2&&!repeat;syncMediaSession();}
// System media controls (keyboard, headset and OS media panel).
const mediaSession=navigator.mediaSession;
let mediaTrack=null,mediaState=null,mediaDuration=0,mediaPositionUpdate=-Infinity;
function syncMediaSession(forcePosition=false){
  if(!mediaSession)return;
  const t=active(),track=t?keyFor(t):mode==='demo'?'demo':null;
  const state=mode?(isPlaying()?'playing':'paused'):'none';
  const changed=track!==mediaTrack||state!==mediaState;
  if(track!==mediaTrack){
    mediaTrack=track;
    try{
      const info=t?infoFor(t):{title:'Órbita — composição original',artist:'Órbita'};
      mediaSession.metadata=track&&typeof MediaMetadata!=='undefined'?new MediaMetadata({
        ...info,album:'Órbita',
        artwork:[192,512].map(size=>({src:new URL('icon-'+size+'.png',location.href).href,sizes:size+'x'+size,type:'image/png'}))
      }):null;
    }catch{}
  }
  if(state!==mediaState){
    mediaState=state;
    try{mediaSession.playbackState=state;}catch{}
  }
  const d=mode?duration():0,now=performance.now();
  if(forcePosition||changed||d!==mediaDuration||now-mediaPositionUpdate>=1000){
    mediaDuration=d;mediaPositionUpdate=now;
    try{
      if(Number.isFinite(d)&&d>0)mediaSession.setPositionState({duration:d,position:clamp(position(),0,d),playbackRate:mode==='file'?audio.playbackRate:1});
      else mediaSession.setPositionState();
    }catch{}
  }
}
function mediaPlay(){
  if(!mode){
    const data=collectionQueue();
    if(data.length)return playFrom(data,0);
  }else if(mode==='demo'&&!demoBuffer)return startDemo();
  else if(!isPlaying())return toggle();
}
function mediaPause(){
  if(!mode)return;
  ++session;
  if(mode==='demo'){
    if(demoPlaying){demoOffset=position();stopDemo();}
  }else audio.pause();
  updateControls();
}
function mediaSeek(seconds){
  if(!mode||!Number.isFinite(seconds)||!duration())return;
  const target=clamp(seconds,0,duration());
  if(mode==='demo'){
    if(demoPlaying&&target<duration())playDemoAt(target);else{stopDemo();demoOffset=target;}
  }else{pendingResume=null;audio.currentTime=target;}
  resetAnalysis();updateControls();syncMediaSession(true);savePlayback(true);
}
function mediaStop(){
  if(!mode)return;
  // Cancel pending track starts as well as currently playing audio.
  mediaPause();
  if(mode==='demo')demoOffset=0;else{pendingResume=null;audio.currentTime=0;}
  resetAnalysis();updateControls();syncMediaSession(true);savePlayback(true);
}
const mediaActions={
  play:mediaPlay,pause:mediaPause,stop:mediaStop,
  previoustrack:()=>$('prev').click(),nexttrack:()=>$('next').click(),
  seekbackward:e=>mediaSeek(position()-(e.seekOffset??10)),
  seekforward:e=>mediaSeek(position()+(e.seekOffset??10)),
  seekto:e=>mediaSeek(e.seekTime)
};
if(mediaSession){
  for(const [action,handler] of Object.entries(mediaActions)){
    try{mediaSession.setActionHandler(action,handler);}catch{}
  }
}
const mediaKeys={
  MediaPlayPause:()=>isPlaying()?mediaPause():mediaPlay(),
  MediaPlay:mediaPlay,MediaPause:mediaPause,MediaStop:mediaStop,
  MediaTrackNext:mediaActions.nexttrack,MediaNextTrack:mediaActions.nexttrack,
  MediaTrackPrevious:mediaActions.previoustrack,MediaPreviousTrack:mediaActions.previoustrack
};
// Some browsers deliver media keys as DOM events instead of MediaSession actions.
// Do not intercept system volume keys or ordinary text-input shortcuts.
window.addEventListener('keydown',e=>{
  const action=Object.hasOwn(mediaKeys,e.key)?mediaKeys[e.key]:Object.hasOwn(mediaKeys,e.code)?mediaKeys[e.code]:null;
  if(typeof action!=='function'||e.defaultPrevented)return;
  e.preventDefault();
  if(!e.repeat)action();
});
audio.addEventListener('timeupdate',()=>savePlayback());
audio.addEventListener('pause',()=>savePlayback(true));
audio.addEventListener('seeked',()=>{syncMediaSession(true);savePlayback(true);});
audio.addEventListener('play',()=>{if(restoredPlayback){restoredPlayback=false;render();}});
window.addEventListener('pagehide',()=>savePlayback(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)savePlayback(true);});

$('seek').addEventListener('change',()=>syncMediaSession(true));
const oldUpdate=updateControls;updateControls=function(){oldUpdate();sync();};
const oldLoad=loadTrack;loadTrack=async function(i,options={}){if(i<0||i>=tracks.length)return;if(options.autoplay!==false)restoredPlayback=false;const loading=oldLoad(i,options);savePlayback(true);await loading;if(active()){const info=infoFor(active());$('name').textContent=info.title;$('count').textContent=info.artist+' · '+(index+1)+'/'+tracks.length;}render();sync();};
function playFrom(data,i){history=[];setTracks(data);return loadTrack(i);}
function advance(manual=false){if(mode!=='file'||!tracks.length)return;if(shuffle&&tracks.length>1){history.push(index);let n=Math.floor(Math.random()*(tracks.length-1));if(n>=index)n++;return loadTrack(n);}if(index+1<tracks.length){history.push(index);return loadTrack(index+1);}if(repeat)return loadTrack(0);if(!manual)updateControls();}
$('next').onclick=()=>advance(true);$('prev').onclick=()=>{if(mode!=='file')return;if(position()>3){pendingResume=null;audio.currentTime=0;updateControls();savePlayback(true);return;}if(history.length)return loadTrack(history.pop());if(index>0)return loadTrack(index-1);if(repeat)return loadTrack(tracks.length-1);};audio.onended=()=>{savePlayback(true);advance();};
$('shuffle').onclick=()=>{shuffle=!shuffle;history=[];savePlayback(true);savePreferences();sync();};$('repeat').onclick=()=>{repeat=!repeat;savePreferences();sync();};$('like').onclick=()=>like(active());$('all').onclick=()=>openCollection(false);$('favorites').onclick=()=>openCollection(true);$('folders').onclick=()=>openFolders(null);$('folderBack').onclick=()=>openFolders(null);
function setView(f,folders=false,folder=null){
  const changed=onlyFavorites!==f||folderView!==folders||selectedFolder!==folder;
  onlyFavorites=f;folderView=folders;selectedFolder=folder;
  if(changed)savePreferences();
  for(const [id,state] of [['all',!f&&!folders],['favorites',f],['folders',folders]]){
    $(id).classList.toggle('active',state);$(id).setAttribute('aria-pressed',String(state));
  }
  render();
}
function revealCollection(){
  document.querySelector('.collection').scrollIntoView({block:'start'});
  $('listTitle').focus({preventScroll:true});
}
function openCollection(f){
  if(folderView)$('search').value='';
  setView(f);revealCollection();
}
function openFolders(folder){
  $('search').value='';setView(false,true,folder);revealCollection();
}
$('search').oninput=()=>{render();document.querySelector('.collection').scrollIntoView({block:'start'});};$('library').onclick=()=>{if(canContinue())return toggle();if(folderOverview())return revealCollection();const data=collectionQueue();if(data.length)playFrom(data,0);else if(!folderView)$('files').click();};$('play').onclick=()=>mode?toggle():$('library').click();$('refresh').onclick=refresh;
function updateRangeFill(el){
  const fill=(Number(el.value)-Number(el.min||0))/(Number(el.max||100)-Number(el.min||0))*100;
  if(el.dataset.fill!==String(fill)){
    el.style.setProperty('--range-fill',fill+'%');el.dataset.fill=String(fill);
  }
}
const volume=$('volume'),mobileVolume=$('mobileVolume');
volume.value=String(numericPreference(preferences.volume,0,1,1));
mobileVolume.value=volume.value;
$('strength').value=String(numericPreference(preferences.strength,0,1.8,1));
$('quality').value=String([100000,250000,500000].includes(preferences.quality)?preferences.quality:500000);
for(const el of [volume,mobileVolume,$('seek'),$('strength')]){
  updateRangeFill(el);el.addEventListener('input',()=>updateRangeFill(el));
}
volume.addEventListener('input',()=>{mobileVolume.value=volume.value;updateRangeFill(mobileVolume);savePreferences();});
$('strength').addEventListener('input',savePreferences);
$('quality').addEventListener('change',savePreferences);
mobileVolume.addEventListener('input',()=>{
  volume.value=mobileVolume.value;
  volume.dispatchEvent(new Event('input'));
});
function immersive(){const state=document.body.classList.toggle('immersive');putIcon($('immersive'),state?'shrink':'expand');$('immersive').setAttribute('aria-label',state?'Sair do modo imersivo':'Modo imersivo');requestAnimationFrame(draw);}
$('immersive').onclick=immersive;window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!/^(INPUT|SELECT|BUTTON|SUMMARY)$/.test(e.target.tagName)){e.preventDefault();immersive();}if(e.key==='Escape'&&document.body.classList.contains('immersive'))immersive();});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(!isPlaying())draw();}).observe(canvas);
function connection(){const el=$('connection');el.classList.toggle('offline',!navigator.onLine);el.textContent=navigator.onLine?'Conectado':'Offline · faixas salvas';const dot=document.createElement('span');dot.className='dot';el.prepend(dot);render();}
window.addEventListener('online',()=>{connection();refresh();});window.addEventListener('offline',connection);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});$('install').onclick=async()=>{if(!installPrompt)return;await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('install').hidden=true;};window.addEventListener('appinstalled',()=>{$('install').hidden=true;});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>notify('Não foi possível preparar o aplicativo offline.'));
setView(onlyFavorites,folderView,selectedFolder);connection();refresh();updateControls();draw();




import {sha256} from './lib/guardian-progressive.js';
import {invitation} from './lib/guardian-remote.js';
import {guardianDirectory} from './lib/guardian-directory.js';
import {FluidVisual,PALETTES} from './lib/visual-engine.js';
import {WebAudioEngine,isIOSWebKitAudioDevice} from './lib/audio-engine.js';
import {parseLRC,lyricIndex} from './lib/lrc.js';
import {LyricTransportSync} from './lib/lyric-transport-sync.js';
import {searchCatalog,searchNativeBackend,resolveTrackMetadata} from './lib/catalog.js';
import {searchAudius,audiusPlaybackURL} from './lib/audius-catalog.js';
import {searchReadyAudio} from './lib/r2-ready-catalog.js';
import {readyQueueCandidates} from './lib/verified-playback.js';
import {rankRequestedSongFirst} from './lib/song-first.js';
import {curateOfficialSearch,unrequestedVersion} from './lib/official-search.js';
import {VerifiedSourceRouter} from './lib/verified-source-router.js';
import {applyMetadata,enrichSearchCredits,isGenericArtist,inferredCredit,displayArtist,reconcileCatalogCredits} from './lib/metadata-intelligence.js';
import {OmniboxSession,classifyIntent,rank,normalKey} from './lib/omnibox.js';
import {instantSearch,personalizedRank,searchTasteScore} from './lib/live-search.js';
import {discoveryQueries,mixDiscoveryFeed} from './lib/search-discovery.js';
import {MUSIC_PRESETS,musicalPreset,restoredPlaybackSpeed} from './lib/music-presets.js';
import {autoLyrics,cachedAutoLyrics,prefetchAutoLyrics,lyricsIdentity} from './lib/lyrics-auto.js';
import {LyricSyncWorkshop,serializeManualLRC} from './lib/lyric-sync-workshop.js';
import {cycleValue,bindQuickCreative} from './lib/quick-creative-controls.js';
import {trackAudioURL,isGnarlyPagesHost,youtubeID,NATIVE_BACKEND,selectMusicResults,playbackFailureMessage} from './lib/playback-source.js';
import {officialEmbedURL,officialWatchURL,canUseOfficial,shouldUseOfficialAfterNativeFailure} from './lib/official-playback.js';
import {AudioDeliveryRecovery,PlaybackCooldown,resolvePlaybackCooldown,playbackLimitMessage,publicAudioMessage} from './lib/audio-delivery.js';
import {PLAYBACK_RETRY_TEXT,renderPlaybackFeedback} from './lib/player-feedback.js';
import {waitForPCNodeReady,waitForPCNodeCache} from './lib/pc-node-recovery.js';
import {publicationCandidates,publicationQuery} from './lib/publication-candidates.js';
import {conserveBackgroundTraffic} from './lib/network-budget.js';
import {audioSourceCategory,recordStreamingMetric} from './lib/streaming-metrics.js';
import {TdrMonitor,tdrSourceForTrack} from './lib/tdr-metrics.js';
import {renderTdrPanel,formatTdrDuration} from './ui/tdr-panel.js';
import {createOfflineLibrary,fetchFullAudio,validAudioFile} from './lib/offline-library.js';
import {artworkForMode,offlineArtworkPrefetchURLs} from './lib/offline-artwork.js';
import {suggestedKnownQuery} from './lib/search-query-repair.js';
import {fetchMusicSuggestions,credibleCorrection,mergeSearchSuggestions,localMusicSuggestions} from './lib/music-autocomplete.js';
import {QueueAudioWarmup,canWarmNext,canWarmImmediately} from './lib/queue-audio-warmup.js';
import {quickPlaylistMarkup} from './ui/quick-playlist.js';
import {createMediaSessionController,configureBrowserAudioSession} from './lib/media-session-controller.js';
import {appendUnique,commitPlaying,moveTrack,removeTrack,shuffleUpcoming,radioQuery,chooseSmartTracks,effectiveMode,offlineNextCandidate,PlaylistLibrary,AudioConnectionWarmup} from './lib/smart-queue.js';
import {ListeningMemory,MEMORY_KEY,recommendTracks,retainManualQueue,markAutoTracks,sameRecording,discoverySuggestions,mixTasteArtists} from './lib/listening-intelligence.js';
import {renderSmartQueuePanel} from './ui/smart-queue-panel.js';
import {CLASSIC_THEMES,MATERIAL_THEMES,GNARLY_MODES,NATIVE_COLOR_THEMES,CREATIVE_COLOR_THEMES,EXPERIENCES,REACTIONS,ROLE_EXPLANATION,resolveVisual,restoredThemeAfterGnarly} from './lib/visual-selection.js';
import {StemMixer,STEM_KINDS,STEM_LABELS,STEM_PRESETS} from './lib/stem-mixer.js';
import {createStemPlayer,normalizeStemColor,stemThemeBody} from './ui/stem-player.js';
import {PerformancePads,PAD_KEYS} from './lib/performance-pads.js';
import {renderPerformancePanel} from './ui/performance-panel.js';
import {resolveLyricStyle,applyLyricStyle,allLyricStyles} from './lib/lyric-style.js';
import {loadLyricTypeface,findFont} from './lib/lyric-font-catalog.js';
import {renderLyricArtwork,findKaraokeDesign,designFont} from './lib/karaoke-art-direction.js';
import {fitCompactLyricContent} from './lib/compact-karaoke-layout.js';
import {LyricFontPreferences,artistKey} from './lib/lyric-font-preferences.js';
import {renderLyricStylePanel} from './ui/lyric-style-panel.js';
import {transcribeMidiFile,PITCH_FILE_LIMIT} from './lib/audio-midi-transcriber.js';
import {validateNotes,harmonySummary,notesToMidi} from './lib/music-note-intelligence.js';
import {renderAppInstallGuide,installModeFromBrowser,installPlatform} from './lib/app-install.js';
import {demucsStatus,prepareDemucsAudio,separateWithBestModel} from './lib/demucs-cloud.js';
import {stemSourceHash,readCloudStemCache,saveCloudStemCache} from './lib/cloud-stem-cache.js';
import {renderMusicPanel,mixerValue} from './ui/music-panel.js';
import {createDisplayStore,renderDisplayPanel} from './ui/display-panel.js';
import {deviceLayout,themeAccent,attachEyeGestures,OFFICIAL_SUPPORT_URL} from './lib/responsive-shell.js';
import {normalizePlayerSurfaceMode,renderPlayerSurfaceMenu,playerSurfaceShortLabel} from './ui/player-surface.js';
import {createIPodSkinStore,ipodSourceLabel} from './ui/ipod-mode.js';
import {artworkBudget,artworkCandidates,resolveArtworkAsset} from './lib/artwork-quality.js';
import {createAlbumWallpaperPainter,WALLPAPER_MODES} from './lib/album-wallpaper-renderer.js';
import {createNativeCoverWallpaper} from './lib/native-cover-wallpaper.js';
import {resolveHDAlbumBackground,preferHDArtwork,coverDisplayMode,effectiveArtworkDensity,storedHDArtwork,rememberHDArtwork,requestedWallpaperPixels,usableCoverForPortraitWallpaper} from './lib/hd-album-background.js';
import {requestVerifiedAlbumArtwork} from './lib/album-artwork-client.js';
import {createFullscreenController} from './lib/fullscreen-controller.js';
import {karaokeStageMarkup,KaraokeStage} from './ui/karaoke-stage.js';
import {createCoverCharge} from './lib/cover-charge.js';
import {PlaybackStallGuard} from './lib/playback-stall-guard.js';
import {midstreamStallConfirmed,midstreamResumeAt} from './lib/midstream-recovery.js';
import {PlaybackContinuityMonitor,playableBufferAhead} from './lib/playback-continuity.js';
import {mediaTimeline,shouldFinishGhostTail} from './lib/media-duration.js';
import {SilentTailMonitor} from './lib/silent-tail-monitor.js';
import {settleAudioStart} from './lib/audio-start-deadline.js';

const $=(selector)=>document.querySelector(selector);
const app=$('#app-shell'), background=$('#gnarly-background'), audio=$('#player-audio'), visual=new FluidVisual($('#fluid-canvas'),{deferInit:true});
const engine=new WebAudioEngine(audio);
// Explicit URL opt-in; no default engine switch or persistent setting.
const guardianGrant=invitation(location.hash);
const audioV2OptIn=new URLSearchParams(location.search).get('audio-v2')==='1'||Boolean(guardianGrant);
let guardianFolder=null,savedGuardian=null,guardianAttempt=-1;
if(guardianGrant)history.replaceState(history.state,'',location.pathname+location.search);
function queuedStemHint(signal){
 let previous=null,hint=null;
 return ()=>{
  const next=state.queue[0];
  const url=next && next.id!==state.current?.id && offlineAudio(next.id);
  if(!url || !url.startsWith('blob:') || !v2Snapshot()?.playing || v2Snapshot().buffering ||
     v2Snapshot().position<5 || document.hidden)return null;
  if(previous!==url){
   previous=url;hint=null;
   void fetch(url,{signal}).then(r=>r.blob()).then(async blob=>{
    if(blob.size>35*1024*1024 || !blob.size)return;
    const hash=await sha256(await blob.arrayBuffer());
    if(previous===url && !signal.aborted)hint={hash,bytes:blob.size};
   }).catch(()=>{});
  }
  return hint;
 };
}
async function pairGuardian(){
 if(!window.showDirectoryPicker)throw Error('Use o convite Guardian no celular.');

 let folder=savedGuardian;
 if(!folder||await folder.requestPermission({mode:'readwrite'})!=='granted')folder=await window.showDirectoryPicker({mode:'readwrite'});
 const beat=JSON.parse(await (await (await folder.getFileHandle('guardian.json')).getFile()).text());
 if(beat.protocol!==1||!Number.isFinite(beat.time)||Math.abs(Date.now()/1000-beat.time)>10)throw Error('Guardian offline ou pasta incorreta.');
 savedGuardian=guardianFolder=folder;await guardianDirectory(folder).catch(()=>{});
 return {dir:folder};
}
if(audioV2OptIn && window.showDirectoryPicker)void guardianDirectory().then(async folder=>{
 savedGuardian=folder;if(folder&&await folder.queryPermission({mode:'readwrite'})==='granted'){guardianFolder=folder;scheduleGuardianV2()}
}).catch(()=>{});
function scheduleGuardianV2(){
 if(!audioV2OptIn||(!guardianFolder&&!guardianGrant)||audioV2Lab||audioV2Opening||audio.paused||state.playerSurfaceMode!=='stem'||guardianAttempt===playbackSelection)return;
 guardianAttempt=playbackSelection;void openAudioV2Experiment(true);
}
let audioV2Lab=null,audioV2Opening=false;
const v2Snapshot=()=>audioV2Lab?.snapshot??null;
const displayPlaybackTime=()=>v2Snapshot()?.position??(Number(audio.currentTime)||0);
function refreshV2Display(snapshot){
 if(!snapshot)return;
 const button=$('#play-button'),kind=snapshot.playing?'pause':'play';
 if(button.dataset.v2Icon!==kind){button.dataset.v2Icon=kind;button.innerHTML=svg(kind);button.setAttribute('aria-label',snapshot.playing?'Pausar':'Reproduzir')}
 if(button.getAttribute('aria-busy')!==String(snapshot.buffering))button.setAttribute('aria-busy',String(snapshot.buffering));
 refreshStemSurface();updateProgress();syncLyrics({precise:true});
}
function closeAudioV2Lab(restore=false){audioV2Lab?.dispose({restore});audioV2Lab=null;delete $('#play-button').dataset.v2Icon;const slider=$('#seek-slider');if(slider)delete slider.dataset.v2Seeking}
async function openAudioV2Experiment(automatic=false){
 if(!audioV2OptIn||audioV2Opening)return;
 if(audioV2Lab){audioV2Lab.show();return}
 const track=state.current,selection=playbackSelection;
 const file=track?.source==='local'&&track.file instanceof Blob?track.file:null;
 const url=track?offlineAudio(track.id)||(track.source==='local'?track.url:null):null;
 if(!track||(!file&&!url?.startsWith('blob:'))||state.audioState==='official'||state.micRecorder?.state==='recording'||state.micStream||pads.recording){toast('Engine 2.0: escolha um arquivo local/offline e encerre a gravação.');return}
 audioV2Opening=true;const intent=playbackIntentEpoch;
 try{
  // Load the raw ESM path, preserving import.meta.url for the worklet module.
  const {openAudioV2Lab}=await import(new URL('./lib/audio-v2/player-lab.js',document.baseURI).href);
  if(state.current!==track||selection!==playbackSelection||intent!==playbackIntentEpoch)return;
  const position=audio.currentTime||0,duration=audio.duration;
  if(!automatic)pause();
  const isCurrent=()=>state.current===track&&selection===playbackSelection;
  audioV2Lab=openAudioV2Lab({file,url,position,duration,queuedStemHint,guardian:guardianGrant?{grant:guardianGrant}:guardianFolder?{dir:guardianFolder}:null,pairGuardian:window.showDirectoryPicker?pairGuardian:null,
   handoff:automatic?{position:()=>audio.currentTime,playing:()=>!audio.paused&&!audio.ended,pause:()=>{audio.pause();stems.pause();}}:null,settings:{speed:state.speed,pitch:state.pitch,bass:state.bass,reverb:state.reverb},isCurrent,
   onClose:({position,restore})=>{audioV2Lab=null;delete $('#play-button').dataset.v2Icon;if(restore&&audio.paused&&Number.isFinite(position)){try{audio.currentTime=position}catch{}updateProgress();syncLyrics();updatePlayer()}},
   onSnapshot:refreshV2Display,
   onResume:()=>{if(isCurrent())void play()}});
 }catch(error){toast('Engine 2.0 indisponível. Use o player clássico.');console.warn('GNARLY audio-v2 lab',error?.message)}
 finally{audioV2Opening=false}
}

const silentTailMonitor=new SilentTailMonitor();
// Purely visual loading cue, deferred so instant cache hits never flash.
const coverCharge=createCoverCharge({target:$('#player-section')});
const playbackStallGuard=new PlaybackStallGuard();
// Lightweight, local-only diagnosis; never publishes track IDs, URLs or tokens.
const playbackContinuity=new PlaybackContinuityMonitor({
 onInstability:(reason,detail)=>{
  visual.prioritizeAudio(reason);
  if(reason==='forward_jump')
   console.warn('GNARLY playback discontinuity (seconds; buffer ahead)',
    detail.seconds,detail.ahead);
 }
});
window.gnarlyAudioDiagnostics=()=>({
 ...playbackContinuity.snapshot(),
 // Only numerical values. No identifiers, searches, audio bytes or URLs.
 audioDuration:Number.isFinite(audio.duration)?audio.duration:null,
 catalogueDuration:Number(state.current?.duration)||null,
 displayDuration:activeTimeline().duration,
 suspectedDouble:activeTimeline().suspectedDouble,
 suspectedInflation:activeTimeline().inflated,
 provisionalDuration:activeTimeline().provisional,
 requestedRate:engine.speed,
 actualRate:Number.isFinite(audio.playbackRate)?audio.playbackRate:null,
 defaultRate:Number.isFinite(audio.defaultPlaybackRate)?audio.defaultPlaybackRate:null,
 extendedAudioConfirmed:silentTailMonitor.audibleExtended
});
// Local-only visual health snapshot. Never uploads device or playback details.
window.gnarlyVisualDiagnostics=()=>visual.diagnostics();
const stems=new StemMixer(engine,audio);
const pads=new PerformancePads(engine);
const midiAnalysis={busy:false,status:'MIDI estimado, sem alterar a reprodução.',notes:[],duration:0,harmony:null,abort:null,trackId:null,revision:0};
function midiView(){return {...pads.snapshot(),intelligence:{...midiAnalysis.harmony,notes:midiAnalysis.notes.length,ready:midiAnalysis.notes.length>0,busy:midiAnalysis.busy,status:midiAnalysis.status}}}
const audioDelivery=new AudioDeliveryRecovery();
// Independent audio sources are resolved IN PARALLEL with native <audio>.play().
// A provider becomes eligible only after exact metadata and real audio bytes pass verification.
const sourceRouter=new VerifiedSourceRouter();
const playbackCooldown=new PlaybackCooldown({storage:localStorage});
// Only speculative; this never changes the selected audio URL or blocks
// audio.play(). It uses the same R2-first /fast-prepare route and existing
// Windows job deduplication, never an alternative audio player.
const selectedAudioWarmup=new QueueAudioWarmup({
 timeout:6500,minIntervalMs:0,canPrepare:()=>true
});
let selectedWarmupProbe=null,selectedWarmupId='',selectedPreparedId='';
function cancelSelectedWarmup(){
 selectedWarmupProbe?.abort();selectedWarmupProbe=null;
 selectedAudioWarmup.cancel();
 selectedPreparedId='';
}
function primeSelectedRecording(track,selection){
 const id=youtubeID(track);
 if(!id||!isGnarlyPagesHost(location.hostname)||isOffline(track.id)||
    // R2-verified recordings already have the fast native edge route.
    // A parallel POST adds network contention without making audio ready sooner.
    track.playbackAvailability==='r2'||
    !navigator.onLine||navigator.connection?.saveData||
    selectedWarmupId===id)return;
 selectedWarmupId=id;
 // Fast first-tap preparation: the previous GET /pc-node/status added an
 // entire Render roundtrip (or a 2.8-second timeout) BEFORE queuing the
 // selected exact recording. The first-party /fast-prepare route already
 // checks R2 first and the backend deduplicates PC / Render work. Send ONE
 // non-blocking prepare after the initial native media gesture.
 // Never change the media source, identity or current playback promise.
 if(state.current!==track||playbackSelection!==selection||state.userPaused)return;
 tdr.mark(selection,'prewarm_requested');
 // "requested" is not evidence that /fast-prepare accepted a job.
 // Mark only the successful response, without delaying first native playback
 // or creating any additional status/network request.
 void selectedAudioWarmup.start(track).then(accepted=>{
  if(accepted&&state.current===track&&playbackSelection===selection&&
     !state.userPaused)tdr.mark(selection,'prewarm_accepted');
 }).catch(()=>{});
}
const queueAudioWarmup=new QueueAudioWarmup({
 // Optional prewarm should never create a burst when listeners skip quickly.
 minIntervalMs:20000,
 canPrepare:()=>!playbackCooldown.active(),
 onRateLimit:seconds=>{
  playbackCooldown.remember({code:'upstream_rate_limited',retryAfter:seconds});
 }
});
/** Avoid competing with the active song's first buffer. Once at least eight
 * seconds are available, prepare precisely ONE next song in the background.
 * The backend keeps accepted work alive even if the browser changes tracks.
 */
function bufferedAudioAhead(element){
 const time=Number(element.currentTime)||0;
 try{for(let i=0;i<element.buffered.length;i++)
  if(element.buffered.start(i)<=time+.15&&element.buffered.end(i)>=time)
   return Math.max(0,element.buffered.end(i)-time);
 }catch{}
 return 0;
}
// Mirror the NightcoreLab disk/memory cache behavior for the next TWO songs.
// Only warm known public image URLs after native audio has ample buffered
// seconds. Never use Guardian audio endpoints or block the current track.
let artworkWarmKey='',artworkWarmAt=0;
function lowBandwidthActive(){return conserveBackgroundTraffic(navigator.connection,getSetting('lowBandwidth','no')==='yes')}
function warmUpcomingAlbumArtwork(){
 if(lowBandwidthActive())return;
 if(state.backgroundMode!=='cover'||!state.current||audio.paused||state.userPaused||
  !navigator.onLine||navigator.connection?.saveData||bufferedAudioAhead(audio)<16)return;
 const controller=navigator.serviceWorker?.controller;
 if(!controller)return;
 const urls=[];
 for(const track of (state.queue||[]).slice(0,2)){
  const saved=storedHDArtwork(track,localStorage)?.url;
  for(const url of [saved,track?.backgroundArtwork,track?.artwork]){
   if(typeof url==='string'&&url.startsWith('https://')&&!urls.includes(url))
    urls.push(url);
  }
 }
 const chosen=urls.slice(0,4),key=chosen.join('|'),now=Date.now();
 if(!key||key===artworkWarmKey&&now-artworkWarmAt<90000)return;
 artworkWarmKey=key;artworkWarmAt=now;
 controller.postMessage({type:'GNARLY_WARM_ALBUM_COVERS',urls:chosen});
}
function prepareUpcomingAudio(){
 if(lowBandwidthActive())return;
 warmUpcomingAlbumArtwork();
 const next=state.queue[0];
 if(!next||next.source!=='youtube'||isOffline(next.id)||audio.paused||
    state.userPaused||playbackCooldown.active()||!navigator.onLine)return;
 const ahead=bufferedAudioAhead(audio);
 // POST /fast-prepare starts the exact next job without waiting for a new
 // selection. Only after safe native buffering do we transfer any bytes.
 if(ahead>=8&&canWarmImmediately({current:state.current,next,online:navigator.onLine,
  saveData:navigator.connection?.saveData,effectiveType:navigator.connection?.effectiveType
 }))void queueAudioWarmup.start(next);
 if(ahead>=25&&audio.currentTime>=8)void cacheNextReadyOffline(next);
}

const offlineLibrary=createOfflineLibrary();
const ipodSkinStore=createIPodSkinStore();
let ipodSkinURL=null,ipodHardwarePromise=null;
const offlineURLs=new Map(); // Persistent track IDs mapped to live blob URLs.
const offlinePending=new Set();
const offlinePrefetchAttempted=new Set();
let offlinePrefetchOperation=null;
const OFFLINE_PREFETCH_SESSION_LIMIT=2;
let offlineLoaded=false,offlineStatus='Preparando biblioteca offline…';
const isOffline=id=>offlineURLs.has(id);
const offlineAudio=id=>offlineURLs.get(id)||null;
let recoveryOperation=null,independentRecoveryController=null;
let midstreamRescueSelection=-1,midstreamRescuePending=null,rebufferWatch=null;
/** Bounded device pre-cache. At most two unique ready recordings per
 * session, never a speculative cold download or an unverified audio source.
 * Prioritize current playback, meter limits, storage and cancellation.
 */
async function cacheNextReadyOffline(track){
 if(lowBandwidthActive())return;
 if(!track||!offlineLoaded||!navigator.onLine||document.hidden||
    state.userPaused||audio.paused||state.audioState!=='playing'||
    track.source!=='youtube'||track.playbackAvailability!=='r2'||
    isOffline(track.id)||offlinePending.has(track.id)||offlinePrefetchOperation||
    offlinePrefetchAttempted.has(track.id)||
    offlinePrefetchAttempted.size>=OFFLINE_PREFETCH_SESSION_LIMIT||
    playbackCooldown.active()||navigator.connection?.saveData||
    /^(slow-2g|2g|3g)$/i.test(navigator.connection?.effectiveType||'')||
    (!navigator.connection?.type&&window.matchMedia?.('(pointer: coarse)')?.matches))
   return;
 const quota=await navigator.storage?.estimate?.().catch(()=>null);
 if(quota&&quota.quota-quota.usage<32*1024*1024)return;
 if(lowBandwidthActive()||audio.paused||state.userPaused||!navigator.onLine||
    bufferedAudioAhead(audio)<20||state.queue[0]?.id!==track.id||
    offlinePrefetchOperation||offlinePrefetchAttempted.has(track.id))return;
 const controller=new AbortController(),selection=playbackSelection;
 const operation={controller,id:track.id};
 offlinePrefetchOperation=operation;offlinePrefetchAttempted.add(track.id);
 offlinePending.add(track.id);
 try{
  const blob=await fetchFullAudio(track,{signal:controller.signal,maxBytes:24*1024*1024});
  if(controller.signal.aborted||state.queue[0]?.id!==track.id||
     !navigator.onLine||selection!==playbackSelection)return;
  await offlineLibrary.save(track,blob);
  registerOfflineURL(track,blob);
  cacheSavedArtwork(track);
  offlineStatus=offlineStatusText();
  if(state.sheet==='queue'||state.sheet==='library')renderSheet();
 }catch(error){
  // Partial audio/HTTP 429/insufficient storage must not poison offline
  // state or interfere with the song that is already playing.
  console.debug('GNARLY next-song cache skipped:',error?.name||'unavailable');
 }finally{
  offlinePending.delete(track.id);
  if(offlinePrefetchOperation===operation)offlinePrefetchOperation=null;
 }
}
function cancelNextOfflinePrefetch(){
 offlinePrefetchOperation?.controller.abort();
 offlinePrefetchOperation=null;
}
// The first requested Play owns the source until audio starts or the attempt ends.
// Subsequent clicks while loading join it rather than creating competing play().
let playStartOperation=null,playbackIntentEpoch=0;
const icon='/assets/gnarly-icon.png';
const displayedArtwork=(track,background=false)=>artworkForMode(track,{online:navigator.onLine,background,icon});
const artEnvironment=()=>({
 viewportWidth:window.innerWidth,viewportHeight:window.innerHeight,
 dpr:window.devicePixelRatio||1,
 saveData:!!navigator.connection?.saveData,
 deviceMemory:Number(navigator.deviceMemory)||8
});
const artPixels=role=>artworkBudget({role,...artEnvironment()});
function artworkViewport(role){
 const env=artEnvironment(),viewport=document.getElementById(role==='background'?'gnarly-background':role==='surface'?'player-surface':role==='stage'?'karaoke-stage':'cover-image');
 const rect=viewport?.getBoundingClientRect();
 return {pixels:artPixels(role),displayWidth:Math.round(rect?.width||env.viewportWidth),
  displayHeight:Math.round(rect?.height||env.viewportHeight),dpr:env.dpr};
}
function applyArtworkQuality(element,asset,role){
 const density=Math.min(3,Math.max(1,window.devicePixelRatio||1));
 const safeWidth=Math.max(160,Math.floor(Math.min(asset.width||360,asset.height||360)/density));
 element.dataset.artQuality=asset.quality||'unknown';
 element.style.setProperty('--gnarly-art-safe-width',safeWidth+'px');
 element.dataset.artPixels=asset.width&&asset.height?asset.width+'×'+asset.height:'';
 if(role==='background')background.dataset.coverQuality=asset.quality||'unknown';
}
let coverArtVersion=0,lastCoverArt='',surfaceArtVersion=0,lastSurfaceArt='',backgroundArtVersion=0,lastBackgroundArt='';
let backgroundDisplayedTrack=null,backgroundDisplayedAsset=null,backgroundArtAccept=null;
const wallpaperPainter=createAlbumWallpaperPainter($('#album-wallpaper-canvas'));
const nativeCoverWallpaper=createNativeCoverWallpaper($('#photo-background'));
// The native album image scales with CSS; resize never resamples to canvas.
let wallpaperTiming={startedAt:0,firstVerifiedAt:0,lastUpgradeAt:0,upgrades:0};
/** Read-only local diagnosis, no track IDs or external image URLs are exposed.
 * Pixel density below 1 means there is no authentic source resolution
 * sufficient for this device's physical full-bleed crop. */
window.gnarlyArtworkDiagnostics=()=>{
 const photo=document.querySelector('#photo-background');
 const viewport=artworkViewport('background');
 const asset=state.backgroundMode==='cover'?backgroundDisplayedAsset:null;
 const density=asset?effectiveArtworkDensity(asset,viewport):0;
 return {
  mode:state.backgroundMode,provider:photo?.dataset.artProvider||'unverified',
  pixels:asset?asset.width+'x'+asset.height:photo?.dataset.artPixels||'unknown',
  quality:photo?.dataset.artQuality||'unknown',
  displayWidth:viewport.displayWidth,displayHeight:viewport.displayHeight,
  dpr:viewport.dpr,requestedLongEdge:requestedWallpaperPixels({
   viewport,saveData:!!navigator.connection?.saveData,
   deviceMemory:Number(navigator.deviceMemory)||8
  }),
  nativePixelCoverage:Number(density.toFixed(2)),
  physicalUpscale:density>0?Number(Math.max(1,1/density).toFixed(2)):null,
  firstVerifiedMs:wallpaperTiming.firstVerifiedAt?
   Math.round(wallpaperTiming.firstVerifiedAt-wallpaperTiming.startedAt):null,
  upgrades:wallpaperTiming.upgrades,
  limited:density>0?density<.95:null,
  ...wallpaperPainter.diagnostics(),...nativeCoverWallpaper.diagnostics()
 };
};
// The visible player cover has ALREADY been downloaded. If it's a verified
// square image, share those decoded source pixels with the full-screen
// background immediately instead of waiting for a separate 3K CDN probe
// or another MusicBrainz lookup. Landscape video stills are not promoted.
function offerLoadedPlayerCoverToWallpaper(track,image){
 const accept=backgroundArtAccept;
 if(!track||!accept||accept.track!==track||
  state.current!==track||state.backgroundMode!=='cover')return;
 const url=image.currentSrc||image.src;
 const asset={url,width:image.naturalWidth,height:image.naturalHeight};
 if(asset.width<320||asset.height<300)return;
 const remembered=storedHDArtwork(track,localStorage);
 const provider=remembered?.url===url?remembered.provider:track.artworkProvider||'';
 // Even a low-resolution still may seed a better full-screen composition.
 // It is never promoted to the persistent HD cache without real pixels.
 if(!usableCoverForPortraitWallpaper(asset)){
  void accept.offer({...asset,provider,alreadyLoaded:true,image,provisional:true});
  return;
 }
 void accept.offer({...asset,provider,alreadyLoaded:true,image});
}
/** Keep visual CDN upgrades off the critical path to native first playback.
 * Minimal current artwork is shown synchronously; additional image probes are
 * coalesced until native playing or a bounded 6.5-second fallback.
 */
let pendingArtworkTasks=[],pendingArtworkTimer=null;
function flushPendingArtwork(){
 if(pendingArtworkTimer!==null)clearTimeout(pendingArtworkTimer);
 pendingArtworkTimer=null;
 const tasks=pendingArtworkTasks;pendingArtworkTasks=[];
 for(const task of tasks){
  if(task.selection!==playbackSelection||state.current!==task.track)continue;
  try{task.run()}catch{/* optional visual lookup */}
 }
}
function discardPendingArtwork(){
 if(pendingArtworkTimer!==null)clearTimeout(pendingArtworkTimer);
 pendingArtworkTimer=null;pendingArtworkTasks=[];
}
function scheduleVisualArtwork(track,run){
 if(!track||typeof run!=='function'||state.current!==track)return;
 if(state.playing||state.userPaused||!['loading','recovering'].includes(state.audioState)){
  run();return;
 }
 pendingArtworkTasks.push({track,selection:playbackSelection,run});
 if(pendingArtworkTimer===null)pendingArtworkTimer=setTimeout(flushPendingArtwork,6500);
}

const fullscreen=createFullscreenController(document,{
 onChange:active=>{
  for(const button of ['fullscreen-button','karaoke-stage-fullscreen']){
   const b=document.getElementById(button);if(!b)continue;
   b.setAttribute('aria-pressed',String(active));
   b.setAttribute('aria-label',active?'Sair da tela cheia':'Ativar tela cheia');
   b.title=active?'Sair da tela cheia':'Tela cheia';
   const glyph=b.querySelector('[data-fullscreen-glyph]');if(glyph)glyph.textContent=active?'⊟':'⛶';
  }
 },
 onFallback:()=>toast('Modo tela cheia visual ativado. No Safari do iPhone, adicione o GNARLY à Tela de Início para ocultar a barra do navegador.')
});
let omniboxStorage=null;try{omniboxStorage=window.localStorage}catch{}
const omnibox=new OmniboxSession(omniboxStorage);
const listeningMemory=new ListeningMemory(omniboxStorage);
const displayStore=createDisplayStore(omniboxStorage);
const lyricFonts=new LyricFontPreferences(omniboxStorage);
let lyricScope='song',lyricGroup='art',fontPreviewObserver=null;
const safe=(v)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const svg=(name)=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}" /></svg>`;
const getSetting=(name,fallback)=>{try{return localStorage.getItem('gnarly.web.'+name)||fallback}catch{return fallback}};
const setSetting=(name,value)=>{try{localStorage.setItem('gnarly.web.'+name,String(value))}catch{/* private mode */}};
const parseJSON=(s,fallback)=>{try{return JSON.parse(s)}catch{return fallback}};
// Set iOS output route before the first user-initiated audio playback.
engine.setBackgroundPriority(true); // Automatic native iOS playback; no user-facing switch.
const playlistStore=new PlaylistLibrary(omniboxStorage);
let selectedPlaylist=getSetting('smartPlaylist','Meu Mix');
if(!playlistStore.names().includes(selectedPlaylist))selectedPlaylist='Meu Mix';
// GNARLY native parity: smart recommendations run automatically; previously
// saved manual mode no longer disables them on the simplified queue surface.
let smartMode='mix';
let smartStatus='';
let smartFillEpoch=0,smartFillPending=false,lastSmartSeed='',smartRevision=0;
let smartFillOperation=null,smartRetryTimer=null,smartRetryAt=0,smartRetryCount=0;
let playbackSelection=0,lastRecordedSelection=-1,navigationRevision=0;
const playbackBackstack=[]; // Session-only previous track, like iOS queue navigation.
const recommendationsByMode=new Map();
const audioWarmup=new AudioConnectionWarmup((url,options)=>fetch(url,options));
let playbackStartedAt=0;
const tdr=new TdrMonitor();
// TDR is session-local and read-only. Legacy /v1/playback-metric remains
// unchanged; the public player never displays internal startup diagnostics.
window.gnarlyTDRDiagnostics=()=>tdr.snapshot();
// The optional TDR sheet updates a single elapsed-time text node every
// second; closing it cancels the timer. Playback never depends on this UI.
let tdrPanelTimer=null;
function stopTdrPanelTimer(){
 if(tdrPanelTimer!==null){clearInterval(tdrPanelTimer);tdrPanelTimer=null}
}
function startTdrPanelTimer(){
 stopTdrPanelTimer();
 if(state.sheet!=='tdr')return;
 tdrPanelTimer=setInterval(()=>{
  if(state.sheet!=='tdr'||document.hidden)return;
  const elapsed=$('#tdr-live-elapsed'),current=tdr.snapshot().inProgress;
  if(elapsed&&current)elapsed.textContent=formatTdrDuration(current.elapsedMs);
 },1000);
}
function refreshTdrPanel(){
 if(state.sheet==='tdr')renderSheet();
}
let playbackMetricErrorSelection=-1,playbackMetricFinalSelection=-1;
function signalPlaybackMetric(event,code=0){
 if(!state.current||!playbackStartedAt||state.userPaused)return;
 const ms=Math.max(0,Math.min(240000,performance.now()-playbackStartedAt));
 recordStreamingMetric({
  event,source:audioSourceCategory(audio.currentSrc||audio.src),ms,
  code:[0,2,3,4].includes(code)?code:0
 });
}
const state={
  tracks:[],queue:[],current:null,playing:false,searchResults:[],searchTerm:'',
  playerSurfaceMode:normalizePlayerSurfaceMode(guardianGrant?'stem':getSetting('playerSurfaceMode','turbulent')),
  theme:getSetting('theme','ACID'),reaction:getSetting('reaction','FLUIDO'),experience:getSetting('experience','original'),previousTheme:getSetting('previousTheme','ACID'),visualTab:'theme',
  gnarly2LockColors:getSetting('gnarly2LockColors','no')==='yes',
  gnarly2LockExperience:getSetting('gnarly2LockExperience','no')==='yes',
  gnarly2LockMaterial:getSetting('gnarly2LockMaterial','no')==='yes',
  gnarly2Material:getSetting('gnarly2Material','PRISM CARMINE'),
  gnarlyAccentEnabled:getSetting('gnarlyAccentEnabled','no')==='yes',
  materialLayer:getSetting('materialLayer','none'),lyricStyle:lyricFonts.global,
  stemStatus:'Separação neural de quatro fontes por GPU gratuita quando disponível. Você também pode carregar quatro Stems.',
  demucsBusy:false,demucsAbort:null,demucsAvailable:false,demucsChecked:false,stemModel:'',
  speed:restoredPlaybackSpeed(getSetting('speed','1'),getSetting('preset','ORIGINAL')),reverb:Number(getSetting('reverb','0')),bass:Number(getSetting('bass','0')),
  pitch:getSetting('pitch','yes')!=='no',musicTab:'speedPitch',omniboxTab:getSetting('omniboxTab','search'),micRecorder:null,micStream:null,micChunks:[],exportStyle:'Clássica',
  favorites:parseJSON(getSetting('favorites','[]'),[]),preset:getSetting('preset','ORIGINAL'),
  audioState:'idle', playbackError:'',userPaused:false,
  lyrics:[],plainLyrics:[],lyricsSource:null,lyricsSynced:false,lyricsInstrumental:false,lyricsLoading:false,lyricsAIWorking:false,lyricsStatus:'As letras aparecem automaticamente quando disponíveis.',lyricsAbort:null,sheet:null,backgroundURL:null,backgroundMode:getSetting('backgroundMode','visual'),coverPresentation:'fill',photoZoom:Number(getSetting('photoZoom','1')),photoX:Number(getSetting('photoX','0')),photoY:Number(getSetting('photoY','0')),photoAdjust:false,artworkHue:.58,searchTimer:null,lastLyric:-2,searchLoading:false,searchError:'',searchTerm:omnibox.query,history:omnibox.history,searchGeneration:0
};
// The browser equivalent of MPRemoteCommandCenter: hardware/lock-screen
// events re-enter the SAME playback, queue and seek functions as onscreen UI.
function activeTimeline(){
 const v=v2Snapshot();if(v)return {duration:v.duration,inflated:false,suspectedDouble:false,provisional:false};
 return mediaTimeline({mediaDuration:audio.duration,catalogDuration:state.current?.duration,
  source:state.current?.source,offline:!!offlineAudio(state.current?.id),
  audibleExtended:silentTailMonitor.audibleExtended});
}
function externalSeek(seconds,{fastSeek=false}={}){
 if(v2Snapshot()){audioV2Lab.seek(seconds);return}
 if(!state.current||!Number.isFinite(Number(seconds)))return;
 const duration=activeTimeline().duration;
 if(!(duration>0))return;
 const position=Math.max(0,Math.min(duration,Number(seconds)));
 try{if(fastSeek&&typeof audio.fastSeek==='function')audio.fastSeek(position);else audio.currentTime=position}catch{return}
 externalMedia.position({track:state.current,force:true,durationOverride:activeTimeline().duration});
}
const externalMedia=createMediaSessionController({
 audio,session:navigator.mediaSession||null,
 MediaMetadataCtor:typeof MediaMetadata==='function'?MediaMetadata:null,
 baseUrl:location.href,
 actions:{
  play:()=>{if(state.current&&(audio.paused||audio.ended))void play()},
  pause:()=>{if(state.current&&!audio.paused)pause()},
  previoustrack:()=>{if(state.current)previous()},
  nexttrack:()=>{void next()},
  seekto:detail=>externalSeek(detail.seekTime,{fastSeek:detail.fastSeek===true}),
  seekforward:detail=>externalSeek((audio.currentTime||0)+(Number(detail.seekOffset)||10)),
  seekbackward:detail=>externalSeek((audio.currentTime||0)-(Number(detail.seekOffset)||10)),
  stop:()=>{if(state.current){pause();externalSeek(0)}}
 }
});
function canAdvancePlayback(){return state.queue.length>0||!!(state.current&&smartMode!=='off')}
function syncSystemPlayback(forcePosition=false){
 const track=state.current;
 externalMedia.sync({track,artist:track?displayArtist(track):'',canNext:canAdvancePlayback(),
  playing:!!track&&!audio.paused&&!audio.ended,
  forcePosition,durationOverride:activeTimeline().duration});
}
// Expanded karaoke shares this audio element, existing LRCLIB/LRC and typography state.
document.body.insertAdjacentHTML('beforeend',karaokeStageMarkup());
const karaokeStage=new KaraokeStage({
 root:$('#karaoke-stage'),audio,
 getState:()=>({track:state.current,lines:state.lyrics,plain:state.plainLyrics,
  synced:state.lyricsSynced,status:state.lyricsStatus,style:state.lyricStyle}),
 onNotify:message=>{const info=$('[data-karaoke-feedback]');if(info)info.textContent=message;else toast(message)},
 onScore:syncKaraokeControls,
 isCaptureVisible:()=>state.sheet==='karaoke'||karaokeStage.opened,
 onShareScore:shareKaraokeScore,
 onMicConflict:()=>state.micRecorder?.state==='recording',
 onPlayPause:()=>{if(!audio.paused&&!audio.ended)pause();else void play()},
 onFullscreen:()=>{void fullscreen.toggle()},
 onStyle:id=>{
  if(!id){karaokeStage.close();openSheet('lyric-style');return}
  const style=resolveLyricStyle(id);
  lyricFonts.set(style.id,'song',state.current);
  state.lyricStyle=style.id;applyLyricStyle(app,style.id);
  void loadLyricTypeface(designFont(style.id));
  refreshLyricArtwork();
  karaokeStage.refresh(true);
 }
});
function karaokeInputMarkup(extraTools=''){return `<section class="karaoke-input-panel" aria-label="Microfone e pontuação">
 <div class="karaoke-sheet-quickbar">
  <button type="button" class="action-button karaoke-sheet-expand" data-command="karaoke-expand">Abrir palco</button>
  <details class="karaoke-sheet-settings">
   <summary aria-label="Ajustes do karaokê"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M10 2h4l.6 2.1 1.5.6 2-.8 2.8 2.8-.8 2 .6 1.5L22 10v4l-2.1.6-.6 1.5.8 2-2.8 2.8-2-.8-1.5.6L14 22h-4l-.6-2.1-1.5-.6-2 .8-2.8-2.8.8-2-.6-1.5L2 14v-4l2.1-.6.6-1.5-.8-2 2.8-2.8 2 .8 1.5-.6Z"/></svg> Ajustes</summary>
   <div class="karaoke-sheet-settings-body">
    <button class="action-button" data-command="karaoke-mic" aria-pressed="${karaokeStage.mic.active}"><span data-karaoke-mic-label>Ativar microfone</span></button>
    <button class="action-button alt" data-command="karaoke-record">Gravar voz</button>
    <button class="action-button alt" data-command="karaoke-share-score">Compartilhar resultado</button>
   </div>
   ${extraTools}
  </details>
 </div>
 <p class="section-note">A pontuação analisa sua voz localmente. Fones Bluetooth podem usar o perfil de chamada quando o próprio microfone deles é ativado; para preservar o som estéreo, use o celular como microfone no palco.</p>
 <p role="status" data-karaoke-input-state></p>
 <div class="karaoke-score-meter" aria-label="Nível da voz"><span data-karaoke-meter></span></div>
 <p><strong data-karaoke-score>0</strong> pontos · <span data-karaoke-result>Ritmo e presença</span></p>
 <p role="status" data-karaoke-feedback></p>
 </section>`}
function syncKaraokeControls(snapshot){
 if(!snapshot)return;const {score,voice,active,pending,error,recording}=snapshot;
 for(const root of document.querySelectorAll('.karaoke-input-panel')){
  const mic=root.querySelector('[data-command="karaoke-mic"]');mic.disabled=pending;mic.setAttribute('aria-pressed',String(active));
  root.querySelector('[data-karaoke-mic-label]').textContent=active?'Desligar microfone':pending?'Aguardando permissão…':'Ativar microfone';
  root.querySelector('[data-karaoke-input-state]').textContent=error||(active?'Microfone ativo · '+(voice.voiced?'voz detectada':'cante para pontuar'):'Microfone desligado');
  root.querySelector('[data-karaoke-meter]').style.width=active?Math.min(100,voice.rms*850)+'%':'0%';
  root.querySelector('[data-karaoke-score]').textContent=score.score;
  root.querySelector('[data-karaoke-result]').textContent=score.mode==='presence'?`${score.multiplier}× · combo ${score.combo} · Presença vocal; ritmo e afinação não avaliados`:`${score.multiplier}× · combo ${score.combo} · ${score.accuracy}% · nota ${score.rank} · sem referência tonal`;
  root.querySelector('[data-command="karaoke-record"]').textContent=recording?'Parar gravação':'Gravar voz';
 }
 $('#record-button').classList.toggle('recording',recording);$('#record-button').setAttribute('aria-pressed',String(recording));
}
async function shareKaraokeScore(score=karaokeStage.scorer.snapshot()){
 const text=score.mode==='presence'?`GNARLY · Karaokê\n${score.score} pontos por presença vocal\nMaior combo: ${score.bestCombo}\nSem letra sincronizada; ritmo e afinação não avaliados`:`GNARLY · Karaokê\nNota ${score.rank} · ${score.score} pontos\nMaior combo: ${score.bestCombo} · Precisão: ${score.accuracy}%\nRitmo e presença (sem referência tonal)`;
 try{if(navigator.share)await navigator.share({title:'Meu karaokê GNARLY',text});else if(navigator.clipboard){await navigator.clipboard.writeText(text);karaokeStage.onNotify('Resultado copiado.')}else{const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='gnarly-karaoke.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}}catch(e){if(e.name!=='AbortError')karaokeStage.onNotify('Não foi possível compartilhar o resultado.')}
}
let shareStudioPromise=null;
async function openShareStudio(format,trigger){
 try{
  if(!shareStudioPromise)shareStudioPromise=import('./ui/share-studio.js').then(({ShareStudio})=>new ShareStudio({
   snapshot:()=>({track:state.current,lines:state.lyrics,synced:state.lyricsSynced,
    duration:activeTimeline().duration,position:audio.currentTime,
    speed:state.speed,pitch:state.pitch,bass:state.bass,reverb:state.reverb,lyricStyle:state.lyricStyle,style:state.exportStyle,
    background:state.backgroundMode==='custom'?state.backgroundURL:state.current?.backgroundArtwork||state.current?.artwork,
    backgroundMode:state.backgroundMode,audioSource:state.current?.file||offlineAudio(state.current?.id)||audio.currentSrc||audio.src,
    impulse:engine.convolver?.buffer||null,
    visual:Object.fromEntries(['theme','experience','mode','accentTheme','gnarlyAccentEnabled','gnarly2ColorLock','gnarly2ExperienceLock','gnarly2MaterialLock','gnarly2Material','materialLayer','artworkHue'].map(key=>[key,visual[key]]).concat([['phase',(performance.now()-visual.start)/1000]]))}),
   onOpen:()=>visual.stopLoop(),onClose:()=>visual.startLoop()
  })).catch(e=>{shareStudioPromise=null;throw e});
  await (await shareStudioPromise).open(format,trigger);
 }catch(e){const feedback=$('[data-export-feedback]');if(feedback)feedback.textContent=e.message||'Não foi possível abrir a exportação.';else toast(e.message||'Não foi possível abrir a exportação.')}
}
const MODULE_NAMES=['controls','export','performance'];
const expandedModules=Object.fromEntries(MODULE_NAMES.map(name=>[name,getSetting('module.'+name,'closed')==='open']));
function isModuleVisible(name){
 if(name==='controls')return !displayStore.zen&&(displayStore.isVisible('presets')||displayStore.isVisible('controls'));
 return displayStore.isVisible(name);
}
function isModuleOpen(name){return !!expandedModules[name]&&isModuleVisible(name)}
function renderMusicModule(){return renderMusicPanel({
 tab:state.musicTab,preset:v2Snapshot()?'CUSTOM':state.preset,speed:v2Snapshot()?.targetRate??state.speed,reverb:v2Snapshot()?v2Snapshot().reverb*1.4:state.reverb,bass:v2Snapshot()?.bassDB??state.bass,pitch:v2Snapshot()?v2Snapshot().mode==='stretch':state.pitch,reaction:state.reaction,
 showPresets:displayStore.isVisible('presets'),showControls:displayStore.isVisible('controls'),officialPlayback:state.audioState==='official',stemsReady:stems.ready,
 stemLevels:stems.levels,stemStatus:state.stemStatus,stemModel:state.stemModel,
 demucsBusy:state.demucsBusy,demucsAvailable:state.demucsAvailable,stemLabels:STEM_LABELS,
  backgroundAudioSupported:isIOSWebKitAudioDevice(navigator),backgroundAudioEnabled:engine.nativeTransport
})+(audioV2OptIn?'<div class="section-note"><button type="button" class="chip" data-guardian-v2-pair>Conectar Guardian local</button><button type="button" class="chip" data-audio-v2-open>Audio Engine 2.0 · laboratório</button><small> Áudio local/offline · experimental</small></div>':'')}
function renderExportModule(){return `<p class="section-note">Crie uma imagem ou um Story de até 15 segundos com prévia, qualidade e proporção selecionáveis.</p><p role="status" data-export-feedback></p><div class="export-formats">${[['image','Imagem estática'],['video','Vídeo · Story de até 15 s'],['player-audio','Player com áudio'],['lyrics-audio','Letras com áudio'],['player-noaudio','Player sem áudio'],['lyrics-noaudio','Letras sem áudio']].map(([id,name])=>`<button data-export-format="${id}" class="export-option">${name}<small>${id==='image'?'PNG · visual atual':'Story · até 15 s'}</small></button>`).join('')}</div><div class="section-head">ESTILO</div><div class="chip-row">${['Clássica','Neon','Mono','Cinema','Máquina'].map(x=>`<button class="chip ${state.exportStyle===x?'selected':''}" data-export-style="${x}">${x}</button>`).join('')}</div>`}
function renderModule(name){
 refreshStemSurface();
 if(!isModuleOpen(name))return;
 const body=$('#module-'+name+'-body');if(!body)return;
 body.hidden=false;body.innerHTML=name==='controls'?renderMusicModule():name==='export'?renderExportModule():renderPerformancePanel(midiView());
 refreshMixerRails();
}
function syncModuleState(){
 let any=false;
 for(const name of MODULE_NAMES){
  const root=$('#module-'+name),body=$('#module-'+name+'-body'),visible=isModuleVisible(name);
  if(!root||!body)continue;
  root.hidden=!visible;if(visible)any=true;
  const open=visible&&expandedModules[name];root.classList.toggle('is-open',open);body.hidden=!open;
  const shortcut=name==='controls'?'#music-toggle-button':name==='export'?'#share-button':'#performance-button';
  for(const button of document.querySelectorAll('[data-module-toggle="'+name+'"],'+shortcut))button.setAttribute('aria-expanded',String(open));
  if(name==='controls'){
   const shortcutButton=$('#music-toggle-button');
   shortcutButton?.setAttribute('aria-pressed',String(open));
   shortcutButton?.setAttribute('aria-label',open?'Ocultar Música, presets e controles':'Mostrar Música, presets e controles');
  }
  if(open&&!body.hasChildNodes())renderModule(name);
  if(!open&&body.hasChildNodes())body.replaceChildren();
 }
 $('#module-dock').hidden=!any;
}
function toggleModule(name,force){
 if(!MODULE_NAMES.includes(name))return;
 visual.prioritizeInteraction();
 if(!isModuleVisible(name)){if(name==='controls')displayStore.set('controls',true);else displayStore.set(name,true);applyPanelVisibility()}
 expandedModules[name]=typeof force==='boolean'?force:!expandedModules[name];
 setSetting('module.'+name,expandedModules[name]?'open':'closed');
 syncModuleState();
 if(isModuleOpen(name)){
  renderModule(name);
  if(name==='performance')void pads.prepareSong(state.current);
  if(name==='controls'&&state.musicTab==='stems')void refreshCloudStemAvailability();
 }
}
// Unlike a module-handle click (which only folds the body), the header
// shortcut is a true show/hide control for the entire Music drawer.
let shortcutMusicPreviousVisibility=null;
function toggleMusicShortcut(){
 if(state.sheet)closeSheet();
 if(isModuleOpen('controls')){
  const {presets,controls}=displayStore.visible;
  shortcutMusicPreviousVisibility={presets,controls};
  expandedModules.controls=false;
  setSetting('module.controls','closed');
  displayStore.setGroup(['presets','controls'],false);
  applyPanelVisibility();
  return;
 }
 if(!isModuleVisible('controls')){
  const previous=shortcutMusicPreviousVisibility;
  if(previous&&(previous.presets||previous.controls)){
   displayStore.set('presets',previous.presets);
   displayStore.set('controls',previous.controls);
  }else displayStore.setGroup(['presets','controls'],true);
  applyPanelVisibility();
 }
 toggleModule('controls',true);
}
function renderActiveSurfaces(){refreshStemSurface();visual.prioritizeInteraction();if(state.sheet&&!refreshVisualSheetSelection())renderSheet();for(const name of MODULE_NAMES)if(isModuleOpen(name))renderModule(name)}
if(!PALETTES[state.theme])state.theme='ACID';
if(!MATERIAL_THEMES.includes(state.materialLayer))state.materialLayer='none';
if(!['DESLIGADO','FLUIDO','REATIVO'].includes(state.reaction))state.reaction='FLUIDO';
visual.setTheme(state.theme);visual.setExperience(state.experience);visual.setReaction(state.reaction);
visual.setAccentTheme(state.previousTheme);
visual.setGnarlyAccentEnabled(state.gnarlyAccentEnabled);
visual.setMaterialLayer(state.materialLayer);
visual.setGnarly2Locks({colors:state.gnarly2LockColors,experience:state.gnarly2LockExperience,
 material:state.gnarly2LockMaterial,materialTheme:state.gnarly2Material});
// The UI becomes interactive before WebGL allocates large canvas buffers or
// compiles its first fragment program. Photos and album-cover backgrounds
// do not initialize GPU at all until the procedural surface is needed.
const beginVisual=()=>{
 // Never resurrect a loop deliberately stopped for preview, export,
 // static artwork or test capture while this idle callback was pending.
 if(!document.hidden&&!visual.paused&&visual.loopEpoch===0&&!visual.rendererReady)
  visual.startLoop();
};
if(typeof requestIdleCallback==='function')
 requestIdleCallback(beginVisual,{timeout:1500});
else setTimeout(beginVisual,130);
applyLyricStyle(app,state.lyricStyle);
void loadLyricTypeface(designFont(state.lyricStyle));
engine.setSpeed(state.speed,state.pitch);engine.setReverb(state.reverb);engine.setBass(state.bass);
function toast(message){const el=$('#toast');el.textContent=publicAudioMessage(message);el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,4200)}
function flashDJPad(index){
 const pad=document.querySelector('[data-dj-pad="'+index+'"]');
 if(!pad)return;
 pad.classList.remove('is-hit');void pad.offsetWidth;pad.classList.add('is-hit');
 clearTimeout(pad._djFlashTimeout);pad._djFlashTimeout=setTimeout(()=>pad.classList.remove('is-hit'),145);
}
function syncDJControls(){
 if(!isModuleOpen('performance'))return;
 const root=$('#module-performance-body'),m=pads.snapshot();
 if(root.querySelector('.dj-current-track')?.dataset.djState!==m.songStatus){renderModule('performance');return}
 for(const pad of root.querySelectorAll('[data-dj-pad]'))pad.classList.toggle('is-programmed',m.programmed[Number(pad.dataset.djPad)]>0);
 const loop=root.querySelector('[data-dj-command="loop"]'),record=root.querySelector('[data-dj-command="record"]');
 if(loop){loop.textContent=m.running?'■ Parar':'▶ Loop';loop.classList.toggle('active',m.running);loop.setAttribute('aria-pressed',String(m.running))}
 if(record){record.classList.toggle('recording',m.recording);record.setAttribute('aria-pressed',String(m.recording))}
 const out=root.querySelector('#dj-bpm-label');if(out)out.textContent=String(m.bpm);
}
function invalidateMidiAnalysis(){
 midiAnalysis.revision++;midiAnalysis.abort?.abort();
 midiAnalysis.abort=null;midiAnalysis.busy=false;midiAnalysis.notes=[];midiAnalysis.duration=0;
 midiAnalysis.harmony=null;midiAnalysis.trackId=null;midiAnalysis.status='MIDI estimado, sem alterar a reprodução.';
}
async function analyzeMidi(file){
 if(!file)return;
 if(file.size>PITCH_FILE_LIMIT){toast('Selecione um trecho de até 10 MB.');return}
 midiAnalysis.abort?.abort();
 const controller=new AbortController(),revision=++midiAnalysis.revision;
 const trackId=state.current?.id||'standalone';
 midiAnalysis.abort=controller;midiAnalysis.busy=true;midiAnalysis.notes=[];midiAnalysis.harmony=null;
 midiAnalysis.status='Preparando áudio local · sem enviar arquivo à nuvem…';
 renderModule('performance');
 try{
  const result=await transcribeMidiFile(file,{signal:controller.signal,onProgress:p=>{
   if(revision!==midiAnalysis.revision)return;
   midiAnalysis.status='Basic Pitch · '+Math.round(p*100)+'% · analisando notas localmente';
   const element=document.querySelector('#dj-intelligence-status');if(element)element.textContent=midiAnalysis.status;
  }});
  if(revision!==midiAnalysis.revision||controller.signal.aborted||trackId!==(state.current?.id||'standalone'))return;
  midiAnalysis.notes=validateNotes(result.notes||[],result.duration||25);
  midiAnalysis.duration=Math.min(25,Number(result.duration)||25);
  midiAnalysis.harmony=harmonySummary(midiAnalysis.notes,midiAnalysis.duration);
  midiAnalysis.trackId=trackId;
  midiAnalysis.status=midiAnalysis.notes.length?
   'Notas e acordes estimados. Revise antes de exportar; nenhum áudio saiu do dispositivo.':
   'Não foram encontradas notas suficientemente confiáveis. Experimente instrumento isolado.';
 }catch(error){
  if(revision!==midiAnalysis.revision)return;
  midiAnalysis.status=error?.name==='AbortError'?'Análise cancelada.':String(error?.message||'Não foi possível analisar.');
 }finally{
  if(revision===midiAnalysis.revision){
   midiAnalysis.abort=null;midiAnalysis.busy=false;
   renderModule('performance');
  }
 }
}
function exportEstimatedMidi(){
 if(!midiAnalysis.notes.length)return;
 try{
  const bytes=notesToMidi(midiAnalysis.notes,{duration:midiAnalysis.duration,bpm:120});
  const blob=new Blob([bytes],{type:'audio/midi'}),link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;link.download='GNARLY-notas-estimadas.mid';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('MIDI estimado exportado · 120 BPM de referência.');
 }catch(error){toast(error?.message||'Não foi possível exportar MIDI.')}
}

pads.onHit=flashDJPad;
pads.onChange=syncDJControls;
pads.onStep=step=>document.querySelectorAll('[data-dj-step]').forEach(el=>el.classList.toggle('is-current',Number(el.dataset.djStep)===step));
function fmt(secs){if(!Number.isFinite(secs))return '0:00';return `${Math.floor(secs/60)}:${String(Math.floor(secs%60)).padStart(2,'0')}`}
function titleForFile(file){const name=file.name.replace(/\.[^.]+$/,'');const parts=name.split(/\s+[—–-]\s+/);return {title:parts.length>=2?parts.slice(1).join(' - '):name,artist:parts.length>=2?parts[0]:'Arquivo local'}}
function updateBadges(){
 // Use the complete author palette from the GPU renderer, not a partial green fallback.
 const accent=themeAccent(state.theme,PALETTES,state.previousTheme);
 document.documentElement.style.setProperty('--acid',accent);
 document.documentElement.style.setProperty('--gnarly-ui-glow',accent);
 if(state.playerSurfaceMode==='stem'&&stemSurface)syncStemColors();
 $('.build-badge').textContent=`WEB · ${state.theme}`;
 visual.setTheme(state.theme);visual.setExperience(state.experience);visual.setReaction(state.reaction);
 visual.setAccentTheme(state.previousTheme);
 visual.setGnarlyAccentEnabled(state.gnarlyAccentEnabled);
 visual.setMaterialLayer(state.materialLayer);
 visual.setGnarly2Locks({colors:state.gnarly2LockColors,experience:state.gnarly2LockExperience,
  material:state.gnarly2LockMaterial,materialTheme:state.gnarly2Material});
 const fave=state.current&&state.favorites.some(x=>x.id===state.current.id);
 $('#favorite-button').classList.toggle('is-favorite',!!fave);
 $('#favorite-button').setAttribute('aria-label',fave?'Remover dos favoritos':'Adicionar aos favoritos');
}
// Same media source as Stage72's AudioDownloadManager: Render /download.
// Do not start an external player or load a file picker as an implicit fallback.
function prepareNativeAudio(track,attempt=0){
 const source=offlineAudio(track.id)||trackAudioURL(track,{
  attempt,prepared:attempt===0&&selectedPreparedId===youtubeID(track),
  // The backend /download is cache/PC-aware and enforces its own cooldown.
  // Reusing an observed limit avoids an extra status/stream roundtrip.
  pcFirst:attempt===0&&playbackCooldown.active()
 });
 if(!source)return false;
 // HTMLMediaElement.src is absolute, including when assigned /fast-audio/… .
 // Comparing it with a relative path restarts the same resource on every Play.
 const url=new URL(source,location.href).href;
 // Only start the native extraction when the user requests Play; once started,
 // let the media element buffer ahead instead of forcing metadata-only mode.
 if(audio.src!==url){audio.preload='auto';audio.src=url;engine.restoreSpeed();}
 else if(audio.error){
  // MediaError is sticky: a second play() on the same failed source does not
  // restart media resource selection unless load() explicitly resets it.
  audio.preload='auto';audio.load();engine.restoreSpeed();
 }
 return true;
}
function hideOptionalOfficialSource(){const choice=$('#playback-source-choice');if(choice)choice.hidden=true;}
function isAudioAlreadyPlaying(){
 return state.audioState==='playing'&&!state.userPaused&&!audio.paused&&
  !audio.ended&&audio.readyState>=3;
}
// Once a listener taps Play, a queued or extracting recording owns that
// intent until it plays, fails or is cancelled. A second tap must CANCEL
// waiting, not create another overlapping media request.
function isAwaitingInitialAudio(){
 return !state.userPaused&&
  (state.audioState==='loading'||state.audioState==='recovering');
}
function toggleFirstPlay(){
 if(v2Snapshot()){audioV2Lab.toggle();return}
 if(state.playing||isAwaitingInitialAudio())pause();
 else void play();
}
// Intermediate loading and recovery details are kept out of the listening UI.
function reportAudioError(_detail){
 coverCharge.hide();
 // An old failed request must not override audible playback.
 if(isAudioAlreadyPlaying()){
  coverCharge.hide();playbackStallGuard.clear();state.playbackError='';
  reportAudioStatus('');return;
 }
 playbackStallGuard.clear();lyricTransportSync.stop();
 if(playbackMetricFinalSelection!==playbackSelection){
  playbackMetricFinalSelection=playbackSelection;
  signalPlaybackMetric('final_error',audio.error?.code||0);
 }
 tdr.finish(playbackSelection,'terminal_error',performance.now(),{
  route:audioSourceCategory(audio.currentSrc||audio.src),errorCode:audio.error?.code||0
 });
 refreshTdrPanel();
 state.audioState='error';state.playbackError=PLAYBACK_RETRY_TEXT;
 renderPlaybackFeedback({
  playerStatus:$('#player-status'),ipodStatus:$('#ipod-audio-status')
 },{error:true});
 hideOptionalOfficialSource();
 // No error toast or provider/cache/device details beneath the player.
 playbackStartedAt=0;
}
function reportAudioStatus(_detail){
 // A late progress event must not hide a terminal error.
 if(state.audioState==='error')return;
 renderPlaybackFeedback({
  playerStatus:$('#player-status'),ipodStatus:$('#ipod-audio-status')
 });
}
function setIPodSkin(blob){
 if(ipodSkinURL){URL.revokeObjectURL(ipodSkinURL);ipodSkinURL=null}
 const el=$('#ipod-shell-image'),device=$('#ipod-device');
 ipodSkinURL=blob?URL.createObjectURL(blob):null;
 el.hidden=!ipodSkinURL;
 if(ipodSkinURL)el.src=ipodSkinURL;
 else el.removeAttribute('src');
 device.classList.toggle('has-skin',!!ipodSkinURL);
}
async function hydrateIPodSkin(){
 try{
  const blob=await ipodSkinStore.get();
  if(blob instanceof Blob&&blob.size>0)setIPodSkin(blob);
 }catch(error){console.debug('GNARLY iPod: arte local indisponível',error?.message)}
}
function ensureIPodHardware(){
 if(!ipodHardwarePromise)ipodHardwarePromise=import('./ui/ipod-hardware-studio.js')
  .then(module=>module.createHardwareStudio({device:$('#ipod-device'),storage:omniboxStorage}))
  .catch(error=>{ipodHardwarePromise=null;throw error});
 return ipodHardwarePromise;
}
// Prefer a verified HD cover already found for this exact recording.
// A cached master is available synchronously and must not wait for native audio.
// For known catalog URLs, request the appropriate cover resolution directly.
function preferredVisibleCover(track,raw,{upgrade=true}={}){
 if(!track||!navigator.onLine)return raw||icon;
 const stored=storedHDArtwork(track,localStorage);
 const officialProvider=value=>['apple','deezer','musicbrainz'].includes(value);
 const preferred=stored&&officialProvider(stored.provider)?stored.url:
  officialProvider(track.artworkProvider)&&track.backgroundArtwork?
   track.backgroundArtwork:raw;
 const original=preferred||raw||icon;
 if(!upgrade)return original;
 if(/(?:^|\.)(?:mzstatic\.com|dzcdn\.net)$/.test((()=>{
  try{return new URL(original,location.href).hostname}catch{return ''}
 })()))return artworkCandidates(original,{pixels:Math.max(1200,artPixels('cover'))})[0]||original;
 return original;
}
// The album art fills the physical display. Quality is supplied by
// resolveArtworkAsset below, not by shrinking the image based on device DPR.
let ipodArtVersion=0;
function updateIPodScreen(){
 const track=state.current,cover=displayedArtwork(track,true);
 const image=$('#ipod-cover-image');
 if(image.dataset.source!==cover){
  image.dataset.source=cover;
  const version=++ipodArtVersion;
  image.onerror=()=>{if(version===ipodArtVersion){image.onerror=null;image.src=icon}};
  image.src=cover;
  image.dataset.artQuality='loading';
  if(cover!==icon&&navigator.onLine){
   const rect=image.getBoundingClientRect();
   const dpr=Math.min(3,window.devicePixelRatio||1);
   void resolveArtworkAsset(cover,{
    pixels:artPixels('cover'),
    displayWidth:Math.max(320,Math.round(rect.width||360)),
    displayHeight:Math.max(320,Math.round(rect.height||360)),
    dpr,minDimension:320
   }).then(asset=>{
    if(version!==ipodArtVersion||image.dataset.source!==cover)return;
    applyArtworkQuality(image,asset,'cover');
    if(asset.url&&asset.url!==cover)image.src=asset.url;
   }).catch(()=>{ /* Keep the already-visible original cover. */ });
  }
 }
 image.alt=track?'Capa de '+track.title:'Capa GNARLY';
 $('#ipod-screen-title').textContent=track?.title||'Sua música. Seu universo.';
 $('#ipod-screen-artist').textContent=track?displayArtist(track):'Selecione uma música';
 $('#ipod-screen-source').textContent=state.audioState==='official'?
  'YOUTUBE · PLAYER OFICIAL':ipodSourceLabel(state.playing);
 const label=state.audioState==='official'?'Ver player oficial abaixo':state.playing?'Pausar':'Reproduzir';
 $('#ipod-play-button').setAttribute('aria-label',isAwaitingInitialAudio()?'Cancelar preparação':label);
 $('#ipod-center-button').setAttribute('aria-label',isAwaitingInitialAudio()?'Cancelar preparação':label);
 $('#ipod-next-button').disabled=!canAdvancePlayback();
}
function updatePlayer(){
 const track=state.current;
 $('#track-title').textContent=track?.title||'Sua música. Seu universo.';
 $('#track-artist').textContent=track?displayArtist(track):'Selecione uma música para começar';
 const cover=displayedArtwork(track);
 const chosen=preferredVisibleCover(track,cover);
 const coverKey=cover+'|'+chosen+'|'+artPixels('cover');
 if(lastCoverArt!==coverKey){
  lastCoverArt=coverKey;const version=++coverArtVersion;
  const image=$('#cover-image');image.decoding='async';
  // The cover is visible immediately and can supply the same pixels to
  // the background; use normal browser priority, not a deliberately delayed
  // low-priority request. Full-resolution catalog probes remain audio-first.
  image.fetchPriority='auto';
  image.onload=()=>{
   if(version===coverArtVersion&&state.current===track)
    offerLoadedPlayerCoverToWallpaper(track,image);
  };
  image.onerror=()=>{
   if(version!==coverArtVersion)return;
   const fallback=new URL(cover,location.href).href;
   if(image.src!==fallback){image.src=cover;return}
   image.onerror=null;image.src=icon;
  };
  // A known verified high-resolution source is shown from the outset.
  // This small visible player image may upgrade non-blockingly while the
  // audio starts; the heavier 3K background/ambience remain deferred.
  image.src=chosen;
  if(cover!==icon&&navigator.onLine)void resolveArtworkAsset(chosen,{
   ...artworkViewport('cover'),minDimension:260
  }).then(asset=>{
   if(version===coverArtVersion&&lastCoverArt===coverKey){
    applyArtworkQuality(image,asset,'cover');
    if(asset.url&&asset.url!==image.src)image.src=asset.url;
    else if(image.complete&&image.naturalWidth>0)
     offerLoadedPlayerCoverToWallpaper(track,image);
   }
  }).catch(()=>{/* Preserve visible cover and native player. */});
 }
 updatePlayerSurfaceArtwork();
 updateIPodScreen();
 refreshStemSurface();
 $('#cover-play-overlay').textContent=track?'Fundo da capa':'Escolher música';
 $('#cover-button').setAttribute('aria-label',track?'Configurar fundo a partir da capa':'Abrir busca de músicas');
 applyBackground();
 $('#cover-button').classList.toggle('has-audio',!!track);
 const preparing=isAwaitingInitialAudio();
 $('#play-button').innerHTML=svg(state.playing||preparing?'pause':'play');
 $('#play-button').setAttribute('aria-label',preparing?'Cancelar preparação':state.playing?'Pausar':'Reproduzir');
 $('#play-button').setAttribute('aria-busy',preparing?'true':'false');
 $('#next-button').disabled=!canAdvancePlayback();
 setNextDiscoveryBusy(!!nextDiscovery);
 if(state.audioState==='official'){
  $('#youtube-next').disabled=!canAdvancePlayback();
  $('#youtube-player-title').textContent=track?.title||'Reprodução oficial';
  $('#youtube-player-artist').textContent=track?displayArtist(track):'';
  $('#youtube-track-art').src=displayedArtwork(track);
 }
 $('#quick-playlist-button').disabled=!track;
 $('#duration-label').textContent=track?.source==='preview'?'PRÉVIA · 0:30':fmt(activeTimeline().duration);
 updatePresetButtons();
 updateBadges(); updateProgress();
 syncSystemPlayback(true);
}
function updateProgress(){
 const d=activeTimeline().duration,t=displayPlaybackTime();
 const p=d?Math.max(0,Math.min(1000,1000*t/d)):0;
 const visibleTime=d?Math.min(t,d):t;
 const slider=$('#seek-slider');if(!v2Snapshot()||slider.dataset.v2Seeking!=='yes'){slider.value=String(p);slider.style.setProperty('--progress',`${p/10}%`)}
 $('#elapsed-label').textContent=fmt(visibleTime);
 if(state.current?.source!=='preview')$('#duration-label').textContent=fmt(d);
 $('#ipod-screen-elapsed').textContent=fmt(visibleTime);
 $('#ipod-screen-duration').textContent=fmt(d);
 $('#ipod-screen-progress').style.width=(p/10)+'%';
 if(!v2Snapshot())externalMedia.position({track:state.current,durationOverride:d});
}
// Internal artwork uses a separate layer, never the app's backgroundMode.
// Repeating two identical tiles produces a cyclic lateral loop with no reset jump.
function safeSurfaceArtwork(raw){
 try{const url=new URL(raw||icon,location.href);if(['https:','http:','blob:'].includes(url.protocol))return url.href}catch{}
 return new URL(icon,location.href).href;
}
function updatePlayerSurfaceArtwork(){
 const raw=safeSurfaceArtwork(displayedArtwork(state.current)),pixels=artPixels('surface'),key=raw+'|'+pixels;
 if(lastSurfaceArt===key)return;
 lastSurfaceArt=key;const version=++surfaceArtVersion;
 const fallback=new URL(icon,location.href).href;
 const apply=url=>{
  const layers='url('+JSON.stringify(url)+'),url('+JSON.stringify(fallback)+')';
  $('#player-surface-artwork').style.backgroundImage=layers;
  $('#player-surface-artwork-repeat').style.backgroundImage=layers;
 };
 apply(raw); // Never flash a missing 4K file over a usable thumbnail.
 if(raw!==fallback)scheduleVisualArtwork(state.current,()=>void resolveArtworkAsset(raw,{
  ...artworkViewport('surface'),pixels,minDimension:300
 }).then(asset=>{
  if(version===surfaceArtVersion&&lastSurfaceArt===key&&safeSurfaceArtwork(displayedArtwork(state.current))===raw){
   for(const element of [$('#player-surface-artwork'),$('#player-surface-artwork-repeat')])applyArtworkQuality(element,asset,'surface');
   apply(asset.url||raw);
  }
 }));
}
function closePlayerSurfaceMenu(restoreFocus=false){
 const menu=$('#player-surface-menu');
 const wasOpen=!menu.hidden;
 menu.hidden=true;
 $('#player-surface-button').setAttribute('aria-expanded','false');
 $('#ipod-menu-button').setAttribute('aria-expanded','false');
 if(restoreFocus&&wasOpen)(state.playerSurfaceMode==='ipod'?$('#ipod-menu-button'):$('#player-surface-button')).focus();
}
function openPlayerSurfaceMenu(){
 if(state.sheet)closeSheet();
 const menu=$('#player-surface-menu');
 menu.innerHTML=renderPlayerSurfaceMenu(state.playerSurfaceMode,{skinInstalled:!!ipodSkinURL,
  upstreamLimited:playbackCooldown.active()&&state.current?.source==='youtube'});
 menu.hidden=false;
 $('#player-surface-button').setAttribute('aria-expanded','true');
 $('#ipod-menu-button').setAttribute('aria-expanded','true');
 menu.querySelector('[aria-checked="true"]')?.focus();
}
let stemSurface=null;
function refreshStemSurface(){stemSurface?.sync()}
function initializeStemSurface(){
 if(stemSurface)return;
 const root=$('#stem-player-device');
 stemSurface=createStemPlayer(root,{
  sampleActivity:()=>Object.fromEntries(['vocal','drums','bass','other'].map((k,i)=>[k,v2Snapshot()?.stemRMS?.[i]||0])),
  getState:()=>v2Snapshot()?.stems?{ready:v2Snapshot().guardianWet,playing:v2Snapshot().playing,progressive:true,levels:Object.fromEntries(['vocal','drums','bass','other'].map((k,i)=>[k,v2Snapshot().stemLevels[i]]))}:({ready:stems.ready,levels:stems.levels,playing:state.playing,preparing:isAwaitingInitialAudio(),busy:state.demucsBusy,official:state.audioState==='official'}),
  onPlay:toggleFirstPlay,
  onSetup:()=>handleCommand('go-stems'),
  onLevel:(kind,value)=>{
   if(v2Snapshot()?.stems){audioV2Lab.setStemLevel(kind,value);return}
   if(!stems.ready||state.audioState==='official')return;
   stems.setLevel(kind,value);
  },
  onColor:(kind,value)=>{setSetting('stemColor.'+kind,normalizeStemColor(value));syncStemColors()},
  onTheme:()=>{setSetting('stemColor.body','');setSetting('stemColor.led','');syncStemColors()}
 });
 syncStemColors();refreshStemSurface();
}
function syncStemColors(){
 const accent=themeAccent(state.theme,PALETTES,state.previousTheme);
 const color=normalizeStemColor(accent);
 stemSurface?.colors(getSetting('stemColor.body',''),getSetting('stemColor.led',''));
 if(color){
  const root=$('#stem-player-device');
  for(const kind of ['body','led']){
   if(!normalizeStemColor(getSetting('stemColor.'+kind,'')))root.querySelector('#stem-'+kind+'-color').value=kind==='body'?stemThemeBody(color):color;
  }
 }
}
function applyPlayerSurfaceMode(next,{persist=true}={}){
 const mode=normalizePlayerSurfaceMode(next);
 state.playerSurfaceMode=mode;
 app.dataset.playerSurfaceMode=mode;
 $('#ipod-device').hidden=mode!=='ipod';
 $('#stem-player-device').hidden=mode!=='stem';
 if(mode==='stem')initializeStemSurface();
 scheduleGuardianV2();
 refreshStemSurface();
 if(mode==='ipod')void ensureIPodHardware().catch(()=>{/* CSS shell and native buttons remain usable offline. */});
 else if(ipodHardwarePromise)void ipodHardwarePromise.then(studio=>studio.close()).catch(()=>{});
 $('#player-surface-label').textContent=playerSurfaceShortLabel(mode);
 if(persist)setSetting('playerSurfaceMode',mode);
 updatePlayerSurfaceArtwork();
}

function applyBackground(){
 const cover=state.current?preferredVisibleCover(state.current,displayedArtwork(state.current,true),{upgrade:false}):'';
 const mode=state.backgroundMode,photo=$('#photo-background');
 const ownPhoto=mode==='custom'&&!!state.backgroundURL;
 const coverPhoto=mode==='cover'&&!!cover;
 app.classList.toggle('custom-bg',ownPhoto);app.classList.toggle('cover-bg',coverPhoto);
 background.classList.toggle('custom-bg',ownPhoto);background.classList.toggle('cover-bg',coverPhoto);
 photo.hidden=!ownPhoto&&!coverPhoto;
 if(ownPhoto){
  nativeCoverWallpaper.clear();wallpaperPainter.clear();
  backgroundArtAccept=null;backgroundDisplayedAsset=null;backgroundDisplayedTrack=null;
  lastBackgroundArt='';++backgroundArtVersion;
  background.classList.remove('cover-art-ready');
  delete photo.dataset.artQuality;
  delete photo.dataset.artLayout;
  delete photo.dataset.artSourceLimited;
  delete photo.dataset.artProvider;
  delete photo.dataset.artDensity;
  const layer='url('+JSON.stringify(state.backgroundURL)+')';
  if(photo.style.backgroundImage!==layer)photo.style.backgroundImage=layer;
  photo.style.transform=`translate3d(${state.photoX}%,${state.photoY}%,0) scale(${state.photoZoom})`;
 }else if(coverPhoto){
  // Native pixels only: no extra CSS background download or compositor raster.
  if(photo.style.backgroundImage)photo.style.backgroundImage='';
  const track=state.current,source=safeSurfaceArtwork(cover),pixels=Math.max(2400,artPixels('background'));
  if(backgroundDisplayedTrack!==track){
   // Retain the previous <img> on screen during the next artwork request.
   wallpaperPainter.clear();
   backgroundDisplayedTrack=track;backgroundDisplayedAsset=null;
   wallpaperTiming={startedAt:performance.now(),firstVerifiedAt:0,
    lastUpgradeAt:0,upgrades:0};
  }
  const key=[track.id,track.title,track.artist,track.album,Math.round(Number(track.duration)||0),source,pixels].join('|');
  if(lastBackgroundArt!==key){
   lastBackgroundArt=key;const version=++backgroundArtVersion;
   let displayedAsset=backgroundDisplayedAsset;
   // The currently decoded image remains in place while verified HD sources
   // load. A slow previous candidate must never overwrite a sharper result.
   if(!photo.style.backgroundImage)background.classList.remove('cover-art-ready');
   const showCandidate=asset=>{
    if(!asset?.url)return Promise.resolve(false);
    const assetProvider=asset.provider||
     (/\bytimg\.com\b/.test(asset.url)?'youtube':
      /mzstatic\.com/.test(asset.url)?'apple':
      /dzcdn\.net/.test(asset.url)?'deezer':
      /coverartarchive\.org/.test(asset.url)?'musicbrainz':'original');
    // The real source is displayed by a native <img>; the previous layer
    // remains visible until the new image has loaded. No duplicated
    // decode(), no canvas raster, no visible HD verification gate.
    return nativeCoverWallpaper.show(asset.url,{
     priority:displayedAsset?'low':'high',
     shouldCommit:decoded=>{
      if(version!==backgroundArtVersion||lastBackgroundArt!==key||
       state.backgroundMode!=='cover'||state.current!==track)return false;
      const real={...asset,width:decoded.naturalWidth,height:decoded.naturalHeight,provider:assetProvider};
      return !displayedAsset||displayedAsset.url===real.url||
       preferHDArtwork(real,displayedAsset,viewport);
     },
     onCommit:decoded=>{
      const real={...asset,width:decoded.naturalWidth,height:decoded.naturalHeight,provider:assetProvider};
      const repeated=displayedAsset?.url===real.url;
      displayedAsset=real;backgroundDisplayedTrack=track;backgroundDisplayedAsset=real;
      const now=performance.now();
      if(!wallpaperTiming.firstVerifiedAt)wallpaperTiming.firstVerifiedAt=now;
      if(!repeated){wallpaperTiming.lastUpgradeAt=now;wallpaperTiming.upgrades++}
      // Once the native image is ready, clear the temporary CSS fallback.
      // Prevents a prior low-resolution background bitmap from lingering.
      photo.style.backgroundImage='';
      const sourceQuality=coverDisplayMode(real,viewport);
      const density=effectiveArtworkDensity(real,viewport);
      photo.dataset.artLayout='cover';
      photo.dataset.artSourceLimited=String(sourceQuality==='contain');
      photo.dataset.artProvider=assetProvider;
      photo.dataset.artDensity=Number.isFinite(density)?density.toFixed(2):'';
      applyArtworkQuality(photo,{...real,quality:sourceQuality==='contain'?'low':asset.quality},'background');
      background.classList.add('cover-art-ready');
      visual.setPaused(true);
      if(real.width>=1200&&real.height>=1200){
       rememberHDArtwork(track,real,localStorage);
       if(track.backgroundArtwork!==real.url)track.backgroundArtwork=real.url;
      }
     }
    });
   };
   const viewport=artworkViewport('background');
   backgroundArtAccept={track,offer:showCandidate};
   // A player cover may already be decoded when the user switches to
   // album-background mode; share it immediately, without a second wait.
   const playerCover=$('#cover-image');
   if(playerCover.complete&&playerCover.naturalWidth>0)
    offerLoadedPlayerCoverToWallpaper(track,playerCover);
   // Fast path: the thumbnail for this track was normally fetched for search
   // or the player already. Offer it without waiting for HD catalogue work.
   // A verified master already on disk may upgrade it independently; stale
   // and lower-density images are rejected after the actual load event.
   const fastSource=safeSurfaceArtwork(track.artwork||source);
   if(!(playerCover.complete&&playerCover.naturalWidth>0))
    void showCandidate({url:fastSource,provider:track.artworkProvider||'',provisional:true});
   if(source!==fastSource)void showCandidate({
    url:source,provider:storedHDArtwork(track,localStorage)?.provider||track.artworkProvider||''
   });
   if(navigator.onLine){
    // Show the selected cover immediately; HD probes wait for native audio.
    // This is a single existing image URL, not an extra speculative download.
    // The image is loaded directly by nativeCoverWallpaper.show(), not
    // by a second full-screen CSS background-image request.
    if(!displayedAsset){
     photo.dataset.artLayout='cover';
     photo.dataset.artSourceLimited='unknown';
     photo.dataset.artQuality='unknown';
     photo.dataset.artProvider='';
     photo.dataset.artPixels='';
    }
    scheduleVisualArtwork(track,()=>void resolveHDAlbumBackground(track,{
     resolve:resolveArtworkAsset,lookup:requestVerifiedAlbumArtwork,
     viewport,storage:localStorage,saveData:!!navigator.connection?.saveData,
     deviceMemory:Number(navigator.deviceMemory)||8,
     onCandidate:showCandidate
    }).catch(()=>{/* A failed HD lookup must not be presented as verified. */}));
   }else{
    // Offline is read-only: previously cached artwork may still decode
    // through the service worker, with the canonical thumbnail as fallback.
    void resolveArtworkAsset(source,{...viewport,pixels,minDimension:900})
     .then(asset=>showCandidate({...asset,url:asset.url||source}))
     .catch(()=>{});
   }
  }
  photo.style.transform='';
 }else{
  nativeCoverWallpaper.clear();wallpaperPainter.clear();
  backgroundArtAccept=null;backgroundDisplayedAsset=null;backgroundDisplayedTrack=null;
  lastBackgroundArt='';++backgroundArtVersion;
  background.classList.remove('cover-art-ready');
  if(photo.style.backgroundImage)photo.style.backgroundImage='';
  delete photo.dataset.artQuality;
  delete photo.dataset.artLayout;
  delete photo.dataset.artSourceLimited;
  delete photo.dataset.artProvider;
  delete photo.dataset.artDensity;
  photo.style.removeProperty('--gnarly-art-safe-width');
  photo.style.transform='';
 }
 app.style.backgroundImage='';
 // Full-resolution static covers need ZERO continuous shader work, including
 // while an official HD replacement is being decoded in the background.
 visual.setPaused(ownPhoto||coverPhoto);
}
async function loadArtworkHue(track){if(!track?.artwork||track.artwork===icon){state.artworkHue=.58;return}try{const img=new Image();img.crossOrigin='anonymous';img.src=displayedArtwork(track);await img.decode();if(state.current!==track)return;const cv=document.createElement('canvas');cv.width=cv.height=20;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,20,20);const data=ctx.getImageData(0,0,20,20).data;let x=0,y=0;for(let i=0;i<data.length;i+=4){const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0;if(d>.08){if(max===r)h=((g-b)/d+6)%6/6;else if(max===g)h=((b-r)/d+2)/6;else h=((r-g)/d+4)/6}x+=Math.cos(h*2*Math.PI)*d;y+=Math.sin(h*2*Math.PI)*d}if(x||y)state.artworkHue=(Math.atan2(y,x)/(Math.PI*2)+1)%1;
 const tint=Math.round(state.artworkHue*360)+'deg';
 background.style.setProperty('--gnarly-cover-hue',tint);
 app.style.setProperty('--gnarly-cover-hue',tint);
 // Native cover pixels never change when palette hue changes.
 }catch{/* third-party artwork might be CORS protected; deterministic fallback */}}
let lyricsAIAutoSession=false;
const lyricsAIOnce=new Set();
const lyricWorkshop=new LyricSyncWorkshop({storage:localStorage});
function applyLyricResult(result){
 state.lyrics=result.lines||[];state.plainLyrics=result.plainLines||[];
 state.lyricsSource=result.source||null;state.lyricsSynced=!!result.synced;
 state.lyricsInstrumental=!!result.instrumental;
 state.lyricsStatus=result.status||'Letras disponíveis';
 state.lastLyric=-2;syncLyrics();
 if(state.lyricsSynced&&!audio.paused&&!audio.ended&&!document.hidden)
  lyricTransportSync.start();
 if(state.sheet==='karaoke')renderSheet();
}
function lyricSyncControls(){
 if(!state.current||state.lyricsInstrumental)return '';
 if(lyricWorkshop.active){
  const {marked,total}=lyricWorkshop.progress;
  return '<section class="lyric-sync-workshop" aria-label="Sincronização ao vivo">'+
   '<strong>Sincronização ao vivo · '+marked+'/'+total+'</strong>'+
   '<p class="section-note">Toque em “Marcar verso” quando começar a cantar a próxima linha. A música continua tocando.</p>'+
   '<div class="lyric-sync-next">'+safe(lyricWorkshop.next||'Todas as linhas marcadas')+'</div>'+
   '<div class="lyrics-actions">'+
   (lyricWorkshop.next?btn('● Marcar verso','lyrics-sync-mark','alt'):btn('✓ Salvar sincronização','lyrics-sync-finish','alt'))+
   btn('Voltar um verso','lyrics-sync-undo','alt')+btn('Cancelar','lyrics-sync-cancel','alt')+
   '</div></section>';
 }
 if(state.lyricsSynced)
  return ['tap-sync','manual'].includes(state.lyricsSource)?
   '<div class="lyrics-actions">'+btn('Exportar minha letra .lrc','lyrics-sync-export','alt')+'</div>':'';
 return '<section class="lyric-sync-workshop">'+
  (state.plainLyrics.length?
   '<p class="section-note">Letra sem tempos? Marque cada verso acompanhando a música; o GNARLY salva sua sincronização.</p>':
   '<label class="section-note" for="lyric-sync-text">Cole a letra, um verso por linha, para sincronizar enquanto ouve.</label><textarea id="lyric-sync-text" rows="5" maxlength="24000" placeholder="Cole a letra aqui…"></textarea>')+
  '<div class="lyrics-actions">'+btn('Sincronizar ao vivo','lyrics-sync-start','alt')+'</div></section>';
}
function finishWorkshop(){
 const result=lyricWorkshop.finish(state.current);
 if(!result)return false;
 state.lyricsAbort?.abort();lyricsAIController?.abort();
 applyLyricResult(result);
 toast('Sincronização salva neste dispositivo.');
 return true;
}
let lyricUpgradeTimer=null,lyricUpgradeAttemptSelection=-1;
// One background recheck of an unsynchronized lyric result per selected song.
// A result with no verified times stays plain: never fabricate LRC timestamps.
function scheduleLyricUpgrade(track,ac){
 const query=lyricsIdentity(track),selection=playbackSelection;
 if(state.lyricsSynced||state.lyricsInstrumental||lyricWorkshop.active||
    !query.title||!query.artist||lyricUpgradeAttemptSelection===selection)return;
 lyricUpgradeAttemptSelection=selection;
 const rateLimited=/limitou/i.test(state.lyricsStatus);
 lyricUpgradeTimer=setTimeout(async()=>{
  lyricUpgradeTimer=null;
  if(ac.signal.aborted||playbackSelection!==selection||state.current!==track||
     audio.paused||audio.ended||document.hidden||state.lyricsSynced||
     state.lyricsInstrumental||lyricWorkshop.active)return;
  try{
   const found=await autoLyrics(track,{signal:ac.signal,preferSynced:true});
   if(ac.signal.aborted||playbackSelection!==selection||state.current!==track||
      state.lyricsSynced||lyricWorkshop.active)return;
   if(found?.synced&&Array.isArray(found.lines)&&found.lines.length)
    applyLyricResult(found);
  }catch(error){if(error?.name!=='AbortError')console.debug('GNARLY lyrics upgrade unavailable')}
 },rateLimited?70000:25000);
}
async function loadAutoLyrics(track){
 clearTimeout(lyricUpgradeTimer);lyricUpgradeTimer=null;
 state.lyricsAbort?.abort();const ac=new AbortController();state.lyricsAbort=ac;
 const manual=lyricWorkshop.load(track);
 const immediate=manual||cachedAutoLyrics(track);
 state.lyrics=immediate?.lines||[];state.plainLyrics=immediate?.plainLines||[];
 state.lyricsSource=immediate?.source||null;state.lyricsSynced=!!immediate?.synced;state.lyricsInstrumental=!!immediate?.instrumental;
 state.lyricsLoading=!immediate||(!manual&&!immediate?.synced);state.lastLyric=-2;
 state.lyricsStatus=immediate?.status||'Procurando letra automaticamente…';
 syncLyrics();
 // A preloaded or manual LRC may arrive after the opening precision pass.
 // Re-arm the same caption-only clock without restarting or touching audio.
 if(state.lyricsSynced&&!audio.paused&&!audio.ended&&!document.hidden)
  lyricTransportSync.start();
 if(state.sheet==='karaoke')renderSheet();
 // A cached plain result must be displayed immediately AND upgraded to
 // synchronized LRC. Never freeze an unsynced karaoke result for five minutes.
 if(manual||immediate?.synced)return;
 try{
  const found=await autoLyrics(track,{signal:ac.signal,preferSynced:!!immediate});
  if(ac.signal.aborted||state.current!==track||lyricWorkshop.active||
    state.lyricsSource==='manual'||state.lyricsSource==='tap-sync')return;
  // Keep known plain lyrics while a temporary upstream failure is retried;
  // only replace an existing result with a better verified match.
  const improved=found.synced||found.plainLines?.length||found.instrumental;
  if(!improved&&immediate?.plainLines?.length){
   state.lyricsStatus='Letra carregada · procurando sincronização quando disponível.';
  }else{
   state.lyrics=found.lines||[];state.plainLyrics=found.plainLines||[];
   state.lyricsSource=found.source;state.lyricsSynced=!!found.synced;state.lyricsInstrumental=!!found.instrumental;
   state.lyricsStatus=found.status;state.lastLyric=-2;
  }
 }catch{
  if(ac.signal.aborted||state.current!==track)return;
  state.lyricsStatus='Não foi possível consultar as letras neste momento.';
 }finally{
  if(state.lyricsAbort===ac&&!ac.signal.aborted&&state.current===track){
   state.lyricsLoading=false;syncLyrics();if(state.sheet==='karaoke')renderSheet();
   if(state.lyricsSynced&&!audio.paused&&!audio.ended&&!document.hidden)
    lyricTransportSync.start();
   else if(!state.lyricsSynced&&!state.lyricsInstrumental)
    scheduleLyricUpgrade(track,ac);
   if(lyricsAIAutoSession&&track.source==='local'&&track.file&&!state.lyricsSynced&&
    !state.lyricsAIWorking&&!lyricsAIOnce.has(track.id)&&!state.lyricsInstrumental){
    lyricsAIOnce.add(track.id);void transcribeOwnLyrics(track.file);
   }
  }
 }
}
let lyricsAIController=null;
async function transcribeOwnLyrics(file){
 const track=state.current,selection=playbackSelection;if(!track||!file)return;
 if(!/^audio\//.test(file.type)&&!/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(file.name)){toast('Selecione um arquivo de áudio válido.');return}
 if(file.size>9*1024*1024){toast('Para transcrição, o áudio deve ter até 9 MB.');return}
 lyricsAIController?.abort();const ctl=new AbortController();lyricsAIController=ctl;
 state.lyricsAIWorking=true;state.lyricsStatus='IA transcrevendo áudio autorizado · pode demorar…';
 if(state.sheet==='karaoke')renderSheet();
 try{
  const r=await fetch('/api/lyrics-ai',{
   method:'POST',
   headers:{'content-type':file.type||'application/octet-stream','x-gnarly-audio-consent':'yes'},
   body:file,signal:ctl.signal
  });
  const response=await r.json();
  if(ctl.signal.aborted||state.current!==track||playbackSelection!==selection||
   state.lyricsSource==='manual'||state.lyricsSource==='tap-sync')return;
  if(!r.ok){state.lyricsStatus=response.error||'IA temporariamente indisponível.';return}
  if(response.synced&&Array.isArray(response.lines)&&response.lines.length>=2){
   applyLyricResult({...response,source:'whisper-ai',synced:true,
    lines:response.lines.slice(0,220),
    plainLines:(response.plainLines?.length?response.plainLines:response.lines.map(x=>x.text)).slice(0,240)});
  }else if(!state.plainLyrics.length&&response.plainLines?.length){
   applyLyricResult({...response,lines:[],plainLines:response.plainLines.slice(0,240),synced:false});
  }else state.lyricsStatus='A IA não obteve tempos confiáveis; letra anterior preservada.';
 }catch{if(state.current===track)state.lyricsStatus='Sem conexão com o serviço de transcrição.'}
 finally{if(lyricsAIController===ctl){lyricsAIController=null;state.lyricsAIWorking=false;if(state.current===track&&state.sheet==='karaoke')renderSheet()}}
}
// The floating HUD occupies a permanently reserved slot. Fit each stanza
// inside it without ever changing the slot height or pushing the player.
// Very long user-supplied lines remain fully readable by scrolling only the
// lyric text, never the page or audio controls.
let compactLyricFrame=0;
function fitCompactLyric(){
 if(compactLyricFrame)cancelAnimationFrame(compactLyricFrame);
 compactLyricFrame=requestAnimationFrame(()=>{
  compactLyricFrame=0;
  const hud=$('#floating-lyrics'),line=$('#floating-line');
  if(!hud||!line||hud.hidden)return;
  fitCompactLyricContent(hud,line);
 });
}
// Both lyric views use the transport's real currentTime. The precision
// callback does not redo score/DOM work on frames without a line transition.
const lyricTransportSync=new LyricTransportSync({
 audio,getSelection:()=>playbackSelection,
 onFrame:()=>syncLyrics({precise:true}),
 // High-frequency reading of audio.currentTime is for visible, timed lyrics
 // only. Playback/extraction/audio timing is never modified by captions.
 keepPrecise:()=>state.lyricsSynced&&state.lyrics.length>0&&
  (displayStore.isVisible('lyrics')||karaokeStage.opened)
});
// Refresh only the two lyric nodes whose active state changed. The previous
// renderSheet() rebuilt the entire karaoke modal (and its microphone controls,
// scroll position, images and text) on EVERY verse transition, blocking input.
function syncKaraokeSheetHighlight(index){
 if(state.sheet!=='karaoke')return;
 const box=$('#sheet-content .lyrics-box:not(.lyrics-unsynced)');
 if(!box)return;
 const previous=box.querySelector('.lyric-line.active');
 const next=index>=0&&index<state.lyrics.length?box.children[index]:null;
 if(previous===next&&box.dataset.lyricStyle===state.lyricStyle)return;
 if(previous){
  previous.classList.remove('active');
  const oldIndex=Number(previous.dataset.lyricIndex);
  previous.textContent=state.lyrics[oldIndex]?.text||'';
 }
 if(next){
  next.classList.add('active');
  next.innerHTML=renderLyricArtwork(state.lyrics[index].text,state.lyricStyle,{lineId:index,active:true});
 }
 box.dataset.lyricStyle=state.lyricStyle;
}
function syncLyrics({precise=false}={}){
 const i=lyricIndex(state.lyrics,displayPlaybackTime());
 if(!precise||(karaokeStage.opened&&karaokeStage.currentIndex!==i))
  karaokeStage.tick();
 const el=$('#floating-lyrics'),line=$('#floating-line');
 el.hidden=!state.current;
 if(!state.current)return;
 const text=state.lyrics.length?(i>=0?state.lyrics[i].text:'♪ ♪ ♪'):
  state.lyricsLoading?'Buscando letra…':state.plainLyrics.length?'Letra sem sincronização · abrir karaokê':'Karaokê · expandir para cantar';
 if(state.lastLyric===i&&line.dataset.lyricText===text&&line.dataset.lyricStyle===state.lyricStyle)return;
 state.lastLyric=i;line.dataset.lyricText=text;line.dataset.lyricStyle=state.lyricStyle;
 // The latest Aa Creative Editions renderer is kept intact, with escaped text.
 line.innerHTML=renderLyricArtwork(text,state.lyricStyle,{lineId:i,active:true});
 fitCompactLyric();
 if(state.sheet==='karaoke')syncKaraokeSheetHighlight(i);
}
function refreshLyricArtwork(){state.lastLyric=-2;syncLyrics()}
// A newly loaded typeface can alter glyph metrics without changing the lyric
// text. Refit inside the same stable slot, never the player layout.
if(document.fonts?.addEventListener)document.fonts.addEventListener('loadingdone',fitCompactLyric);

// The official album cover is a separate resource from a YouTube video still.
async function verifiedAlbumAsset(track,role='background'){
 const official=await requestVerifiedAlbumArtwork(track);
 if(!official)return null;
 const viewport=artworkViewport(role),fullScreen=role==='background';
 const asset=await resolveArtworkAsset(official.url,{
  ...viewport,pixels:fullScreen?Math.max(3200,viewport.pixels):Math.max(1200,viewport.pixels),
  minDimension:fullScreen?900:460
 });
 if(asset.width<(fullScreen?900:460)||asset.height<(fullScreen?900:460))return null;
 return {...official,asset};
}
function applyOfficialArtwork(track,official){
 if(!track||!official?.asset)return;
 const selected=state.current?.id===track.id?state.current:null;
 const applyTo=item=>{
  item.artwork=official.asset.url;item.artworkProvider=official.provider;
  if(official.asset.width<900||official.asset.height<900)return;
  // Ordinary catalog enrichment must NEVER downgrade a sharper wallpaper
  // already selected by the multi-provider HD resolver.
  const remembered=storedHDArtwork(item,localStorage);
  const proposed={...official.asset,provider:official.provider};
  if(remembered?preferHDArtwork(proposed,remembered,artworkViewport('background')):
    !item.backgroundArtwork)item.backgroundArtwork=official.asset.url;
 };
 for(const item of [track,selected])if(item)applyTo(item);
 for(const collection of [state.history,state.favorites,state.queue,state.searchResults]){
  if(!Array.isArray(collection))continue;
  for(const item of collection)if(item?.id===track.id)applyTo(item);
 }
 omnibox.updateMetadata(track);
 if(selected){updatePlayer();void loadArtworkHue(selected);karaokeStage.refresh();}
}
async function enrichOfficialAlbumArt(track){
 if(!track||state.current!==track)return;
 const official=await verifiedAlbumAsset(track,'background');
 if(state.current===track&&official)applyOfficialArtwork(track,official);
}
let metadataAbort=null;
async function enrichSelectedTrack(track,knownDuration=0){
 if(!track||!['youtube','local'].includes(track.source)||state.current!==track)return;
 // An opaque video ID is not a song title; do not invent an artist for it.
 if(/^[A-Za-z0-9_-]{11}$/.test(track.title||'')&&isGenericArtist(track.artist))return;
 if(track.metadataConfidence>=84&&track.album&&track.artwork&&!isGenericArtist(track.artist)&&!/(?:i\.ytimg\.com|img\.youtube\.com|googleusercontent\.com)/.test(track.artwork))return;
 const duration=Number(track.duration)>0?Number(track.duration):Number(knownDuration)||0;
 const credit=inferredCredit(track.title,track.artist);
 if(!duration&&!credit.artist)return;
 metadataAbort?.abort();const controller=new AbortController();metadataAbort=controller;
 try{
  const metadata=await resolveTrackMetadata({...track,duration},{signal:controller.signal});
  if(controller.signal.aborted||state.current!==track||!metadata)return;
  const before=track.artist,oldLyrics=lyricsIdentity(track),changed=applyMetadata(track,metadata);
  if(!changed)return;
  if(isGenericArtist(before)&&!isGenericArtist(track.artist)){
   const choice=lyricFonts.selected(track).style;
   if(choice!==state.lyricStyle){state.lyricStyle=choice;applyLyricStyle(app,choice);void loadLyricTypeface(designFont(choice))}
  }
  // Transport, playback URL, audio graph and queue identity remain untouched.
  omnibox.updateMetadata(track);state.history=omnibox.history;
  for(const favorite of state.favorites)if(favorite.id===track.id){
   for(const key of ['title','artist','album','artwork'])favorite[key]=track[key];
  }
  updatePlayer();scheduleVisualArtwork(track,()=>{
   void loadArtworkHue(track);void enrichOfficialAlbumArt(track)
  });
  // Re-attempt automatic Mix after an initially generic catalog artist is
  // resolved; the same media source, queue and playback clock are preserved.
  if(state.playing&&state.queue.length<2&&!isGenericArtist(track.artist))
   void maybeFillSmartQueue();
  // A lookup started with placeholder YouTube metadata may have returned
  // 'artist unknown' or the wrong unverified title. Metadata enrichment is
  // asynchronous, so retry whenever the exact lyric identity changes.
  const newLyrics=lyricsIdentity(track);
  // A duration-only catalog correction must not delete an already verified
  // synchronized lyric result while an API lookup is temporarily unavailable.
  const creditChanged=oldLyrics.artist!==newLyrics.artist||oldLyrics.title!==newLyrics.title;
  const durationChanged=oldLyrics.duration!==newLyrics.duration;
  if(!lyricWorkshop.active&&(creditChanged||durationChanged&&!state.lyricsSynced))
   void loadAutoLyrics(track);
  if(state.sheet==='search')displaySearch(state.searchResults);
 }catch(error){if(error?.name!=='AbortError')console.debug('Metadata enrichment unavailable');}
}
function selectTrack(track,autoplay=true,{fromQueue=false,fromHistory=false,tdrHandoff=false}={}){
 if(!track)return;
 closeAudioV2Lab(false);
 closePublicationDialog();
 const selectedAt=performance.now();
 if(!fromHistory&&state.current?.id&&state.current.id!==track.id){
  playbackBackstack.push(state.current);
  if(playbackBackstack.length>30)playbackBackstack.shift();
 }
 discardPendingArtwork();
 playbackSelection++;navigationRevision++;nextDiscovery=null;invalidateSmartFill();coverCharge.hide();playbackIntentEpoch++;playStartOperation=null;cancelNextOfflinePrefetch();playbackContinuity.select(playbackSelection);silentTailMonitor.reset();
 tdr.select(playbackSelection,{at:selectedAt,autoplay,
  source:tdrSourceForTrack(track,{offline:!!offlineAudio(track.id)}),
  readyHint:track.playbackAvailability==='r2',handoff:tdrHandoff});
 playbackStartedAt=0;
 playbackStallGuard.clear();lyricTransportSync.stop();
 independentRecoveryController?.abort();independentRecoveryController=null;
 sourceRouter.cancel();
 hideOptionalOfficialSource();
 // Carry over an accepted or in-flight preparation for this exact next song.
 // Never cancel its POST at the moment a listener selects the recording.
 const queuePreparation=queueAudioWarmup.handoff(track);
 cancelSelectedWarmup();selectedWarmupId='';
 const preparedId=youtubeID(track);
 selectedPreparedId=queuePreparation.accepted?preparedId:'';
 // An already accepted POST must not be repeated on the new Play gesture.
 if(queuePreparation.accepted&&preparedId)selectedWarmupId=preparedId;
 if(queuePreparation.pending&&preparedId){
  selectedWarmupId=preparedId;
  const inheritedSelection=playbackSelection;
  void queuePreparation.pending.then(accepted=>{
   if(state.current!==track||playbackSelection!==inheritedSelection||state.userPaused)return;
   if(accepted){
    selectedPreparedId=preparedId;
    tdr.mark(inheritedSelection,'prewarm_accepted');
   }else{
    selectedWarmupId='';
    // A rejected speculative POST may retry once through the existing
    // first-play preparation budget, without delaying native playback.
    primeSelectedRecording(track,inheritedSelection);
   }
  }).catch(()=>{});
 }
 closeQuickPlaylist();
 // Commit queue navigation at selection time. The old 'playing' callback
 // left the next item at queue[0] while buffering, so rapid Next taps
 // selected the same object and aborted its first play() promise.
 if(fromQueue){
  state.queue=commitPlaying(state.queue,track.id);
  if(state.sheet==='queue')renderSheet();
 }
 // Selecting a pending song through Search/History must not leave the same
 // recording in the upcoming tail and replay it on the very next transition.
 state.queue=state.queue.filter(item=>!sameRecording(item,track));
 // Automatic recommendations must follow the new artist. Preserve a
 // still-coherent same-artist tail during native queue navigation, including
 // repeated Next presses while discovery resolves. A direct selection or
 // cross-artist transition discards ONLY stale auto suggestions, preserving
 // manually pinned songs in their exact order.
 const previousCredit=state.current&&!isGenericArtist(state.current.artist)?
  normalKey(state.current.artist):'';
 const selectedCredit=!isGenericArtist(track.artist)?normalKey(track.artist):'';
 const sameArtistContinuation=fromQueue&&!!previousCredit&&
  previousCredit===selectedCredit;
 if(!sameArtistContinuation)state.queue=retainManualQueue(state.queue);
 if(isGenericArtist(track.artist))track.artist=displayArtist(track);
 lyricWorkshop.clear();
 rebufferWatch=null;midstreamRescueSelection=-1;
 audioDelivery.select(track);recoveryOperation=null;state.userPaused=false;
 state.demucsAbort?.abort();metadataAbort?.abort();invalidateMidiAnalysis();lyricsAIController?.abort();state.lyricsAIWorking=false;pads.resetSong();stems.clear();state.stemModel='';state.stemStatus='Escolha quatro Stems ou solicite separação automática.';
 closeYouTubePlayer();audio.pause();state.playing=false;state.current=track;
 karaokeStage.resetForTrack();
 state.lyricStyle=lyricFonts.selected(track).style;applyLyricStyle(app,state.lyricStyle);void loadLyricTypeface(designFont(state.lyricStyle));
 state.artworkHue=.58;state.playbackError='';state.audioState='idle';
 if(track.source==='youtube'){
   const cached=offlineAudio(track.id);
   if(cached){audio.preload='auto';audio.src=cached;engine.restoreSpeed();}
   else{
    // Play attaches the canonical URL once. Do not call load() on an empty
    // audio element and then immediately trigger a second resource selection.
    audio.removeAttribute('src');audio.preload='none';
   }
 }else{
  audio.preload='auto';
  const source=offlineAudio(track.id)||(track.source==='audius'?audiusPlaybackURL(track):track.url);
  if(source)audio.src=source;else audio.removeAttribute('src');
  engine.restoreSpeed();
 }
 // The single audio element starts on the user's action before costly
 // artwork, lyric, metadata and surface work blocks the transition.
 engine.restoreSpeed();reportAudioStatus('');state.lastLyric=-2;
 if(autoplay)void play();
 updatePlayer();
 scheduleVisualArtwork(track,()=>{void loadArtworkHue(track);void enrichOfficialAlbumArt(track)});
 void loadAutoLyrics(track);prefetchNextLyrics();
 karaokeStage.refresh(true);
 if(track.source==='youtube')void enrichSelectedTrack(track);omnibox.record(track);state.history=omnibox.history;
 if(isModuleOpen('performance'))void pads.prepareSong(track);
 if(state.sheet&&['library','queue','search','lyric-style','tdr'].includes(state.sheet))renderSheet();
}
// During an upstream cooldown, check existing R2 media before concluding that
// GNARLY playback is unavailable. HEAD never starts extraction.
async function cachedNativeAvailable(track){
 if(offlineAudio(track.id))return true;
 if(!isGnarlyPagesHost(location.hostname))return false;
 const url=trackAudioURL(track,{cacheOnly:true});
 if(!url)return false;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500);
 try{
  const response=await fetch(url,{method:'HEAD',cache:'no-store',credentials:'omit',signal:controller.signal});
  return response.ok&&response.headers.get('X-Gnarly-Playback-Source')==='r2-edge';
 }catch{return false}finally{clearTimeout(timer)}
}
async function resumeCachedNative(track,isCurrent){
 if(!await cachedNativeAvailable(track)||!isCurrent())return false;
 const selection=playbackSelection;
 const url=offlineAudio(track.id)||trackAudioURL(track,{cacheOnly:true});
 if(!url)return false;
 audio.pause();audio.src=new URL(url,location.href).href;engine.restoreSpeed();
 try{
  const started=audio.play(),unlocked=resumePlayerAudio();
  await settleAudioStart(started,unlocked,{timeoutMs:5200});
  // Successful playback makes isCurrent() false (it includes
  // !isAudioAlreadyPlaying()). That must NOT reject a successful recovery.
  if(state.current!==track||playbackSelection!==selection||state.userPaused)return false;
  coverCharge.hide();state.playing=true;state.audioState='playing';state.playbackError='';
  reportAudioStatus('');updatePlayer();return true;
 }catch(error){
  if(state.current!==track||playbackSelection!==selection||state.userPaused)return false;
  if(error?.name==='NotAllowedError'){
   // Safari may require another gesture after the asynchronous cache probe.
   coverCharge.hide();state.playing=false;state.audioState='idle';
   reportAudioStatus('Áudio GNARLY já disponível no cache. Toque Play para iniciar.');
   updatePlayer();return true;
  }
  return false;
 }
}
/** The first tap may have already scheduled a legitimate R2 preparation
 * job while an origin request returns temporary MediaError 4. Before a final
 * error, wait only for THIS accepted job (never ask for another extraction).
 * The total elapsed time stays bounded, and the listener can cancel anytime.
 */
async function awaitAlreadyPreparingCache(track,isCurrent){
 const id=youtubeID(track);
 if(!id||!isGnarlyPagesHost(location.hostname)||
    selectedAudioWarmup.last!==id||!playbackStartedAt)return false;
 const deadline=playbackStartedAt+46000;
 if(performance.now()>=deadline)return false;
 state.audioState='recovering';
 reportAudioStatus('O áudio está sendo preparado · iniciando assim que estiver pronto…');
 while(isCurrent()&&performance.now()<deadline){
  if(await resumeCachedNative(track,isCurrent))return true;
  if(isAudioAlreadyPlaying())return true;
  if(!isCurrent())return false;
  await new Promise(resolve=>setTimeout(resolve,
   Math.max(100,Math.min(2100,deadline-performance.now()))));
 }
 return false;
}
/** A completed PC request exists in Render's local cache before R2 upload ends.
 * Deliver it through the existing native audio element, without another
 * extraction or a user Play click. A genuine browser gesture restriction is
 * reported as ready rather than a misleading MediaError 4.
 */
async function resumeCompletedPCNode(track,isCurrent){
 if(!isCurrent())return false;
 const selection=playbackSelection;
 audio.pause();
 if(!prepareNativeAudio(track,1))return false;
 audioDelivery.attempt=Math.max(1,audioDelivery.attempt);
 state.audioState='recovering';reportAudioStatus('Áudio preparado no PC · iniciando reprodução…');
 engine.restoreSpeed();
 try{
  const started=audio.play(),unlocked=resumePlayerAudio();
  await settleAudioStart(started,unlocked,{timeoutMs:7500});
  if(state.current!==track||playbackSelection!==selection||state.userPaused)return false;
  playbackStallGuard.clear();coverCharge.hide();state.playing=true;
  state.audioState='playing';state.playbackError='';
  reportAudioStatus('');updatePlayer();return true;
 }catch(error){
  if(state.current!==track||playbackSelection!==selection||state.userPaused)return false;
  if(error?.name==='NotAllowedError'){
   playbackStallGuard.clear();coverCharge.hide();state.audioState='idle';
   state.playing=false;state.playbackError='';
   reportAudioStatus('Gravação pronta. Toque Play para autorizar o áudio no navegador.');
   updatePlayer();return true;
  }
  return false;
 }
}
/** One verified same-recording alternative, still inside GNARLY's <audio>.
 * Never silently substitute a remix or merely related title.
 */
async function recoverIndependentAudio(track,isCurrent,verifiedAlternative=null){
 if(!isCurrent())return false;
 const controller=new AbortController();
 independentRecoveryController?.abort();independentRecoveryController=controller;
 reportAudioStatus('Verificando a mesma gravação em outra fonte…');
 const alternative=verifiedAlternative||await sourceRouter.resolve(track,{signal:controller.signal,known:state.searchResults});
 if(independentRecoveryController===controller)independentRecoveryController=null;
 if(controller.signal.aborted||!isCurrent()||!alternative)return false;
 // selectTrack refreshes artwork, lyric identity, Web Audio source and queue
 // consistently, rather than disguising an Audius stream as YouTube audio.
 selectTrack(alternative,false,{tdrHandoff:true});
 const chosen=state.current,selection=playbackSelection;
 if(!chosen||chosen!==alternative||!audio.hasAttribute('src'))return false;
 state.audioState='loading';reportAudioStatus('Conectando à mesma gravação em '+(chosen.source==='jamendo'?'Jamendo':'Audius')+'…');
 coverCharge.show('loading');watchPlayback(chosen,selection);
 try{
  const start=audio.play(),unlock=resumePlayerAudio();
  await settleAudioStart(start,unlock,{timeoutMs:5200});
  if(state.current!==chosen||playbackSelection!==selection||state.userPaused)return true;
  coverCharge.hide();playbackStallGuard.clear();
  state.playing=true;state.audioState='playing';state.playbackError='';
  reportAudioStatus('');updatePlayer();return true;
 }catch(error){
  if(state.current!==chosen||playbackSelection!==selection)return true;
  coverCharge.hide();playbackStallGuard.clear();state.playing=false;
  if(error?.name==='NotAllowedError'||error?.name==='AbortError'){
   state.audioState='idle';state.userPaused=false;
   reportAudioStatus('Gravação equivalente encontrada. Toque Play para iniciar.');
   updatePlayer();return true;
  }
  reportAudioError('A fonte alternativa também não conseguiu entregar esta gravação.');
  updatePlayer();return true;
 }
}
// A publication failure is not a request to silently change the recording.
let publicationDialog=null;
function closePublicationDialog(){
 publicationDialog?.controller.abort();
 publicationDialog?.element.remove();
 publicationDialog=null;
}
function offerPublicationCandidates(track,selection){
 closePublicationDialog();
 const controller=new AbortController(),dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Publicação indisponível');
 dialog.style.cssText='max-width:min(90vw,480px);padding:20px;border:1px solid #777;border-radius:16px;background:Canvas;color:CanvasText';
 const current=()=>publicationDialog?.element===dialog&&state.current===track&&playbackSelection===selection&&!controller.signal.aborted;
 publicationDialog={controller,element:dialog};
 const heading=document.createElement('h2');heading.textContent='Publicação indisponível';dialog.append(heading);
 const note=document.createElement('p');note.textContent='Esta publicação não está disponível na origem consultada. Outras publicações podem ter metadados compatíveis, mas não há confirmação de áudio idêntico ou disponibilidade.';dialog.append(note);
 const rows=document.createElement('div');dialog.append(rows);
 const status=document.createElement('p');status.setAttribute('role','status');dialog.append(status);
 const query=publicationQuery(track);
 const button=(label,action)=>{const el=document.createElement('button');el.type='button';el.textContent=label;el.style.cssText='display:block;margin:8px 0;padding:10px;max-width:100%';el.addEventListener('click',action);return el};
 const show=items=>{
  if(!current())return;
  rows.replaceChildren();
  const candidates=publicationCandidates(track,items);
  for(const candidate of candidates){
   const label=candidate.title+' · '+candidate.artist+' · '+candidate.album+' · '+candidate.videoId;
   const row=document.createElement('div');
   const name=document.createElement('p');name.textContent=label;row.append(name);
   // Explicit selection uses the existing visible official player.
   // The official iframe has autoplay=0. Never extract the candidate here.
   row.append(button('Conferir no player oficial GNARLY',()=>{
    if(!current())return;
    closePublicationDialog();
    selectTrack(candidate,false);
    openYouTubePlayer(candidate);
   }));
   rows.append(row);
  }
  status.textContent=candidates.length?'Confira a publicação e a disponibilidade antes de escolher.':'Nenhuma publicação com metadados suficientes encontrada.';
 };
 const known=[...(searchPaging?.native||[]),...state.searchResults,...state.queue,...state.history,...state.favorites];
 const search=button('Buscar publicações compatíveis',async()=>{
  if(!current()||!query||search.disabled)return;
  search.disabled=true;status.textContent='Consultando catálogo…';
  try{const items=await searchNativeBackend(query,{limit:20,signal:controller.signal});show([...known,...items]);}
  catch{if(current())status.textContent='Catálogo indisponível. Nenhuma aquisição foi iniciada.';}
 });
 search.disabled=!query;dialog.append(search,button('Fechar',closePublicationDialog));
 dialog.addEventListener('cancel',e=>{e.preventDefault();closePublicationDialog()});
 document.body.append(dialog);show(known);
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}

async function recoverNativeAudio(track,initialError=null){
 const selection=playbackSelection,generation=audioDelivery.generation;
 if(!track||track.source!=='youtube'||state.current!==track||state.userPaused||isAudioAlreadyPlaying())return false;
 coverCharge.show('recovering');
 if(recoveryOperation)return recoveryOperation;
 tdr.mark(selection,'recovery_started');
 // A 429 followed by a verified-source search needs its own bounded
 // recovery window; the initial buffering deadline may nearly be exhausted.
 // This recovery is already bounded by PC job polling (205s) and retry
 // deadlines. A second 20s startup watchdog must NOT fire mid-recovery
 // or describe a successfully preparing song as terminal MediaError 4.
 playbackStallGuard.clear();
 const operation=(async()=>{
  // HTMLMediaElement hides HTTP status codes. Read-only backend diagnosis
  // avoids repeatedly hammering a provider currently returning HTTP 429.
  const sameSelection=()=>state.current===track&&playbackSelection===selection&&audioDelivery.generation===generation&&!state.userPaused;
  const current=()=>sameSelection()&&!isAudioAlreadyPlaying();
  // The first edge request has already queued the exact recording on the
  // owner's Windows worker. Do not retry the failed 503 HTMLMediaElement,
  // switch to an unrelated origin, or call Play again while it is preparing.
  // Wait only for a real, existing job; never poll indefinitely.
  if(!isOffline(track.id)){
   tdr.mark(selection,'pc_wait_started');
   let pcFailure='';
   const pcResult=await waitForPCNodeReady(track.videoId,{
    current,prepare:true,autoRetryTimeout:true,onFailure:category=>{pcFailure=category},
    onProgress:(phase,details)=>{if(phase==='leased')tdr.mark(selection,'pc_leased');const firstRecovery=state.audioState!=='recovering';
     state.audioState='recovering';
     const ahead=Number.isInteger(details?.queueAhead)?details.queueAhead:0;
     const message=phase==='retrying'
      ?'Extração demorou além do prazo · retomando automaticamente uma vez…'
      :phase==='pending'&&ahead>0
       ?'GNARLY Guardian na fila · '+ahead+
        (ahead===1?' gravação à frente…':' gravações à frente…')
       :phase==='pending'
        ?'Gravação na fila do Guardian · aguardando processamento…'
        :'Guardian preparando esta gravação · Play automático ao ficar pronta…';
     reportAudioStatus(message);if(firstRecovery)updatePlayer();}
   });
   if(!current())return false;
   tdr.mark(selection,'pc_wait_finished');
   if(pcResult==='ready'){
    tdr.mark(selection,'pc_ready');
    if(await resumeCompletedPCNode(track,current))return true;
    if(!current())return false;
    // The PC marks its upload ready before the asynchronous R2 promotion
    // necessarily reaches this Cloudflare edge POP. An immediate cache miss
    // is NOT a terminal media failure: keep the first Play intent alive.
    // Poll ONLY the existing exact-ID R2 cache, without starting yt-dlp,
    // a second PC job, or an unrelated recording.
    tdr.mark(selection,'r2_sync_started');
    const cacheResult=await waitForPCNodeCache({
     current,probe:()=>resumeCachedNative(track,current),
     onProgress:()=>{state.audioState='recovering';
      reportAudioStatus('Gravação entregue pelo PC · sincronizando cache para reprodução…');}
    });
    tdr.mark(selection,'r2_sync_finished');
    if(cacheResult==='ready'||isAudioAlreadyPlaying())return true;
    if(!current())return false;
   }
   if(pcResult==='failed'||pcResult==='timeout'||pcResult==='busy'){
    // Real PC failure is not a codec problem. Avoid retrying the same
    // unprepared media URL twice (both returns are HTTP 503), which was
    // surfacing falsely as browser MediaError code 4.
    if(await resumeCachedNative(track,current))return true;
    if(!current())return false;
    if(pcFailure==='publication_unavailable'){
     state.playing=false;updatePlayer();reportAudioError('Publicação indisponível.');
     offerPublicationCandidates(track,selection);return false;
    }
    if(await recoverIndependentAudio(track,current))return true;
    if(!current())return false;
    state.playing=false;updatePlayer();
    reportAudioError(pcResult==='busy'?'Nó de áudio ocupado. Tente novamente.':
     pcResult==='failed'?'Nó de áudio não conseguiu preparar esta música.':
     'Áudio não ficou pronto dentro do prazo.');
    return false;
   }
  }
  let rateLimit=await resolvePlaybackCooldown(playbackCooldown);
  if(rateLimit){playbackCooldown.remember(rateLimit);queueAudioWarmup.cancel();}
  if(!current())return false;
  if(rateLimit){
   if(await resumeCachedNative(track,current))return true;
   if(await awaitAlreadyPreparingCache(track,current))return true;
   if(await recoverIndependentAudio(track,current))return true;
   if(!current())return false;
   state.playing=false;updatePlayer();
   reportAudioError(playbackLimitMessage(rateLimit));return false;
  }
  const recovered=await audioDelivery.retry({
   track,error:initialError,mediaError:audio.error,
   isCurrent:current,
   onRetry:(attempt,total)=>{state.audioState='recovering';reportAudioStatus(`Restabelecendo áudio · tentativa ${attempt}/${total}…`);},
   restart:async attempt=>{
    if(!current())return false;
    const position=Number(audio.currentTime)||0;
    if(!prepareNativeAudio(track,attempt))return false;
    // A new URL already starts resource selection: avoid duplicate load().
    const restore=()=>{
     if(position>3&&current()&&Number.isFinite(audio.duration)&&audio.duration>position)
      audio.currentTime=position;
    };
    audio.addEventListener('loadedmetadata',restore,{once:true});
    try{
     engine.restoreSpeed();
     const start=audio.play(),unlock=resumePlayerAudio();
     await settleAudioStart(start,unlock,{timeoutMs:4800});
     restore();
     return true;
    }catch(failure){
     if(failure?.name==='AudioStartTimeoutError'&&current()){
      // End a hung browser fetch before trying a fresh URL or exact backup.
      audio.pause();audio.removeAttribute('src');audio.load();
     }
     // The upstream 429 can appear on the first retry: stop the *rest* of
     // the burst immediately rather than spending the retry budget in seconds.
     rateLimit=await resolvePlaybackCooldown(playbackCooldown);
     if(rateLimit){playbackCooldown.remember(rateLimit);queueAudioWarmup.cancel();
      const limited=new Error('Provider rate limited');
      limited.name='UpstreamRateLimitedError';
      throw limited;
     }
     throw failure;
    }finally{audio.removeEventListener('loadedmetadata',restore);}
   }
  });
  // An actual first 'playing' event makes current() false by design. Do
  // not interpret that successful audio as a stale/cancelled recovery.
  if(!sameSelection())return false;
  if(recovered||isAudioAlreadyPlaying()){
   coverCharge.hide();state.audioState='playing';state.playbackError='';reportAudioStatus('');return true;
  }
  // A cooldown can begin while the bounded retry attempt is in progress.
  if(!rateLimit)rateLimit=await resolvePlaybackCooldown(playbackCooldown);
  if(rateLimit){playbackCooldown.remember(rateLimit);queueAudioWarmup.cancel();}
  if(!current())return false;
  // A different edge POP may already have the song even when the origin fails.
  // The YouTube video is deliberately opt-in; never swap the entire GNARLY
  // player and disable its visual/audio features without the listener asking.
  if(await resumeCachedNative(track,current))return true;
  if(await awaitAlreadyPreparingCache(track,current))return true;
  if(await recoverIndependentAudio(track,current))return true;
  if(!current())return false;
  state.playing=false;updatePlayer();
  reportAudioError(rateLimit?playbackLimitMessage(rateLimit):playbackFailureMessage(initialError,audio.error));
  return false;
 })();
 recoveryOperation=operation;
 try{return await operation}finally{if(recoveryOperation===operation)recoveryOperation=null;}
}
/** A single direct-origin retry for a song that REALLY stopped midtrack.
 * Keep the user's playback clock and selected video ID. Do not run /stream
 * extraction, change songs, or reset the queue during the source change.
 * The existing recovery handles a failed retry; one rescue per selection
 * prevents endless requests when an upstream cached asset is malformed.
 */
async function resumeStalledRecording(track,selection,position){
 if(midstreamRescuePending||midstreamRescueSelection===selection)return false;
 midstreamRescueSelection=selection;
 const epoch=playbackIntentEpoch;
 const current=()=>state.current===track&&playbackSelection===selection&&
  !state.userPaused&&playbackIntentEpoch===epoch;
 const url=trackAudioURL(track,{attempt:1});
 if(!url||!current())return false;
 const restore=()=>{
  if(!current()||audio.readyState<1)return;
  const seek=midstreamResumeAt(position,audio.duration);
  if(seek>0&&Math.abs((Number(audio.currentTime)||0)-seek)>1){
   try{audio.currentTime=seek}catch{}
  }
 };
 const task=(async()=>{
  state.audioState='recovering';
  reportAudioStatus('Restabelecendo trecho interrompido, sem trocar a música…');
  audio.pause();
  audio.preload='auto';
  audio.src=new URL(url,location.href).href;
  engine.restoreSpeed();
  audio.addEventListener('loadedmetadata',restore);
  audio.addEventListener('canplay',restore);
  try{
   const start=audio.play(),unlock=resumePlayerAudio();
   await settleAudioStart(start,unlock,{timeoutMs:7500});
   if(!current())return false;
   restore();
   coverCharge.hide();state.playing=true;state.audioState='playing';
   state.playbackError='';reportAudioStatus('');updatePlayer();
   signalPlaybackMetric('recovered_audio');
   return true;
  }catch(error){
   if(!current())return false;
   // A separate origin may still be unavailable or limited. The existing
   // bounded exact-ID/verified-source recovery owns the remaining attempts.
   audioDelivery.attempt=Math.max(1,audioDelivery.attempt);
   audio.pause();audio.removeAttribute('src');audio.load();
   state.playing=false;state.audioState='recovering';
   return await recoverNativeAudio(track,error);
  }finally{
   audio.removeEventListener('loadedmetadata',restore);
   audio.removeEventListener('canplay',restore);
  }
 })();
 midstreamRescuePending=task;
 try{return await task}finally{
  if(midstreamRescuePending===task)midstreamRescuePending=null;
 }
}
/** Prevent an unresolved media play() or recurring waiting events from
 * leaving a permanent AJUSTANDO SINAL overlay. Keep selection unchanged.
 */
function stopUnresponsivePlayback(track,selection){
 if(state.current!==track||playbackSelection!==selection||state.userPaused)return;
 if(!recoveryOperation)signalPlaybackMetric('watchdog');
 const midstream=midstreamStallConfirmed({
  phase:rebufferWatch?.selection===selection?'rebuffer':'startup',
  startedAt:rebufferWatch?.position,position:audio.currentTime,
  duration:audio.duration,paused:audio.paused,ended:audio.ended,seeking:audio.seeking
 });
 if(audio.readyState>=3&&!audio.paused&&!midstream){
  playbackStallGuard.clear();coverCharge.hide();return;
 }
 playbackStallGuard.clear();
 const youtube=track.source==='youtube'&&!isOffline(track.id);
 // A direct-origin rescue already owns the native element; a second watchdog
 // must not tear down its in-flight request or start a second recovery.
 if(midstreamRescuePending)return;
 if(youtube&&midstream&&!recoveryOperation){
  if(midstreamRescueSelection===selection){
   // Do not loop the same damaged recording forever; keep user selection.
   state.playing=false;state.audioState='error';
   audio.pause();
   reportAudioError('O áudio desta gravação foi interrompido. Tente reproduzir novamente.');
   updatePlayer();return;
  }
  void resumeStalledRecording(track,selection,audio.currentTime);
  return;
 }
 // Stop the hung browser request; unlike pause(), do not mark an involuntary
 // transport timeout as a user pause. Read the real origin status and try
 // existing R2 or an exact independent recording without re-extracting.
 if(youtube&&!recoveryOperation){
  state.audioState='recovering';
  audio.pause();audio.removeAttribute('src');audio.load();
  state.playing=false;updatePlayer();
  void recoverNativeAudio(track,{name:'TimeoutError'});
  return;
 }
 if(recoveryOperation){
  // Recovery has its own bounded cache/provider/attempt deadlines. An old
  // startup watchdog must not classify its pending work as a user pause.
  state.audioState='recovering';
  reportAudioStatus('Verificando áudio em cache e fontes equivalentes…');
  return;
 }
 state.userPaused=true;
 audioDelivery.cancel();recoveryOperation=null;
 audio.pause();audio.removeAttribute('src');
 audio.load(); // Abort a hung request and settle any pending play().
 state.playing=false;
 reportAudioError(track.source==='audius'?'O Audius não entregou áudio reproduzível para esta gravação.':
  track.source==='jamendo'?'O Jamendo não entregou áudio reproduzível para esta gravação.':
  track.source==='preview'?'A prévia oficial não pôde ser carregada.':
  'O áudio desta gravação não chegou a tempo. Verifique a disponibilidade da fonte e tente novamente.');
 updatePlayer();
}
function watchPlayback(track,selection,phase='startup'){
 if(phase==='rebuffer'){
  if(rebufferWatch?.selection!==selection)
   rebufferWatch={selection,position:Number(audio.currentTime)||0};
 }else rebufferWatch=null;
 playbackStallGuard.arm({selection,phase,onTimeout:()=>stopUnresponsivePlayback(track,selection)});
}

async function play(){
 closeAudioV2Lab(true);
 if(!state.current){openSheet('search');toast('Escolha uma música na Busca ou adicione seu áudio pelo botão +.');return;}
 if(state.audioState==='official'&&officialTrackId===state.current.id){
  $('#youtube-player-dialog').scrollIntoView?.({block:'center',behavior:'smooth'});
  return;
 }
 if(recoveryOperation)return recoveryOperation;
 if(engine.outputFault)engine.acknowledgeOutputFault();
 const track=state.current,selection=playbackSelection,epoch=playbackIntentEpoch;
 if(playStartOperation?.selection===selection&&playStartOperation.epoch===epoch)
  return playStartOperation.promise;
 // Install the in-flight token synchronously before touching the media element;
 // audio.play() itself remains within the original Safari user gesture.
 let resolvePending;
 const shared=new Promise(resolve=>{resolvePending=resolve});
 const flight={selection,epoch,promise:shared};playStartOperation=flight;
 const stillSelected=()=>state.current===track&&playbackSelection===selection&&!state.userPaused&&
  playbackIntentEpoch===epoch;
 try{
 tdr.mark(selection,'play_intent');
 // Time from the FIRST user Play, not the latest repeated click while the
 // same recording is still being prepared.
 if(!playbackStartedAt)playbackStartedAt=performance.now();
 const reuseSource=audio.hasAttribute('src')&&!audio.error&&state.audioState!=='error';
 // Pause cancels pending recovery, but preserves its successful source/attempt.
 // Only an actual failure starts a fresh bounded retry session.
 const resetMedia=state.audioState==='error'||!!audio.error;
 if(resetMedia)audioDelivery.select(track);
 state.userPaused=false;
 // A remembered browser cooldown is only a hint. The Render process may
 // have recovered since it was stored, and iOS Safari must receive play()
 // synchronously in the gesture. Refresh status without blocking the gesture.
 // /fast-audio reads R2 FIRST, then performs a read-only backend cooldown
 // check; true 429 responses never start new YouTube extraction.
 if(track.source==='youtube'&&!isOffline(track.id)&&playbackCooldown.active())
  void resolvePlaybackCooldown(playbackCooldown);
 if(track.source==='youtube'){
  if(!reuseSource&&!prepareNativeAudio(track,audioDelivery.attempt)){reportAudioError('ID de música inválido. Escolha outro resultado.');return;}
  if(!reuseSource||audio.readyState<2){
   state.audioState='loading';reportAudioStatus(isOffline(track.id)?'Abrindo música offline…':'Conectando ao GNARLY · preparando áudio…');
  }else reportAudioStatus('');
 }else{
  if(resetMedia){
   // Audius / local / preview may leave HTMLMediaElement in terminal error.
   // Restart the same canonical media URL on the next *explicit* Play.
   const source=offlineAudio(track.id)||
    (track.source==='audius'?audiusPlaybackURL(track):track.url);
   if(!source){reportAudioError('Esta faixa não possui uma origem de áudio válida.');return}
   const url=new URL(source,location.href).href;
   if(audio.src!==url){audio.src=url;}
   else{audio.load();}
   engine.restoreSpeed();
  }
  if(audio.readyState<3){
   if(!audio.hasAttribute('src')){reportAudioError('Esta faixa não possui uma origem de áudio válida.');return;}
   state.audioState='loading';
   reportAudioStatus(isOffline(track.id)?'Abrindo música offline…':'Preparando áudio…');
  }
 }
 tdr.mark(selection,'source_attached');
 hideOptionalOfficialSource();
 // Both remote and offline tracks. Only audible readiness stops this cue.
 if(audio.paused||audio.readyState<3){coverCharge.show('loading');watchPlayback(track,selection);}
 else{coverCharge.hide();playbackStallGuard.clear();}
 try{
  // Do not force WebKit's playback-only category while a local microphone
  // is active or requesting capture. It may reject getUserMedia, or mute an
  // already-live track. Remote iPhone karaoke remains playback-only on PC.
  const localVoiceCapture=karaokeStage.mic.active||
   karaokeStage.mic.status==='requesting'||!!state.micStream;
  configureBrowserAudioSession({navigatorObject:navigator,recording:localVoiceCapture});
  // Attach saved studio effects before the first play gesture can begin
  // decoding; do not reroute audio after it becomes audible.
  if(engine.nativeTransport&&audioEffectsRequested())void autoEnableStudioEffects();
  engine.restoreSpeed();
  tdr.playCall(selection,{source:tdrSourceForTrack(track,{offline:!!offlineAudio(track.id)})});
  const start=audio.play(),unlock=resumePlayerAudio();
  // Non-blocking first-tap prewarm. A fast R2 hit still starts immediately;
  // the PC node can start a cache miss before the first 503 reaches HTMLMedia.
  if(track.source==='youtube'&&!isOffline(track.id))
   primeSelectedRecording(track,selection);
  // Do not preempt an in-progress PC node job with a speculative alternative.
  // Independent-source recovery still runs if the selected recording fails.
  await Promise.all([unlock,start]);
  if(!stillSelected())return;
  coverCharge.hide();state.playing=true;state.audioState='playing';state.playbackError='';reportAudioStatus('');updatePlayer();
 }catch(e){
  // An old play() promise is routinely rejected when Next swaps the source.
  // A stale or canceled request must never become a visible playback failure.
  if(!stillSelected())return;
  // Watchdog abort is recovery, not a second instruction to restart the
  // already-failed origin media element.
  if(recoveryOperation||state.audioState==='recovering')return;
  if(e?.name==='AbortError'){
   // WebKit may also abort the current track's initial play during its own
   // source selection. Restart the SAME native source once, without retrying
   // yt-dlp or changing the queue identity.
   await new Promise(resolve=>setTimeout(resolve,65));
   if(!stillSelected())return;
   try{
    await audio.play();
    if(!stillSelected())return;
    coverCharge.hide();state.playing=true;state.audioState='playing';state.playbackError='';reportAudioStatus('');updatePlayer();
    return;
   }catch(interruption){
    if(!stillSelected())return;
    if(interruption?.name==='AbortError'){
     coverCharge.hide();state.playing=false;state.audioState='idle';
     reportAudioStatus('Não foi possível iniciar esta faixa. Toque Play novamente.');
     updatePlayer();return;
    }
    e=interruption;
   }
  }
  if(!stillSelected())return;
  if(track.source==='youtube'&&!isOffline(track.id)){await recoverNativeAudio(track,e);}
  else{state.playing=false;updatePlayer();reportAudioError(track.source==='audius'?'O Audius não conseguiu transmitir esta faixa. Escolha outra música.':track.source==='jamendo'?'O Jamendo não conseguiu transmitir esta faixa. Escolha outra música.':
  track.source==='preview'?'Não foi possível reproduzir a prévia oficial.':'Falha ao reproduzir a cópia local. Remova-a e baixe novamente.');}
  if(stillSelected()&&state.audioState!=='official')console.warn('GNARLY WEB audio play:',e);
 }
 }finally{
  if(playStartOperation===flight)playStartOperation=null;
  resolvePending();
 }
}
function pause(){tdr.finish(playbackSelection,'user_cancel');refreshTdrPanel();coverCharge.hide();clearNextDiscoveryStatus();navigationRevision++;nextDiscovery=null;invalidateSmartFill();cancelSelectedWarmup();playbackStartedAt=0;cancelNextOfflinePrefetch();playbackIntentEpoch++;playStartOperation=null;sourceRouter.cancel();playbackStallGuard.clear();lyricTransportSync.stop();state.userPaused=true;queueAudioWarmup.cancel();audioDelivery.cancel();recoveryOperation=null;engine.setTransportPaused(true);audio.pause();stems.pause();pads.stopLoop();closeYouTubePlayer();state.playing=false;closeAudioV2Lab(true);updatePlayer()}
let nextDiscovery=null;
function clearNextDiscoveryStatus(){if(nextDiscovery)reportAudioStatus('')}
// Show only a tiny activity cue while Next looks for a verified recording.
// Never disable the control: repeated Next presses remain intentional.
function setNextDiscoveryBusy(busy){
 for(const id of ['#next-button','#ipod-next-button','#youtube-next']){
  const button=$(id);
  if(button)button.setAttribute('aria-busy',busy?'true':'false');
 }
}
async function next(){
 const startingTrack=state.current,selection=playbackSelection,revision=navigationRevision;
 // No network: play downloaded device audio, never block on a remote
 // discovery request or an unavailable remote-only queued track.
 if(!navigator.onLine&&startingTrack){
  const local=offlineNextCandidate({current:startingTrack,queue:state.queue,
   library:state.tracks,isOffline});
  if(local){advanceToNext(local);return}
  if(audio.ended){pause();toast('Fim das músicas disponíveis offline.')}
  else toast('Nenhuma outra música salva neste dispositivo.');
  return;
 }
 let candidate=state.queue[0];
 if(!candidate&&smartMode!=='off'&&startingTrack){
  if(nextDiscovery&&nextDiscovery.anchor===startingTrack&&nextDiscovery.selection===selection){
   nextDiscovery.presses=Math.min(7,nextDiscovery.presses+1);return nextDiscovery.run;
  }
  const discovery={anchor:startingTrack,selection,presses:1,run:null};
  nextDiscovery=discovery;
  setNextDiscoveryBusy(true);
  const request=(async()=>{
   reportAudioStatus('Buscando a próxima música…');
   try{await maybeFillSmartQueue({force:true})}
   catch(error){console.debug('GNARLY next-song discovery unavailable',error?.name||'unknown')}
   finally{if(state.current===startingTrack&&playbackSelection===selection&&navigationRevision===revision)reportAudioStatus('')}
   if(state.current!==startingTrack||playbackSelection!==selection||navigationRevision!==revision)return;
   const found=state.queue[0];
   if(found){
    // Consume repeated Next intents once discovery finishes; each pending
    // item is selected transactionally, even before its play promise resolves.
    const presses=discovery.presses;
    for(let i=0;i<presses&&state.queue.length;i++)advanceToNext(state.queue[0]);
   }
   else if(audio.ended){pause();toast('Fim da fila')}
   else toast('Nenhuma próxima música encontrada. A reprodução atual continua.');
  })();
  discovery.run=request;
  try{return await request}finally{if(nextDiscovery===discovery){nextDiscovery=null;setNextDiscoveryBusy(false)}}
 }
 if(candidate)advanceToNext(candidate);
 else if(audio.ended){pause();toast('Fim da fila')}
 else toast('Fila vazia. Adicione outra música para avançar.');
}
function advanceToNext(track){
 // An intentional Next immediately after audible start is meaningful
 // feedback too. Previous >=4s guard silently discarded quick skips.
 // Never penalize a recording that has not reached native playing.
 const position=Number(audio.currentTime)||0;
 if(state.current&&lastRecordedSelection===playbackSelection&&!state.userPaused&&
    !audio.ended&&position>=0&&position<Math.min(45,(audio.duration||240)*.35))
  listeningMemory.record('skip',state.current);
 selectTrack(track,true,{fromQueue:true});
}
function prefetchNextLyrics(){
 const nextTrack=state.queue.find(x=>x.id!==state.current?.id);
 if(nextTrack)void prefetchAutoLyrics(nextTrack).catch(()=>{});
}
function previous(){
 if(!state.current)return;
 clearNextDiscoveryStatus();navigationRevision++;nextDiscovery=null;
 setNextDiscoveryBusy(false);
 // One press must navigate to the previous recording even after 3 seconds.
 const previousTrack=playbackBackstack.pop();
 if(previousTrack){
  const forward={...state.current};delete forward._gnarlyAutoMode;
  state.queue=appendUnique([forward],state.queue.filter(t=>!sameRecording(t,previousTrack)),previousTrack.id);
  selectTrack(previousTrack,true,{fromHistory:true});return;
 }
 // When navigating the local library, also keep a way to move forward again.
 const idx=state.tracks.findIndex(x=>x.id===state.current?.id);
 if(idx>0){
  const previousLibraryTrack=state.tracks[idx-1],forward={...state.current};
  delete forward._gnarlyAutoMode;
  state.queue=appendUnique([forward],state.queue.filter(t=>!sameRecording(t,previousLibraryTrack)),previousLibraryTrack.id);
  selectTrack(previousLibraryTrack,true,{fromHistory:true});
 }else externalSeek(0);
}
function addToQueue(track,{quiet=false}={}){
 if(!track)return false;
 const auto=state.queue.find(q=>q._gnarlyAutoMode&&sameRecording(q,track));
 if(auto){delete auto._gnarlyAutoMode;if(!quiet)toast('Fixada manualmente na fila: '+track.title);updatePlayer();return true}
 // A user tapping (+) explicitly pins this song, even if the source
 // object originally came from an automatically suggested Mix tail.
 const manualTrack={...track};delete manualTrack._gnarlyAutoMode;
 const before=state.queue.length;state.queue=appendUnique(state.queue,[manualTrack],state.current?.id);if(before===state.queue.length){if(!quiet)toast('Esta música já está na fila ou tocando.');return false}updatePlayer();prefetchNextLyrics();prepareUpcomingAudio();if(state.sheet==='queue')renderSheet();if(!quiet)toast('Adicionado à fila: '+track.title);return true}
/** Cache only public artwork for files the listener explicitly stored.
 * The service worker enforces a small CDN allowlist and bounded image quota.
 * Neither private audio nor user listening history leaves this device.
 */
function cacheSavedArtwork(tracks){
 if(!navigator.onLine||!('serviceWorker' in navigator))return;
 const urls=offlineArtworkPrefetchURLs(tracks).slice(0,240);
 if(!urls.length)return;
 // Prioritize each saved song's deterministic small thumbnail. Batch larger
 // libraries rather than fighting native audio for network bandwidth.
 void navigator.serviceWorker.ready.then(reg=>{
  let offset=0;
  const send=()=>{
   if(!navigator.onLine||!reg.active)return;
   // Full-library backfill must yield to an active song's first buffer.
   if(urls.length>8&&(['loading','recovering'].includes(state.audioState)||
     state.playing&&bufferedAudioAhead(audio)<12)){
    setTimeout(send,1800);return;
   }
   reg.active.postMessage({type:'GNARLY_CACHE_COVERS',urls:urls.slice(offset,offset+8)});
   offset+=8;
   if(offset<urls.length)setTimeout(send,900);
  };
  send();
 }).catch(()=>{});
}
const offlineStatusText=()=>{
 const count=offlineURLs.size;
 return (offlineLoaded?'✓ ':'')+count+' música'+(count===1?'':'s')+' guardada'+(count===1?'':'s')+' neste dispositivo';
};
function registerOfflineURL(track,blob,{persisted=true}={}){
 const old=offlineURLs.get(track.id);
 if(old)URL.revokeObjectURL(old);
 const url=URL.createObjectURL(blob);
 offlineURLs.set(track.id,url);
 const existing=state.tracks.find(item=>item.id===track.id);
 if(existing){existing.offlineKey=track.id;existing.url=url;if(track.source==='local')existing.file=blob;}
 else state.tracks.push({...track,offlineKey:track.id,url,
  ...(track.source==='local'?{file:blob}:{})});
 return url;
}
async function restoreOfflineLibrary(){
 try{
  const entries=await offlineLibrary.list();
  for(const record of entries){
   if(!record?.track||!record?.blob)continue;
   registerOfflineURL(record.track,record.blob);
  }
  offlineLoaded=true;offlineStatus=offlineStatusText();
  cacheSavedArtwork(entries.filter(record=>record?.track).map(record=>record.track));
 }catch(error){
  offlineLoaded=true;offlineStatus='Armazenamento offline indisponível neste navegador';
  console.warn('GNARLY offline storage:',error?.message);
 }
 if(state.sheet==='library')renderSheet();
}
async function downloadOfflineTrack(track){
 if(!track||track.source!=='youtube')return toast('Escolha uma faixa do catálogo GNARLY');
 if(isOffline(track.id))return toast('Esta música já está disponível offline.');
 if(offlinePending.has(track.id))return;
 offlinePending.add(track.id);
 offlineStatus='Baixando '+track.title+'…';
 if(state.sheet==='library'||state.sheet==='search')renderSheet();
 try{
  // The user asked for this single track. Do not download other artists'
  // catalogs or automatically store unrequested audio.
  const blob=await fetchFullAudio(track,{
   // An explicit Save can follow a previously accepted exact-ID PC job.
   // Opportunistic pre-cache intentionally omits this read-only wait.
   waitForReady:async (requested,{signal}={})=>waitForPCNodeReady(requested.videoId,{
    prepare:false,maxWaitMs:100000,pollMs:2300,
    current:()=>!signal?.aborted,
    onProgress:()=>{
     offlineStatus='Preparando o áudio completo de '+requested.title+'…';
     if(state.sheet==='library'||state.sheet==='search')renderSheet();
    }
   })
  });
  await offlineLibrary.save(track,blob);
  registerOfflineURL(track,blob);
  cacheSavedArtwork(track);
  offlineStatus=offlineStatusText();
  toast('✓ '+track.title+' salvo. Disponível sem internet neste dispositivo.');
  void navigator.storage?.persist?.().catch(()=>false);
 }catch(error){
  offlineStatus='Download não concluído';
  toast(error?.message||'Não foi possível guardar o áudio. Verifique conexão e espaço.');
 }finally{
  offlinePending.delete(track.id);
  if(state.sheet==='library'||state.sheet==='search'||state.sheet==='queue')renderSheet();
 }
}
async function deleteOfflineTrack(track){
 if(!track||!isOffline(track.id))return;
 if(state.current?.id===track.id&&!audio.paused)return toast('Pause ou troque de música antes de remover este arquivo.');
 try{
  await offlineLibrary.remove(track.id);
  const url=offlineURLs.get(track.id);
  offlineURLs.delete(track.id);
  if(audio.src!==url)URL.revokeObjectURL(url);
  state.tracks=state.tracks.filter(t=>t.id!==track.id);
  offlineStatus=offlineStatusText();
  if(state.sheet==='library')renderSheet();
  toast('Cópia offline removida: '+track.title);
 }catch(error){toast('Falha ao remover música offline: '+(error?.message||''))}
}
async function importAudio(files){
 const valid=[...files].filter(x=>validAudioFile(x));
 if(!valid.length){toast('Escolha áudio compatível com até 72 MB por arquivo.');return}
 for(const file of valid){
  const names=titleForFile(file);
  const track={id:'local:'+(crypto.randomUUID?.()||Date.now()+Math.random()),
   title:names.title,artist:names.artist,album:'Biblioteca local',
   artwork:icon,source:'local',duration:0};
  // Make an immediate playable object URL, then persist it. A storage
  // failure must never destroy the currently selected in-memory file.
  registerOfflineURL(track,file);
  try{await offlineLibrary.save(track,file);cacheSavedArtwork(track)}
  catch(error){toast('Áudio importado para esta sessão; não foi possível salvar offline: '+(error?.message||''))}
 }
 offlineLoaded=true;offlineStatus=offlineStatusText();
 void navigator.storage?.persist?.().catch(()=>false);
 if(!state.current){
  selectTrack(state.tracks[0],true);
  state.queue=appendUnique(state.queue,state.tracks.slice(1),state.current?.id);updatePlayer();
 }else toast(valid.length+' música(s) adicionada(s) à biblioteca offline');
 if(state.sheet==='library')renderSheet();
}
// Enable actual DSP automatically at the first user adjustment or playback
// gesture if saved bass/reverb is nonzero. Keep native iOS lock-screen playback
// when both controls are at zero; never build a graph just to render sliders.
// HTMLMediaElement playbackRate is a decoder reconfiguration, NOT an
// AVAudioUnitVarispeed parameter. iOS can update varispeed at control rate;
// Chromium/WebKit may produce brief gaps if retimed every 110 ms during drag.
// Keep the live slider responsive, but change the decoder only after the
// user's input settles, or immediately on its final "change" event.
// Slider input remains immediate in memory/audio, but synchronous storage writes
// are coalesced and flushed after the final change (or page exit).
const pendingEffectSettings=new Map();let effectSettingsTimer=null;
function flushEffectSettings(){
 if(effectSettingsTimer!==null){clearTimeout(effectSettingsTimer);effectSettingsTimer=null}
 for(const [key,value] of pendingEffectSettings)setSetting(key,value);
 pendingEffectSettings.clear();
}
function scheduleEffectSetting(key,value){
 pendingEffectSettings.set(key,value);
 if(effectSettingsTimer!==null)clearTimeout(effectSettingsTimer);
 effectSettingsTimer=setTimeout(flushEffectSettings,180);
}
window.addEventListener('pagehide',flushEffectSettings);
let speedMixTimer=null;
function commitSpeedMix({persistDefault=true}={}){
 if(speedMixTimer!==null){clearTimeout(speedMixTimer);speedMixTimer=null}
 engine.setSpeed(state.speed,state.pitch,{persistDefault});
 if(stems.ready)stems.sync();
}
function scheduleSpeedMix(){
 if(!state.playing){commitSpeedMix({persistDefault:false});return}
 if(speedMixTimer!==null)clearTimeout(speedMixTimer);
 speedMixTimer=setTimeout(()=>{
  speedMixTimer=null;commitSpeedMix({persistDefault:false});
 },220);
}
let studioEffectsPending=null;
function audioEffectsRequested(){return state.bass>0||state.reverb>0}
function autoEnableStudioEffects(){
 if(!engine.nativeTransport||!audioEffectsRequested()||!state.current)return Promise.resolve(true);
 if(studioEffectsPending)return studioEffectsPending;
 const pending=engine.enableStudioEffects().then(enabled=>{
  if(!enabled)throw Error('Processamento Web Audio indisponível');
  engine.setBass(state.bass);engine.setReverb(state.reverb);
  return true;
 }).catch(error=>{
  toast('Não foi possível aplicar baixo/reverb: '+(error?.message||'verifique o navegador'));
  return false;
 }).finally(()=>{if(studioEffectsPending===pending)studioEffectsPending=null});
 studioEffectsPending=pending;
 return pending;
}
function resumePlayerAudio(){
 return engine.nativeTransport&&audioEffectsRequested()?autoEnableStudioEffects():engine.resume();
}
function applyPreset(id){
 const v=musicalPreset(id);if(!v)return;
 if(v2Snapshot()){
  const values={speed:v.speed,pitch:v.pitch,reverb:v.reverb,...(id==='ORIGINAL'?{bass:0}:{})};
  audioV2Lab.setControls(values);
  for(const el of document.querySelectorAll('[data-slider]')){
   const key=el.dataset.slider;if(!Number.isFinite(values[key]))continue;
   el.value=String(values[key]);el.style.setProperty('--mix-fill',((Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))*100)+'%');
   const out=el.closest('.music-parameter')?.querySelector('output');if(out)out.textContent=mixerValue(key,Number(el.value));
  }
  for(const el of document.querySelectorAll('#pitch-check'))el.checked=!!v.pitch;
  for(const button of document.querySelectorAll('[data-preset]')){const selected=button.dataset.preset===id;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected))}
  return
 }
 flushEffectSettings();
 state.preset=id;state.speed=v.speed;state.reverb=v.reverb;state.pitch=v.pitch;
 if(id==='ORIGINAL'){state.bass=0;engine.setBass(0);setSetting('bass',0)}
 commitSpeedMix();engine.setReverb(v.reverb);
 for(const key of ['speed','reverb','pitch','preset'])
  setSetting(key,key==='pitch'?(state.pitch?'yes':'no'):state[key]);
 if(audioEffectsRequested())void autoEnableStudioEffects();
 updatePresetButtons();renderModule('controls');
 if(stems.ready)stems.sync();
 toast(id==='ORIGINAL'?'Som original restaurado':id+' ativado');
}
// Independent from animation/theme cadence. Never retry audio automatically
// after a potentially unsafe output. Pause first, then clear saved effects.
setInterval(()=>{
 if(document.hidden||!state.playing||state.audioState!=='playing')return;
 if(!engine.inspectOutput(performance.now()))return;
 pause();applyPreset('ORIGINAL');
 toast('Áudio pausado por proteção. Efeitos zerados. Pressione Play para retomar.');
},180);
function updatePresetButtons(){document.querySelectorAll('[data-preset]').forEach(b=>{const selected=b.dataset.preset===state.preset;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))})}
// A visible, separate, official provider surface. YouTube audio is never
// piped through GNARLY's mixing, stems, visual signal or offline download.
let officialTrackId=null;
function openYouTubePlayer(track){
 const embed=officialEmbedURL(track),watch=officialWatchURL(track);
 if(!embed||!watch)return false;
 if(!$('#youtube-player-dialog').hidden&&officialTrackId===track.id)return true;
 closeYouTubePlayer();
 const dialog=$('#youtube-player-dialog'),frame=$('#youtube-player-frame');
 officialTrackId=track.id;
 hideOptionalOfficialSource();coverCharge.hide();audio.pause();stems.pause();state.playing=false;
 state.audioState='official';state.playbackError='';state.userPaused=false;
 reportAudioStatus('');
 $('#youtube-player-title').textContent=track.title||'Reprodução oficial';
 $('#youtube-player-link').href=watch;
 $('#youtube-native-status').textContent='';$('#youtube-native-status').hidden=true;
 $('#youtube-native-retry').disabled=false;
 $('#youtube-native-retry').dataset.cacheReady='no';
 $('#youtube-native-retry').textContent='Áudio GNARLY';
 frame.src=embed;
 dialog.hidden=false;app.dataset.audioProvider='youtube-official';
 // The official player must be VISIBLE before playback; the user presses
 // YouTube's own Play control after a rate-limit transition.
 updatePlayer();renderModule('controls');
 if(typeof dialog.scrollIntoView==='function')dialog.scrollIntoView({
  block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
 });
 return true;
}
function closeYouTubePlayer(){
 const dialog=$('#youtube-player-dialog');
 if(!dialog||dialog.hidden)return;
 dialog.hidden=true;$('#youtube-player-frame').src='about:blank';
 officialTrackId=null;delete app.dataset.audioProvider;
 if(state.audioState==='official')state.audioState='idle';
 renderModule('controls');
}
/** Only probe the R2 cache or an existing offline file. HEAD never starts
 * a new provider extraction or bypasses an active HTTP 429 cooldown. */
/** Safari requires the actual play() call in a fresh user gesture after
 * asynchronous cache checks. An offline copy can switch immediately; an R2
 * hit arms the next tap rather than risking a NotAllowedError autoplay denial. */
async function tryNativeFromOfficial(){
 const track=state.current,selection=playbackSelection;
 if(!track||state.audioState!=='official'||officialTrackId!==track.id)return;
 const button=$('#youtube-native-retry'),status=$('#youtube-native-status');
 const switchNative=()=>{
  closeYouTubePlayer();
  audio.pause();audio.removeAttribute('src');audioDelivery.select(track);
  state.playing=false;state.audioState='idle';state.userPaused=false;
  updatePlayer();renderModule('controls');void play();
 };
 if(offlineAudio(track.id)||button.dataset.cacheReady==='yes'){
  switchNative();
  return;
 }
 button.disabled=true;status.textContent='';status.hidden=true;
 let cached=false;
 if(isGnarlyPagesHost(location.hostname)){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4000);
  try{
   const url=trackAudioURL(track,{cacheOnly:true});
   const response=await fetch(url,{method:'HEAD',credentials:'omit',cache:'no-store',signal:controller.signal});
   cached=response.ok&&response.headers.get('X-Gnarly-Playback-Source')==='r2-edge';
  }catch{}finally{clearTimeout(timeout)}
 }
 if(state.current!==track||playbackSelection!==selection||state.audioState!=='official')return;
 button.disabled=false;
 if(!cached){
  status.textContent=PLAYBACK_RETRY_TEXT;status.hidden=false;
  return;
 }
 button.dataset.cacheReady='yes';
 button.textContent='▶ Voltar ao GNARLY';
 status.textContent='';status.hidden=true;
}
function toggleFavorite(){if(!state.current){openSheet('library');return}const at=state.favorites.findIndex(x=>x.id===state.current.id);if(at>=0){state.favorites.splice(at,1);listeningMemory.record('unlike',state.current);toast('Removido dos favoritos')}else{state.favorites.push(state.current);listeningMemory.record('like',state.current);toast('Adicionado aos favoritos')}setSetting('favorites',JSON.stringify(state.favorites.filter(x=>x.source!=='local').slice(-100)));updatePlayer();if(state.sheet==='favorites')renderSheet()}
function closeQuickPlaylist(){
 const menu=$('#quick-playlist-popover'),button=$('#quick-playlist-button');
 if(!menu||!button)return;
 menu.hidden=true;
 button.setAttribute('aria-expanded','false');
}
function openQuickPlaylist(){
 if(!state.current){toast('Escolha uma música antes de salvar em playlist.');return}
 const menu=$('#quick-playlist-popover'),button=$('#quick-playlist-button');
 if(!menu.hidden){closeQuickPlaylist();return}
 menu.innerHTML=quickPlaylistMarkup(playlistStore.names(),selectedPlaylist);
 menu.hidden=false;
 button.setAttribute('aria-expanded','true');
 menu.querySelector('[data-quick-playlist="add"]')?.focus({preventScroll:true});
}
function saveQuickPlaylist(name,{create=false}={}){
 const track=state.current;
 if(!track)return;
 if(track.source==='local'){
  toast('Playlists salvas ainda aceitam somente faixas do catálogo. O áudio local permanece em Biblioteca offline.');
  return;
 }
 if(create){
  if(!playlistStore.create(name)){
   toast('Nome inválido, repetido ou limite de 12 playlists atingido.');
   return;
  }
 }
 if(!playlistStore.names().includes(name))return;
 selectedPlaylist=name;
 setSetting('smartPlaylist',name);
 if(!playlistStore.add(name,track)){
  toast('Esta música já está em '+name+'.');
 }else toast('✓ '+track.title+' salva em '+name);
 closeQuickPlaylist();
 if(state.sheet==='playlists')renderSheet();
}
const OMNIBOX_TABS=['search','library','queue','karaoke'];
function openSheet(which){
 if(v2Snapshot()&&['karaoke','performance','export'].includes(which))closeAudioV2Lab(true);
 visual.prioritizeInteraction();
 if(state.sheet==='karaoke'&&which!=='karaoke'&&!karaokeStage.opened){karaokeStage.mic.stop();karaokeStage.scorer.stop()}
 closePlayerSurfaceMenu();
 stopTdrPanelTimer();
 if(which==='search'||which==='queue')audioWarmup.start();
 if(which==='stems'){state.musicTab='stems';which='controls'}
 if(MODULE_NAMES.includes(which)){if(state.sheet)closeSheet();toggleModule(which,true);return}
 if(OMNIBOX_TABS.includes(which)){state.omniboxTab=which;setSetting('omniboxTab',which)}
 state.sheet=which;
 if(which==='queue'&&state.current&&state.queue.length<2)void maybeFillSmartQueue();
 $('#bottom-sheet').hidden=false;$('#panel-backdrop').hidden=false;
 // The modal owns focus and stacking. An expanded Music/DJ drawer remains
 // open underneath, but cannot intercept the search input or mouse/touch.
 document.documentElement.classList.add('gnarly-sheet-open');
 document.body.classList.add('gnarly-sheet-open');
 $('#module-dock').inert=true;
 $('#bottom-sheet').classList.toggle('display-sheet',which==='display');
  $('#bottom-sheet').classList.toggle('music-sheet',which==='controls');
 $('#bottom-sheet').classList.toggle('performance-sheet',which==='performance');
 $('#sheet-title').textContent=({tdr:'Tempo de Reprodução · TDR',search:'Busca',queue:'Próximas músicas',library:'Mix / Biblioteca',playlists:'Playlists',favorites:'Favoritos',controls:'Música',display:'Exibição',performance:'Performance / DJ',more:'GNARLY',install:'Instalar GNARLY',export:'Exportar',theme:'Camada 1 · Tema',experience:'Camada 2 · Experiência',reaction:'Ritmo visual', 'lyric-style':'Aa · Estilo de legenda',karaoke:'Karaokê',background:'Fundo'})[which]||'GNARLY';
 
 $('#omnibox-toggle').setAttribute('aria-expanded',String(OMNIBOX_TABS.includes(which)));
 syncCreativeQuickActions();
 renderSheet();
 if(which==='tdr')startTdrPanelTimer();
 if(which==='karaoke')karaokeStage.updateScore();
 if(which==='search'){void runSearch(state.searchTerm,{live:true});setTimeout(()=>{if(!document.activeElement?.closest('[role="tab"]'))$('#search-term')?.focus()},80)}
 if(which==='controls'&&state.musicTab==='stems')void refreshCloudStemAvailability();
}
function closeSheet(){
 stopTdrPanelTimer();
 visual.prioritizeInteraction();
 if(state.sheet==='karaoke'&&!karaokeStage.opened){karaokeStage.mic.stop();karaokeStage.scorer.stop()}
 searchMoreObserver?.disconnect();
 state.sheet=null;$('#bottom-sheet').hidden=true;$('#panel-backdrop').hidden=true;
 document.documentElement.classList.remove('gnarly-sheet-open');
 document.body.classList.remove('gnarly-sheet-open');
 $('#module-dock').inert=false;
 $('#bottom-sheet').classList.remove('display-sheet','music-sheet','performance-sheet');
 
 $('#omnibox-toggle').setAttribute('aria-expanded','false');
 syncCreativeQuickActions();
}
function syncCreativeQuickActions(){
 for(const [id,sheet] of [['theme-button','theme'],['experience-button','experience'],['lyric-style-button','lyric-style']]){
  const control=$('#'+id);if(control)control.setAttribute('aria-expanded',String(state.sheet===sheet));
 }
}
let iconsCollapsed=false;
function syncEyeBar(){
 app.dataset.iconsCollapsed=String(iconsCollapsed);
 const eye=$('#search-toggle');
 eye.setAttribute('aria-expanded',String(!iconsCollapsed));
 eye.setAttribute('aria-pressed',String(iconsCollapsed));
 eye.setAttribute('aria-label',iconsCollapsed?
  'Expandir atalhos. Deslize para baixo para abrir Exibição.':
  'Recolher atalhos. Deslize para baixo para abrir Exibição.');
 eye.title='Toque: atalhos · arraste ↓: Exibição';
}
function applyResponsiveLayout(){
 const mode=deviceLayout({width:window.innerWidth,
  coarse:window.matchMedia?.('(pointer: coarse)').matches||false});
 app.dataset.deviceLayout=mode;
 const mobile=mode==='phone';
 $('#performance-button').hidden=mobile;
 $('#fullscreen-button').hidden=mobile;
 return mode;
}
function applyPanelVisibility(){
 const visible=key=>displayStore.isVisible(key);
 app.classList.toggle('zen-mode',displayStore.zen);
 app.dataset.playerSurfaceMode=state.playerSurfaceMode;
 app.dataset.playerSize=displayStore.size;
 app.dataset.playerMaterial=displayStore.material;
 // The floating lyrics are a saved display preference, not a switch for
 // karaoke capture, LRC loading or the expanded singing stage.
 const lyricsVisible=visible('lyrics'),previousLyrics=app.dataset.lyricsVisible;
 app.dataset.lyricsVisible=String(lyricsVisible);
 const lyricsShortcut=$('#lyric-style-button');
 lyricsShortcut?.setAttribute('aria-pressed',String(lyricsVisible));
 $('#compact-karaoke-slot').hidden=displayStore.zen;
 if(lyricsVisible&&previousLyrics==='false')fitCompactLyric();
 // Search remains accessible even when the rest of the header was hidden
 // with the eye/display controls. The only visible action is then the loupe.
 $('#brand-line').hidden=!visible('header')&&!visible('search');
 $('#brand-line').classList.toggle('search-only',!visible('header')&&visible('search'));
 applyResponsiveLayout();syncEyeBar();
 $('#player-section').hidden=!visible('player');
 $('#omnibox-shell').hidden=!visible('search');
 $('#share-button').hidden=!visible('export');
 for(const id of ['theme-button','experience-button','lyric-style-button','background-button','music-toggle-button','record-button'])$('#'+id).hidden=!visible('header');
 syncModuleState();
}
function omniboxTabs(){return `<div class="omnibox-tabs" role="tablist" aria-label="Omnibox">${[['search','Busca'],['library','Mix · Offline'],['queue','Fila'],['karaoke','Karaokê']].map(([id,label])=>`<button role="tab" data-omnibox-tab="${id}" aria-selected="${state.sheet===id}" class="${state.sheet===id?'active':''}">${label}</button>`).join('')}</div>`}
function mediaList(tracks,context,startIndex=0){
 if(!tracks.length)return '<p class="section-note">Nenhuma música por aqui ainda.</p>';
 return '<div class="media-list">'+tracks.map((tr,i)=>{
  const label=safe(tr.title),attrs=' data-context="'+safe(context)+'" data-index="'+(startIndex+i)+'"';
  const source=isOffline(tr.id)?'✓ Áudio offline':tr.playbackAvailability==='r2'?'✓ Pronta no GNARLY · R2':tr.source==='audius'?'Audius · música completa':tr.source==='preview'?'Prévia · 30 s':tr.source==='youtube'?(playbackCooldown.active()?'Catálogo · temporariamente limitado · áudio não verificado':'Catálogo · áudio não verificado'):'Arquivo local';
  const play='<button data-action="play"'+attrs+' aria-label="Reproduzir '+label+'">'+svg('play')+'</button>';
  const actions=context==='queue'
   ? '<button data-action="remove"'+attrs+' aria-label="Remover '+label+' da fila">×</button>'
   :context==='playlist'
   ? '<button data-action="enqueue"'+attrs+' aria-label="Enfileirar '+label+'">'+svg('plus')+'</button><button data-action="playlist-remove"'+attrs+' aria-label="Remover '+label+' da playlist">×</button>'
   : '<button data-action="enqueue"'+attrs+' aria-label="Enfileirar '+label+'">'+svg('plus')+'</button>'+
    (context==='library'?'':'<button data-action="playlist-add"'+attrs+' aria-label="Salvar '+label+' na playlist">♫+</button>');
  const offlineControl=context==='library'&&isOffline(tr.id)
   ? '<button class="offline-row-button" data-action="offline-remove"'+attrs+' aria-label="Remover download '+label+'" title="Remover cópia offline">×</button>'
   :tr.source==='youtube'&&!isOffline(tr.id)
    ? '<button class="offline-row-button" data-action="download"'+attrs+
       (offlinePending.has(tr.id)?' disabled':'')+
       ' aria-label="Baixar '+label+' para ouvir offline" title="Guardar offline">'+
       (offlinePending.has(tr.id)?'…':'↓')+'</button>':'';
  return '<div class="media-item"><img src="'+safe((!navigator.onLine?displayedArtwork(tr):artworkCandidates(tr.artwork||icon,{pixels:artPixels('thumb')})[0])||icon)+'" data-original-art="'+safe(tr.artwork||icon)+'" data-art-context="'+safe(context)+'" data-art-index="'+(startIndex+i)+'" alt="" loading="lazy" decoding="async" /><div class="media-text"><strong>'+label+'</strong><small>'+safe(displayArtist(tr))+' · '+source+'</small></div>'+play+actions+offlineControl+'</div>';
 }).join('')+'</div>';
}
// A failed source must never leave a broken-image glyph in an offline library.
document.addEventListener('error',event=>{
 const image=event.target;
 if(!(image instanceof HTMLImageElement)||
   !image.matches('.media-item img[data-original-art],.native-queue-row img[data-original-art]'))return;
 const fallback=image.dataset.originalArt;
 const original=typeof fallback==='string'&&fallback.startsWith('https://')?fallback:'';
 if(navigator.onLine&&!image.dataset.triedOriginal&&original&&image.src!==original){
  image.dataset.triedOriginal='1';image.src=original;return;
 }
 if(!image.dataset.triedIcon){
  image.dataset.triedIcon='1';image.src=icon;
 }
},true);
// Only probe rows that can come into view. The old thumbnail path loaded the
// first guessed CDN URL without checking naturalWidth/naturalHeight, so a
// 120x90 'maxres' placeholder or tiny embedded art stayed on Retina screens.
const thumbnailObserver=typeof IntersectionObserver==='function'
 ? new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting)void upgradeThumbnail(entry.target);
  },{rootMargin:'250px 0px'}):null;
async function upgradeThumbnail(image){
 thumbnailObserver?.unobserve(image);
 const source=image.dataset.originalArt;
 // No speculative CDN/HD probes without connectivity: use saved source.
 if(!source||source===icon||!navigator.onLine)return;
 const rect=image.getBoundingClientRect(),dimensions={
  displayWidth:Math.max(72,Math.round(rect.width)),displayHeight:Math.max(72,Math.round(rect.height)),
  dpr:window.devicePixelRatio||1
 };
 const asset=await resolveArtworkAsset(source,{
  ...dimensions,pixels:artPixels('thumb'),minDimension:160
 });
 if(!image.isConnected||image.dataset.originalArt!==source)return;
 image.dataset.artQuality=asset.quality;
 if(asset.url&&image.src!==asset.url){
  const prepared=new Image();prepared.decoding='async';prepared.src=asset.url;
  try{if(prepared.decode)await prepared.decode();else await new Promise((resolve,reject)=>{
   prepared.onload=resolve;prepared.onerror=reject;
   if(prepared.complete&&prepared.naturalWidth)resolve();
  });if(image.isConnected&&image.dataset.originalArt===source)image.src=asset.url;}catch{}
 }
 // Only visible rows query an alternate source, maximum 2 at a time.
 const context=image.dataset.artContext,index=Number(image.dataset.artIndex);
 const track=Number.isInteger(index)&&context?resolveTracks(context)[index]:null;
 if(!track||!image.isConnected||image.dataset.originalArt!==source)return;
 const official=await verifiedAlbumAsset(track,'cover');
 if(!official||!image.isConnected||image.dataset.originalArt!==source)return;
 applyOfficialArtwork(track,official);
 image.dataset.originalArt=official.asset.url;
 image.dataset.artQuality=official.asset.quality;
 if(image.src!==official.asset.url)image.src=official.asset.url;
}
function upgradeMediaArtwork(container=$('#sheet-content')){
 container?.querySelectorAll('img[data-original-art]').forEach(image=>{
  if(image.dataset.artChecked)return;
  image.dataset.artChecked='1';
  if(thumbnailObserver)thumbnailObserver.observe(image);
  else void upgradeThumbnail(image);
 });
}
const visualTile=(name)=>`<button class="visual-choice ${(state.theme===name||(state.theme==='GNARLY 2'&&(state.previousTheme===name||state.gnarly2LockMaterial&&state.gnarly2Material===name)))?'active':''}" data-theme="${safe(name)}"><i class="swatch" style="--swatch-a:${PALETTES[name]?.[0]||'#000'};--swatch-b:${PALETTES[name]?.[1]||'#444'};--swatch-c:${PALETTES[name]?.[2]||'#aaa'}"></i><strong>${safe(name)}</strong></button>`;
const experienceTile=(v)=>`<button class="visual-choice ${state.experience===v.id?'active':''}" data-experience="${v.id}"><strong>${safe(v.name)}</strong><small>${safe(v.detail)}</small></button>`;
const btn=(caption,command,other='')=>`<button class="action-button ${other}" data-command="${command}">${caption}</button>`;
const setting=(id,title,value,minimum,maximum,step,unit)=>`<div class="setting"><div class="setting-title"><span>${title}</span><span id="${id}-value">${Number(value).toFixed(step<1?2:0)}${unit}</span></div><input id="${id}" data-slider="${id}" type="range" min="${minimum}" max="${maximum}" step="${step}" value="${value}" aria-label="${title}" /></div>`;
async function refreshCloudStemAvailability(){
 try{
  const status=await demucsStatus();
  state.demucsChecked=true;state.demucsAvailable=status.ready;
  if(isModuleOpen('controls')&&state.musicTab==='stems'&&!state.demucsBusy&&!stems.ready){
   state.stemStatus=status.ready?'GPU gratuita disponível · '+status.providerName+' · quatro fontes. Sujeito a cota, fila e consentimento.':'GPU temporariamente indisponível. Ainda é possível carregar quatro arquivos separados.';
   renderModule('controls');
  }
 }catch{state.demucsChecked=true;state.demucsAvailable=false;
  if(isModuleOpen('controls')&&state.musicTab==='stems'&&!stems.ready&&!state.demucsBusy){state.stemStatus='Não foi possível verificar a GPU. Confira a conexão ou importe os quatro arquivos.';renderModule('controls')}
 }
}

async function startDemucs(){
 if(state.demucsBusy||state.audioState==='official')return;
 if(stems.ready){toast('Stems já carregados. Desative-os para separar novamente.');return;}
 if(!state.current){toast('Escolha uma música para separar.');return;}
 const ac=new AbortController();state.demucsAbort=ac;state.demucsBusy=true;
 const current=state.current, update=s=>{if(state.current!==current)return;state.stemStatus=s;refreshStemSurface();if(isModuleOpen('controls')&&state.musicTab==='stems')renderModule('controls')};
 try{
  update('Procurando separação salva neste dispositivo…');
  const source=await prepareDemucsAudio(current,audio,{signal:ac.signal});
  const hash=await stemSourceHash(source.blob);
  if(state.current!==current||ac.signal.aborted)return;
  let result=await readCloudStemCache(hash),cached=!!result;
  if(state.current!==current||ac.signal.aborted)return;
  if(!result){
   update('Verificando modelo e cota GPU…');
   const status=await demucsStatus();if(state.current!==current||ac.signal.aborted)return;
   state.demucsChecked=true;state.demucsAvailable=status.ready;
   if(!status.ready)throw Error(status.enabled&&!status.provider_available?'O serviço gratuito de separação está temporariamente indisponível.':'Nenhuma GPU de separação autorizada está ativa.');
   if(!confirm('Separar em 4 fontes com '+status.providerName+'? O áudio será enviado para um Space externo do Hugging Face, sujeito a filas e cotas. Continue apenas se tem autorização para processar esta música.')){update('Separação cancelada.');return;}
   result=await separateWithBestModel({...source,status,signal:ac.signal,onStatus:update});
   // Cache even if the user changed track after all four files arrived.
   void saveCloudStemCache(hash,result);
  }
  if(state.current!==current||ac.signal.aborted)return;
  update(cached?'Restaurando 4 fontes do cache local, sem GPU…':'Conectando 4 fontes ao mixer…');
  const loaded=await stems.load(result.files);if(state.current!==current||ac.signal.aborted)return;if(!loaded)throw Error('Não foi possível iniciar as quatro fontes. Áudio original preservado.');state.stemModel=result.model;
  update(result.model+' pronto · Voz, Bateria, Baixo e Outros independentes.'+(cached?' · Cache local, sem nova cota.':''));
  toast('Stems '+result.model+' prontos.');
 }catch(e){update(e?.name==='AbortError'?'A solicitação foi cancelada (a GPU pode continuar processando na fila).':e.message||'Não foi possível separar esta música.');}
 finally{state.demucsBusy=false;state.demucsAbort=null;refreshStemSurface();if(isModuleOpen('controls'))renderModule('controls')}
}

function setSmartMode(mode){
 const next=effectiveMode(mode),changed=next!==smartMode;
 if(changed){
  // Each virtual mode owns only its suggested tail, not another mode's old queue.
  // Preserve explicitly enqueued/manual songs in their exact order.
  state.queue=retainManualQueue(state.queue);
 }
 smartMode=next;setSetting('smartMode',smartMode);
 invalidateSmartFill();
 smartStatus=smartMode==='off'?'Fila manual · suas escolhas preservadas.':
  'Modo '+smartMode+' · recomendações próprias, sem repetir o último mix.';
 updatePlayer();if(state.sheet==='queue')renderSheet();
 if(smartMode!=='off')void maybeFillSmartQueue({force:true});
}
function invalidateSmartFill(){
 smartFillEpoch++;smartFillOperation?.controller.abort();smartFillOperation=null;
 smartFillPending=false;lastSmartSeed='';smartRetryAt=0;smartRetryCount=0;
 clearTimeout(smartRetryTimer);smartRetryTimer=null;
}
function scheduleSmartRetry(anchor,mode){
 if(smartRetryCount>=2)return;
 const delay=15000*Math.pow(2,smartRetryCount++);
 smartRetryAt=Date.now()+delay;clearTimeout(smartRetryTimer);
 // A transient outage must not permanently consume the current song's seed.
 // Two background retries per selection, never during pause or after navigation.
 smartRetryTimer=setTimeout(()=>{
  smartRetryTimer=null;
  if(state.current===anchor&&smartMode===mode&&state.playing&&!state.userPaused&&!audio.paused&&state.queue.length<2)
   void maybeFillSmartQueue();
 },delay);
}
async function maybeFillSmartQueue({force=false}={}){
 const mode=smartMode,anchor=state.current;
 if(mode==='off'||!anchor||(!force&&state.queue.length>=2))return;
 const query=mode==='playlist'?'':radioQuery(mode,anchor);
 // Share the exact in-flight recommendation request, including explicit Next.
 // A previous track's request never blocks the newly selected anchor.
 if(smartFillOperation?.anchor===anchor&&smartFillOperation.mode===mode&&
  smartFillOperation.query===query&&smartFillOperation.playlist===selectedPlaylist)
  return smartFillOperation.run;
 if(smartFillOperation)invalidateSmartFill();
 if(mode!=='playlist'&&!query){
  smartStatus='Aguardando identificação da música para sugerir próximas faixas.';
  if(state.sheet==='queue')renderSheet();return;
 }
 const revision=force?++smartRevision:smartRevision;
 const seed=mode+'|'+anchor.id+'|'+query+'|'+selectedPlaylist+'|'+revision;
 if(!force&&(seed===lastSmartSeed||Date.now()<smartRetryAt))return;
 clearTimeout(smartRetryTimer);smartRetryTimer=null;
 const ticket=++smartFillEpoch,controller=new AbortController();
 let ready;const operation={anchor,mode,query,playlist:selectedPlaylist,ticket,controller,run:new Promise(resolve=>ready=resolve)};smartFillOperation=operation;
 smartFillPending=true;
 smartStatus='Compondo '+(mode==='playlist'?'sua playlist':mode==='album'?'faixas deste álbum':mode==='artist'?'outras músicas do artista':'um mix do seu gosto')+'…';
 if(state.sheet==='queue')renderSheet();
 const current=()=>ticket===smartFillEpoch&&mode===smartMode&&anchor===state.current&&!controller.signal.aborted;
 const run=(async()=>{
  try{
   if(mode==='playlist'){
    const saved=playlistStore.tracks(selectedPlaylist);
    if(!current())return;
    const eligible=saved.filter(t=>!state.queue.some(q=>sameRecording(q,t))&&!sameRecording(anchor,t));
    const added=markAutoTracks(eligible,'playlist'),count=state.queue.length;
    state.queue=appendUnique(state.queue,added,anchor.id);
    lastSmartSeed=seed;
    prepareUpcomingAudio();recommendationsByMode.set('playlist',added);
    smartStatus=state.queue.length>count?'Playlist '+selectedPlaylist+' · '+(state.queue.length-count)+' músicas na ordem salva.':
     'Playlist sem novas faixas; músicas manuais preservadas.';
    updatePlayer();prefetchNextLyrics();return;
   }
   const cached=readyQueueCandidates([...state.searchResults,...state.history,...state.favorites,...state.queue,...state.tracks],{offline:isOffline});
   listeningMemory.refresh();
   const related=mode==='mix'?mixTasteArtists(anchor,listeningMemory,{max:1})[0]:null;
   const added=[];
   const publish=(candidates,{preparing=false}={})=>{
    if(!current())return;
    listeningMemory.refresh();
    // Catalog metadata authorizes suggestions, not immediate playback.
    // Native audio remains gated by the existing first-party pipeline.
    const eligible=preparing?(candidates||[]).filter(track=>
      track?.source==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(track.videoId||'')&&
      track.id==='youtube:'+track.videoId&&!!track.title&&
      !isGenericArtist(track.artist)&&!unrequestedVersion(track,query)):
      readyQueueCandidates(candidates,{offline:isOffline});
    if(!eligible.length)return;
    const choices=recommendTracks({mode,anchor,candidates:eligible,verifiedSources:!preparing,
     existing:state.queue,recent:playbackBackstack.slice(-30),history:state.history,memory:listeningMemory,max:Math.max(0,7-added.length),revision});
    const newTracks=markAutoTracks(choices,mode).map(track=>({
     ...track,
     _gnarlyPreparationRequired:track.source==='youtube'&&track.playbackAvailability!=='r2'&&!isOffline(track.id)
    })),count=state.queue.length;
    state.queue=appendUnique(state.queue,newTracks,anchor.id);
    if(state.queue.length===count)return;
    added.push(...newTracks);recommendationsByMode.set(mode,added);
    listeningMemory.expose(choices,mode);prepareUpcomingAudio();prefetchNextLyrics();
    lastSmartSeed=seed;smartRetryAt=0;smartRetryCount=0;
    smartStatus=preparing?
     'Mix de '+anchor.artist+' · '+added.length+' músicas selecionadas. O áudio será preparado quando necessário.':
     mode==='mix'?'Mix atualizado para '+anchor.artist+' · '+added.length+' sugestões prontas.':
     'Modo '+mode+' · '+added.length+' sugestões prontas.';
    smartFillPending=false;updatePlayer();if(state.sheet==='queue')renderSheet();ready();
   };
   // Known complete recordings are immediately usable. A slow optional taste
   // lookup cannot hold the current song's successor hostage to its timeout.
   publish(cached);
   // Auto Mix must NEVER promise an unverified YouTube result as the next
   // playable song. Provider metadata remains searchable, not queued blindly.
   if(added.length>=3)return;
   // Read already-cached M4A and streamable Audius records concurrently.
   // Neither discovery path extracts YouTube audio or spends the Render quota.
   const primary=Promise.all([
    searchReadyAudio(query,{limit:24,signal:controller.signal}).catch(()=>[]),
    searchAudius(query,{limit:20,signal:controller.signal}).catch(()=>[])
   ]).then(batches=>publish(batches.flat()));
   const affinity=related&&related!==query
    ?Promise.all([
      searchReadyAudio(related,{limit:16,signal:controller.signal}).catch(()=>[]),
      searchAudius(related,{limit:14,signal:controller.signal}).catch(()=>[])
     ]).then(batches=>publish(batches.flat()))
    :Promise.resolve();
   await Promise.all([primary,affinity]);
   if(!current())return;
   if(!added.length&&['mix','artist','album'].includes(mode)&&!playbackCooldown.active()){
    // Requiring a *pre-existing* R2 cache made Mix permanently empty for
    // new recordings. Fall back to exact Music metadata without pretending
    // that these candidates have already been encoded or cached.
    smartStatus='Buscando outras gravações de '+anchor.artist+' para continuar o Mix…';
    if(state.sheet==='queue')renderSheet();
    const local=[...state.searchResults,...state.history,...state.favorites];
    let discovered=[];
    try{discovered=await searchNativeBackend(query,{limit:20,signal:controller.signal})}
    catch(error){if(error?.name==='AbortError')return}
    if(!current())return;
    publish([...local,...discovered],{preparing:true});
   }
   if(!current())return;
   if(!added.length){
    smartStatus=playbackCooldown.active()?
     'O catálogo está limitado no momento. A fila manual continua disponível.':
     'Nenhuma outra gravação do artista foi encontrada agora. Tente Atualizar ou escolha outra faixa.';
    scheduleSmartRetry(anchor,mode);updatePlayer();
   }
  }catch(error){
   if(current()){smartStatus='Não foi possível atualizar o Mix agora. Sua fila foi preservada.';scheduleSmartRetry(anchor,mode)}
  }finally{
   ready();
   if(smartFillOperation===operation){smartFillOperation=null;smartFillPending=false;if(state.sheet==='queue')renderSheet()}
  }
 })();
 // The work owns its optional tail; callers await only first usable readiness.
 void run;return operation.run;
}
function renderQueuePanel(){
 const controls=renderSmartQueuePanel({
  queueCount:state.queue.length,status:smartStatus,anchor:state.current,
  busy:smartFillPending,playing:state.playing
 });
 const rows=state.queue.map((track,i)=>{
  const title=safe(track.title),artist=safe(displayArtist(track));
  const art=safe((!navigator.onLine?displayedArtwork(track):artworkCandidates(track.artwork||icon,{pixels:artPixels('thumb')})[0])||icon);
  const fallback=safe(track.artwork||icon);
  const attrs=' data-context="queue" data-index="'+i+'"';
  const offline=isOffline(track.id)?' <span class="native-queue-offline">✓ Offline</span>':'';
  const origin=track._gnarlyAutoMode?
    (track._gnarlyPreparationRequired?' · Mix · preparo necessário':' · Mix · pronta'):
    ' · Adicionada por você';
  return '<div class="native-queue-row" role="listitem">'+
   '<button type="button" class="native-queue-track" data-action="play"'+attrs+
   ' aria-label="Tocar '+title+'">'+
   '<img src="'+art+'" data-original-art="'+fallback+'" data-art-context="queue" data-art-index="'+i+'" alt="" loading="lazy" decoding="async"/>'+
   '<span class="native-queue-track-info"><strong>'+title+'</strong><small>'+artist+offline+origin+'</small></span>'+
   '<span class="native-queue-index" aria-hidden="true">'+(i+1)+'</span></button>'+
   '<button type="button" class="native-queue-remove" data-action="remove"'+attrs+
   ' aria-label="Remover '+title+' da fila" title="Remover da fila">×</button></div>';
 }).join('');
 const list=state.queue.length?
  '<div class="native-queue-list" role="list" aria-label="Próximas músicas">'+rows+'</div>':
  '<div class="native-queue-empty">'+
   (state.current?(smartFillPending?'Buscando sugestões para esta música…':
    'Ainda não há outra gravação disponível; use Atualizar para tentar novamente.'):
    'Suas próximas músicas aparecem aqui.')+'</div>';
 return controls+list;
}
function renderGnarly2Controls(){
 const toggle=(id,label,enabled)=>'<button type="button" class="gnarly2-lock '+(enabled?'active':'')+
  '" data-gnarly2-lock="'+id+'" aria-pressed="'+String(enabled)+'">'+(enabled?'🔒 ':'◇ ')+label+'</button>';
 return '<div class="gnarly2-studio"><div class="section-head">GNARLY 2 · CONTROLE DE EVOLUÇÃO</div>'+
  '<p class="section-note">O compositor combina no máximo dois shaders por quadro. Você pode fixar qualquer camada, e as demais continuam evoluindo.</p>'+
  '<div class="gnarly2-lock-row">'+toggle('colors','Fixar paleta',state.gnarly2LockColors)+
  toggle('material','Fixar material',state.gnarly2LockMaterial)+
  toggle('experience','Fixar experiência',state.gnarly2LockExperience)+'</div>'+
  '<div class="section-head">MATERIAL DE REFERÊNCIA · GNARLY 2</div>'+
  '<div class="visual-choices">'+MATERIAL_THEMES.map(name=>
   '<button class="visual-choice '+(state.gnarly2Material===name?'active':'')+
   '" data-gnarly2-material="'+safe(name)+'" aria-pressed="'+String(state.gnarly2Material===name)+'">'+
   '<strong>'+safe(name)+'</strong><small>Selecionar material de referência</small></button>').join('')+'</div>'+
  '<p class="section-note">Paleta atual: '+safe(state.previousTheme)+' · Experiência: '+safe(EXPERIENCES.find(x=>x.id===state.experience)?.name||state.experience)+
  '. Escolha cores acima ou outra experiência no ⚡; enquanto o GNARLY 2 estiver ativo, elas serão aplicadas como referências.</p>'+
  '<div class="button-row">'+btn('Voltar ao visual manual','restore-theme','alt')+'</div></div>';
}
function renderVisualLayer(layer){
 const resolved=resolveVisual(state.theme,state.experience,state.reaction);
 const status='<div class="visual-status"><strong>'+safe(layer==='theme'?'🎨 Camada 1 · Tema':layer==='experience'?'⚡ Camada 2 · Experiência':'Ritmo visual')+'</strong>'+
  '<small>Tema: '+safe(state.theme)+' · Experiência: '+safe(resolved.experienceName)+' · '+safe(state.reaction)+'</small>'+
  '<span>'+(layer==='theme'?'Escolha cor e material sem alterar a experiência salva.':layer==='experience'?'Escolha a textura e o movimento sem trocar a paleta de cores.':'Controle apenas a intensidade da reação ao som.')+'</span></div>';
 if(layer==='theme'){
  return status+'<div class="section-head">TEMAS · CORES E MATERIAL</div>'+
   '<div class="visual-choices">'+CLASSIC_THEMES.map(visualTile).join('')+'</div>'+
   '<div class="section-head">PALETAS NATIVAS · SETE MATERIAIS</div>'+
   '<p class="section-note">As combinações de cinco cores originais do app Swift agora podem colorir qualquer experiência, sem forçar a geometria do material.</p>'+
   '<div class="visual-choices">'+NATIVE_COLOR_THEMES.map(visualTile).join('')+'</div>'+
   '<div class="section-head">PALETAS CREATIVE UNIVERSE</div>'+
   '<div class="visual-choices">'+CREATIVE_COLOR_THEMES.map(visualTile).join('')+'</div>'+
   '<div class="section-head">MATERIAIS GNARLY</div><div class="visual-choices">'+MATERIAL_THEMES.map(visualTile).join('')+'</div>'+
   '<div class="section-head">MATERIAL INDEPENDENTE · SOBRE QUALQUER PALETA</div>'+
   '<p class="section-note">Escolha a geometria do material sem perder a cor do tema nem o movimento da experiência. Esta camada é opcional: a escolha Nenhum mantém o visual original.</p>'+
   '<div class="visual-choices"><button class="visual-choice '+(state.materialLayer==='none'?'active':'')+
   '" data-material-layer="none"><strong>◇ Nenhum</strong><small>Usar os shaders e presets originais</small></button>'+
   MATERIAL_THEMES.map(name=>'<button class="visual-choice '+(state.materialLayer===name?'active':'')+
   '" data-material-layer="'+safe(name)+'"><strong>'+safe(name)+'</strong><small>Material sem substituir a paleta</small></button>').join('')+'</div>'+
   '<div class="section-head">MODOS GNARLY</div><p class="section-note">GNARLY original preservado. Com um modo GNARLY ativo, escolher uma cor acima ajusta sua paleta de referência sem sair do modo. GNARLY 2 combina materiais e experiências ao longo da música.</p>'+
   '<div class="visual-choices">'+GNARLY_MODES.map(visualTile).join('')+'</div>'+
   (state.theme==='GNARLY 2'?renderGnarly2Controls():'')+
   (resolved.override&&state.theme!=='GNARLY 2'?btn('Voltar ao tema anterior','restore-theme','alt'):'')+
   '<div class="button-row">'+btn('Concluído','apply-theme')+btn('Tema original','reset-theme-only','alt')+'</div>';
 }
 if(layer==='experience'){
  return status+'<div class="section-head">EXPERIÊNCIAS · TEXTURAS E MOVIMENTO</div>'+
   '<p class="section-note">Todos os 24 movimentos estão disponíveis no relâmpago. Em temas materiais, o movimento participa em uma segunda camada visual suave, sem apagar o material original.</p>'+
   '<div class="visual-choices">'+EXPERIENCES.filter(x=>x.category==='classic').map(experienceTile).join('')+'</div>'+
   '<div class="section-head">EXPERIÊNCIAS GNARLY</div>'+
   '<div class="visual-choices">'+EXPERIENCES.filter(x=>x.category==='gnarly').map(experienceTile).join('')+'</div>'+
   '<div class="button-row">'+btn('Concluído','apply-theme')+btn('Experiência original','reset-experience-only','alt')+'</div>';
 }
 return status+'<div class="section-head">INTENSIDADE DA REAÇÃO MUSICAL</div>'+
  '<div class="visual-choices">'+REACTIONS.map(m=>'<button class="visual-choice '+(state.reaction===m?'active':'')+'" data-reaction="'+safe(m)+'">'+
  '<strong>'+safe(m)+'</strong><small>'+(m==='DESLIGADO'?'Movimento natural sem pulso do áudio':m==='FLUIDO'?'Reação suave e contínua':'Resposta musical mais intensa')+'</small></button>').join('')+'</div>'+
  '<div class="button-row">'+btn('Concluído','apply-theme')+btn('Ritmo fluido','reset-reaction-only','alt')+'</div>';
}
function renderSheetCore(){const content=$('#sheet-content');switch(state.sheet){
 case 'search':{
  // Live search shows personal matching suggestions immediately, then the full catalogue.
  content.innerHTML=`<form id="search-form" class="search-bar"><input id="search-term" type="search" autocomplete="off" aria-autocomplete="list" aria-controls="search-suggestions" placeholder="Música, artista, álbum ou trecho" aria-label="Omnibox GNARLY" value="${safe(state.searchTerm)}"/><button type="submit">Buscar</button></form><div id="search-suggestions" class="search-suggestions" role="region" aria-label="Sugestões de pesquisa" hidden></div><div class="section-head">Resultados da busca</div><div id="search-state" class="status-text" role="status" ${state.searchError?'':'hidden'}>${safe(state.searchError)}</div><div id="search-results">${state.searchResults.length?mediaList(state.searchResults,'search'):''}</div><div id="search-more-zone" class="search-more-zone" hidden><button id="search-more" type="button">Carregar mais resultados</button><div id="search-sentinel" aria-hidden="true"></div></div>`;
  break;
 }
 case 'library':content.innerHTML=`<div class="offline-library-head"><div class="offline-library-kicker">NO SEU DISPOSITIVO</div><strong>Biblioteca offline</strong><span class="offline-library-summary">${safe(offlineStatusText())}</span><p>Arquivos importados e músicas baixadas ficam neste navegador e podem tocar sem internet. Não são sincronizados com outros aparelhos.</p><small role="status">${safe(offlineStatus)}</small></div>${btn('＋ Importar áudios','import')}<div class="section-head">Downloads · ${state.tracks.length} músicas</div>${mediaList(state.tracks,'library')}<div class="section-head">Favoritas · ${state.favorites.length}</div>${mediaList(state.favorites,'favorites')}`;break;
 case 'playlists':{
  const options=playlistStore.names().map(name=>'<option value="'+safe(name)+'"'+
   (name===selectedPlaylist?' selected':'')+'>'+safe(name)+'</option>').join('');
  const tracks=playlistStore.tracks(selectedPlaylist);
  content.innerHTML='<div class="section-head">SUAS PLAYLISTS</div>'+
   '<div class="smart-playlist-controls"><label for="smart-playlist-select" class="smart-playlist-name">Playlist</label>'+
   '<select id="smart-playlist-select" data-smart-playlist aria-label="Playlist selecionada">'+options+'</select>'+
   btn('+ Nova','playlist-create','alt')+btn('Enfileirar '+tracks.length,'playlist-load','alt')+'</div>'+
   '<div class="smart-playlist-controls">'+btn('Salvar música atual','playlist-add-current','alt')+
   btn('Excluir playlist','playlist-delete','alt')+'</div>'+
   '<div class="smart-playlist-heading">'+safe(selectedPlaylist)+' · '+tracks.length+' músicas</div>'+
   mediaList(tracks,'playlist');
  break;
 }
 case 'favorites':content.innerHTML=`<div class="section-head">Favoritos</div>${mediaList(state.favorites,'favorites')}`;break;
 case 'queue':content.innerHTML=renderQueuePanel();break;
 case 'controls':
 case 'stems':
  content.innerHTML=renderMusicPanel({
   tab:state.musicTab,preset:v2Snapshot()?'CUSTOM':state.preset,speed:v2Snapshot()?.targetRate??state.speed,reverb:v2Snapshot()?v2Snapshot().reverb*1.4:state.reverb,bass:v2Snapshot()?.bassDB??state.bass,pitch:v2Snapshot()?v2Snapshot().mode==='stretch':state.pitch,reaction:state.reaction,
   showPresets:displayStore.visible.presets,showControls:displayStore.visible.controls,stemsReady:stems.ready,
   stemLevels:stems.levels,stemStatus:state.stemStatus,stemModel:state.stemModel,
   demucsBusy:state.demucsBusy,demucsAvailable:state.demucsAvailable,stemLabels:STEM_LABELS,
   backgroundAudioSupported:isIOSWebKitAudioDevice(navigator),backgroundAudioEnabled:engine.nativeTransport
  });break;
 case 'performance':content.innerHTML=renderPerformancePanel(midiView());break;
 case 'display':content.innerHTML=renderDisplayPanel(displayStore);break;
 case 'tdr':content.innerHTML=renderTdrPanel(tdr.snapshot());break;
 case 'more':content.innerHTML=`<div class="section-head">ACESSO RÁPIDO</div><div class="button-row">${btn('🎨 Temas','go-theme','alt')}${btn('⚡ Experiências','go-experience','alt')}${btn('Aa · Legendas','go-lyric-style','alt')}${btn('Ritmo visual','go-reaction','alt')}${btn('Performance · DJ','go-performance')}${btn('Música · ajustes','go-controls')}${btn('Adicionar músicas','import','alt')}${btn('↓ Baixar música atual','download-current','alt')}${btn('Mix e biblioteca','go-library','alt')}${btn('Playlists','go-playlists','alt')}${btn('Favoritos','go-favorites','alt')}${btn('Fila','go-queue','alt')}${btn('Karaokê','go-karaoke','alt')}${btn('Exibição','go-display','alt')}${btn('⏱ Tempo de Reprodução · TDR','go-tdr','alt')}${app.dataset.deviceLayout==='phone'?'':btn('⛶ Tela cheia','toggle-fullscreen','alt')}</div><div class="section-head">CONEXÃO</div><label class="section-note"><input id="low-bandwidth-mode" type="checkbox" ${getSetting('lowBandwidth','no')==='yes'?'checked':''}> Modo econômico</label><p class="section-note">Reduz transferências antecipadas da fila e capas em conexões lentas. Não altera a qualidade do áudio nem os downloads manuais. Em redes detectadas como lentas, a proteção também é automática.</p><div class="section-head">APOIAR O GNARLY</div><a class="support-external-link" href="${OFFICIAL_SUPPORT_URL}" target="_blank" rel="noopener noreferrer">♡ Apoiar no Apoia.se</a><div class="section-head">MODO APLICATIVO</div><div class="button-row">${btn('↗ Abrir sem barra do Safari','go-install','alt')}</div>`;break;
  case 'install':content.innerHTML=renderAppInstallGuide({platform:installPlatform(navigator.userAgent,navigator.maxTouchPoints),standalone:installModeFromBrowser()});break;
 case 'export':content.innerHTML=`<p class="section-note">Crie uma imagem ou um Story de até 15 segundos com prévia, qualidade e proporção selecionáveis.</p><p role="status" data-export-feedback></p><div class="export-formats">${[['image','Imagem estática'],['video','Vídeo · Story de até 15 s'],['player-audio','Player com áudio'],['lyrics-audio','Letras com áudio'],['player-noaudio','Player sem áudio'],['lyrics-noaudio','Letras sem áudio']].map(([id,name])=>`<button data-export-format="${id}" class="export-option">${name}<small>${id==='image'?'PNG · visual atual':'Story · até 15 s'}</small></button>`).join('')}</div><div class="section-head">ESTILO</div><div class="chip-row">${['Clássica','Neon','Mono','Cinema','Máquina'].map(x=>`<button class="chip ${state.exportStyle===x?'selected':''}" data-export-style="${x}">${x}</button>`).join('')}</div>`;break;
 case 'theme':
 case 'experience':
 case 'reaction':content.innerHTML=renderVisualLayer(state.sheet);break;
 case 'lyric-style':content.innerHTML=renderLyricStylePanel(state.lyricStyle,{scope:lyricScope,track:state.current,resolution:lyricFonts.selected(state.current),recents:lyricFonts.recents,group:lyricGroup,previewText:state.lyrics[lyricIndex(state.lyrics,audio.currentTime||0)]?.text||'TUA VOZ ME LEVA'});break;
  case 'karaoke':content.innerHTML=`${karaokeInputMarkup(`<div class="karaoke-sheet-secondary"><div class="karaoke-settings-kicker">LETRAS E SINCRONIZAÇÃO</div>${btn('Importar letra .lrc','load-lrc')}<div class="lyrics-actions">${btn('Aa · Estilo da legenda','go-lyric-style','alt')}${state.current&&!state.lyricsLoading&&!state.lyricsAIWorking?btn('Buscar letras novamente','retry-lyrics','alt'):''}${state.current&&!state.lyrics.length?btn(state.lyricsAIWorking?'Transcrevendo…':state.plainLyrics.length?'Transcrever com IA para obter tempos':'Transcrever meu áudio com IA','lyrics-ai','alt'):''}</div>${lyricSyncControls()}<label class="section-note lyrics-ai-consent"><input id="lyrics-ai-autofallback" type="checkbox" ${lyricsAIAutoSession?'checked':''} /> Tentar sincronizar meus arquivos locais com IA nesta sessão quando faltar LRC (envia o áudio com consentimento).</label><p class="section-note">Transcrição por IA é experimental. Para músicas de catálogo, selecione manualmente um áudio da mesma gravação que você tenha autorização para processar.</p></div>`)}<div class="card-help">O GNARLY procura letras primeiro no LRCLIB, com conferência de artista, título e duração. Quando só existe letra simples, ela aparece sem tempos inventados. A transcrição por IA usa apenas áudio que você escolher enviar.</div><p class="status-text" id="lyrics-status">${safe(state.lyricsStatus)}</p><div class="section-head">${state.lyricsSynced?'Letra sincronizada':state.plainLyrics.length?'Letra sem sincronização':'Letra'}</div>${state.lyrics.length?`<div class="lyrics-box">${state.lyrics.map((line,i)=>{const active=i===lyricIndex(state.lyrics,audio.currentTime);return `<div class="lyric-line ${active?'active':''}" data-lyric-index="${i}" data-lyric-time="${line.time}">${active?renderLyricArtwork(line.text,state.lyricStyle,{lineId:i,active:true}):safe(line.text)}</div>`}).join('')}</div>`:state.plainLyrics.length?`<div class="lyrics-box lyrics-unsynced">${state.plainLyrics.map(line=>`<div class="lyric-line">${safe(line)}</div>`).join('')}</div>`:'<p class="section-note">Nenhuma letra confirmada. Você pode importar .lrc ou transcrever seu arquivo de áudio autorizado.</p>'}`;break;
 case 'background':content.innerHTML=`<div class="background-menu"><button class="background-menu-row" data-command="show-visual">✦ <span>Tema visual</span><b>${state.backgroundMode==='visual'?'✓':''}</b></button><button class="background-menu-row" data-command="show-cover">▧ <span>Capa do álbum</span><b>${state.backgroundMode==='cover'?'✓':''}</b></button><button class="background-menu-row" data-command="load-background">▣ <span>Minha foto · escolher / trocar</span></button><button class="background-menu-row" data-command="use-photo" ${state.backgroundURL?'':'disabled'}>✓ <span>Usar minha foto</span><b>${state.backgroundMode==='custom'?'✓':''}</b></button><button class="background-menu-row" data-command="adjust-photo" ${state.backgroundURL?'':'disabled'}>☷ <span>Ajustar foto</span></button><button class="background-menu-row danger" data-command="remove-background">× <span>Remover foto</span></button></div>${state.backgroundMode==='cover'?`<div class="section-head">APRESENTAÇÃO DA CAPA</div>
<p class="section-note">Tela cheia nativa sem filtros nem canvas. A imagem disponível aparece de imediato; capas melhores são carregadas em segundo plano.</p> <button type="button" class="action-button alt" data-command="copy-art-diagnostics">Copiar diagnóstico de resolução</button>`:''}${state.backgroundMode==='cover'&&state.current?.artwork?`<p class="section-note" id="artwork-quality-info">Resolução carregada: ${safe($('#photo-background').dataset.artPixels||'verificando…')}. Fonte: ${safe(({apple:'Apple Music',deezer:'Deezer',musicbrainz:'Cover Art Archive',youtube:'YouTube',original:'Imagem da faixa'})[$('#photo-background').dataset.artProvider]||'verificando…')}. ${$('#photo-background').dataset.artSourceLimited==='true'?'A fonte disponível tem menos pixels do que a tela exige; nenhuma interpolação artificial é usada.':$('#photo-background').dataset.artQuality==='low'?'Tentando recuperar uma capa oficial HD.':'Melhor fonte encontrada até agora; a nitidez depende da imagem original.'}</p>`:''}${state.photoAdjust&&state.backgroundURL?`<div class="photo-editor"><p class="section-note">Ajustes locais · a imagem não é enviada ao servidor</p><label for="photo-zoom">Zoom <output id="photo-zoom-value">${Math.round(state.photoZoom*100)}%</output></label><input type="range" id="photo-zoom" data-photo-parameter="photoZoom" min="1" max="2.5" step=".025" value="${state.photoZoom}" /><label for="photo-x">Posição horizontal</label><input type="range" id="photo-x" data-photo-parameter="photoX" min="-40" max="40" step="1" value="${state.photoX}"/><label for="photo-y">Posição vertical</label><input type="range" id="photo-y" data-photo-parameter="photoY" min="-40" max="40" step="1" value="${state.photoY}"/><button class="action-button" data-command="done-photo">Concluído</button></div>`:''}`;break;
 default:content.textContent='';
 }}
/** Keep the existing menu DOM and scroll position on a simple theme/experience
 * selection. Only the selected CSS classes and status text change. GNARLY 2
 * creates conditional controls, so its structural transitions still rerender.
 * Rebuilding all swatches on each tap used to force a full modal layout/paint.
 */
function refreshVisualSheetSelection(){
 const layer=state.sheet;
 if(!['theme','experience','reaction'].includes(layer))return false;
 const content=$('#sheet-content'),status=content?.querySelector('.visual-status small');
 if(!status)return false;
 const resolved=resolveVisual(state.theme,state.experience,state.reaction);
 if(layer==='theme'){
  const studio=!!content.querySelector('.gnarly2-studio');
  if(studio||state.theme==='GNARLY 2')return false;
  // The return-to-manual button is conditional for GNARLY modes.
  const previousButton=!!content.querySelector('[data-command="restore-theme"]');
  if(previousButton!==!!resolved.override)return false;
 }
 status.textContent='Tema: '+state.theme+' · Experiência: '+resolved.experienceName+' · '+state.reaction;
 const options=layer==='theme'?'[data-theme],[data-material-layer]':
  layer==='experience'?'[data-experience]':'[data-reaction]';
 for(const item of content.querySelectorAll(options)){
  let selected=false;
  if(item.hasAttribute('data-theme'))selected=item.dataset.theme===state.theme;
  else if(item.hasAttribute('data-material-layer'))selected=item.dataset.materialLayer===state.materialLayer;
  else if(item.hasAttribute('data-experience'))selected=item.dataset.experience===state.experience;
  else if(item.hasAttribute('data-reaction'))selected=item.dataset.reaction===state.reaction;
  item.classList.toggle('active',selected);
 }
 return true;
}
function renderSheet(){renderSheetCore();if(OMNIBOX_TABS.includes(state.sheet))$('#sheet-content').insertAdjacentHTML('afterbegin',omniboxTabs());refreshMixerRails();upgradeMediaArtwork();if(state.sheet==='search')syncSearchMore();if(state.sheet==='lyric-style'){updateLyricFontFilter();observeLyricFontCards()}}
function updateLyricFontFilter(){
 const panel=$('#sheet-content .lyric-style-panel');if(!panel)return;
 const q=(panel.querySelector('#lyric-font-search')?.value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 let count=0;
 for(const card of panel.querySelectorAll('[data-lyric-style]')){
  const label=(card.dataset.fontLabel||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const show=(lyricGroup==='all'||card.dataset.fontCategory===lyricGroup||card.dataset.fontCategory==='original'&&lyricGroup==='clean')
   &&(!q||label.includes(q));
  card.hidden=!show;if(show)count++;
 }
 for(const chip of panel.querySelectorAll('[data-font-group]'))chip.setAttribute('aria-pressed',String(chip.dataset.fontGroup===lyricGroup));
 const empty=panel.querySelector('.lyric-font-empty');if(empty)empty.hidden=count>0;
}
function observeLyricFontCards(){
 fontPreviewObserver?.disconnect();fontPreviewObserver=null;
 const root=$('#sheet-content'),cards=root?.querySelectorAll('[data-lazy-typeface]')||[];
 // Only fetch fonts close to the viewport, never forty families during startup.
 if(typeof IntersectionObserver!=='function')return;
 fontPreviewObserver=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   const card=entry.target;void loadLyricTypeface(card.dataset.lazyTypeface);
   fontPreviewObserver?.unobserve(card);
  }
 },{root,rootMargin:'100px 0px',threshold:0});
 cards.forEach(card=>fontPreviewObserver.observe(card));
}
function applyChosenLyricFont(id,scope=lyricScope){
 if(!state.current||scope==='artist'&&!artistKey(state.current))scope='global';
 const style=resolveLyricStyle(id);
 lyricFonts.set(style.id,scope,state.current);
 state.lyricStyle=style.id;
 applyLyricStyle(app,style.id);
 void loadLyricTypeface(designFont(style.id));
 refreshLyricArtwork();
 const picker=$('#sheet-content .lyric-style-panel');
 if(picker){
  for(const b of picker.querySelectorAll('[data-lyric-style]')){
   b.setAttribute('aria-pressed',String(b.dataset.lyricStyle===style.id));
   const mark=b.querySelector('.lyric-font-selection');if(mark)mark.textContent=b.dataset.lyricStyle===style.id?'✓':'';
  }
  const sample=picker.querySelector('#lyric-live-specimen');
  if(sample){
   const currentText=sample.dataset.sample||'TUA VOZ ME LEVA',info=findFont(designFont(style.id));
   sample.style.fontFamily=info?info.fontFamily+','+info.fallback:'var(--gnarly-lyric-font)';
   sample.innerHTML=renderLyricArtwork(currentText,style.id,{lineId:7,active:true,preview:true});
  }
  const title=picker.querySelector('.lyric-type-preview small');if(title)title.textContent='PRÉVIA AO VIVO · '+style.name;
  const help=picker.querySelector('.lyric-font-scope-description');if(help)help.textContent=scope==='song'?'Fonte salva exclusivamente para esta música.':scope==='artist'?'Fonte salva para este artista.':'Fonte padrão salva para músicas sem preferência própria.';
 }
}

function resolveTracks(context){if(context==='playlist')return playlistStore.tracks(selectedPlaylist);return ({search:state.searchResults,library:state.tracks,queue:state.queue,favorites:state.favorites,history:state.history})[context]||[]}
function handleCommand(command){switch(command){
 case 'queue-play':
   if(!state.current&&state.queue.length)selectTrack(state.queue[0],true,{fromQueue:true});
   else if(state.current&&audio.paused&&!audio.ended)void play();
   else if(state.queue.length)selectTrack(state.queue[0],true,{fromQueue:true});
   else if(state.current)void next();
   else toast('Escolha uma música na Busca para começar.');
   break;
  case 'queue-shuffle':
   if(state.queue.length<2)break;
   state.queue=shuffleUpcoming(state.queue);
   queueAudioWarmup.cancel();prepareUpcomingAudio();updatePlayer();
   if(state.sheet==='queue')renderSheet();
   toast('Próximas músicas em ordem aleatória.');
   break;
  case 'smart-refresh':
   if(!state.current){toast('Escolha uma música para atualizar o Mix.');break}
   invalidateSmartFill();state.queue=retainManualQueue(state.queue);
   void maybeFillSmartQueue({force:true});break;
 case 'taste-reset':listeningMemory.clear();recommendationsByMode.clear();toast('Aprendizado local reiniciado. Suas playlists e favoritos foram preservados.');renderActiveSurfaces();break;
 case 'playlist-add-current':if(!state.current){toast('Escolha uma faixa primeiro.');break}if(playlistStore.add(selectedPlaylist,state.current)){toast('Salvo em '+selectedPlaylist);if(state.sheet==='queue'||state.sheet==='playlists')renderSheet()}else toast('Faixa já salva ou não persistível.');break;
 case 'playlist-create':{const name=window.prompt('Nome da nova playlist (até 45 caracteres):');if(name===null)break;if(!playlistStore.create(name)){toast('Nome repetido ou limite de playlists atingido.');break}selectedPlaylist=name.trim().slice(0,45);setSetting('smartPlaylist',selectedPlaylist);if(state.sheet==='queue'||state.sheet==='playlists')renderSheet();break}
 case 'playlist-load':{const items=playlistStore.tracks(selectedPlaylist);const before=state.queue.length;state.queue=appendUnique(state.queue,items,state.current?.id);updatePlayer();prepareUpcomingAudio();if(state.sheet==='queue'||state.sheet==='playlists')renderSheet();toast((state.queue.length-before)+' adicionadas · '+selectedPlaylist);break}
 case 'playlist-delete':if(playlistStore.delete(selectedPlaylist)){selectedPlaylist='Meu Mix';setSetting('smartPlaylist',selectedPlaylist);if(state.sheet==='queue'||state.sheet==='playlists')renderSheet();toast('Playlist removida.')}else toast('A playlist Meu Mix é permanente.');break;
 case 'lyrics-sync-start':{
  if(!state.current||state.lyricsSynced)break;
  const pasted=$('#lyric-sync-text')?.value||'';
  const verses=state.plainLyrics.length?state.plainLyrics:
   pasted.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lyricWorkshop.start(state.current,verses)){
   toast('É preciso ter ao menos dois versos para sincronizar.');break;
  }
  state.lyricsAbort?.abort();state.lyricsLoading=false;
  if(!state.plainLyrics.length){
   state.plainLyrics=verses;state.lyricsStatus='Letra fornecida por você · marque os versos';
   state.lastLyric=-2;syncLyrics();
  }
  renderSheet();break;
 }
 case 'lyrics-sync-mark':{
  if(!lyricWorkshop.active)break;
  if(!lyricWorkshop.mark(audio.currentTime||0)){toast('Aguarde a próxima linha para marcar um tempo maior.');break}
  if(lyricWorkshop.next)renderSheet();
  else if(!finishWorkshop())renderSheet();
  break;
 }
 case 'lyrics-sync-finish':if(!finishWorkshop())toast('Marque todos os versos antes de salvar.');break;
 case 'lyrics-sync-undo':lyricWorkshop.undo();renderSheet();break;
 case 'lyrics-sync-cancel':lyricWorkshop.clear();renderSheet();break;
 case 'lyrics-sync-export':{
  if(!['tap-sync','manual'].includes(state.lyricsSource)||!state.lyrics.length)break;
  const content=serializeManualLRC(state.lyrics);
  if(!content)break;
  const blob=new Blob([content],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='gnarly-'+String(state.current?.id||'letra').replace(/[^a-z0-9_-]/gi,'-').slice(0,60)+'.lrc';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2500);break;
 }
 case 'import':$('#audio-import').click();break;case 'load-lrc':$('#lrc-import').click();break;case 'retry-lyrics':if(state.current)void loadAutoLyrics(state.current);break;case 'lyrics-ai':if(state.current&&!state.lyricsAIWorking)$('#lyrics-ai-import').click();break;case 'load-background':$('#background-import').click();break;case 'use-photo':if(state.backgroundURL){state.backgroundMode='custom';setSetting('backgroundMode','custom');applyBackground();renderActiveSurfaces()}break;case 'adjust-photo':state.photoAdjust=true;renderActiveSurfaces();break;case 'done-photo':state.photoAdjust=false;renderActiveSurfaces();break;case 'show-visual':state.backgroundMode='visual';setSetting('backgroundMode','visual');applyBackground();closeSheet();break;case 'show-cover':if(!state.current?.artwork){toast('Selecione uma música com capa primeiro.');break}state.backgroundMode='cover';setSetting('backgroundMode','cover');applyBackground();closeSheet();break;case 'remove-background':if(state.backgroundURL)URL.revokeObjectURL(state.backgroundURL);state.backgroundURL=null;state.photoAdjust=false;state.backgroundMode='visual';setSetting('backgroundMode','visual');applyBackground();toast('Tema animado restaurado');break;case 'clear-queue':clearNextDiscoveryStatus();state.queue.length=0;navigationRevision++;nextDiscovery=null;invalidateSmartFill();queueAudioWarmup.cancel();updatePlayer();renderActiveSurfaces();break;case 'play-youtube':if(state.current?.source==='youtube')openYouTubePlayer(state.current);break;case 'reset-audio':state.speed=1;state.reverb=0;state.bass=0;state.pitch=true;state.preset='ORIGINAL';commitSpeedMix();engine.setBass(0);engine.setReverb(0);for(const p of ['speed','bass','reverb','pitch','preset'])setSetting(p,p==='pitch'?'yes':p==='preset'?'ORIGINAL':p==='speed'?1:0);renderActiveSurfaces();break;case 'go-theme':openSheet('theme');break;case 'go-experience':openSheet('experience');break;case 'go-reaction':openSheet('reaction');break;case 'go-lyric-style':openSheet('lyric-style');break;case 'restore-theme':state.theme=restoredThemeAfterGnarly(state.previousTheme);setSetting('theme',state.theme);updateBadges();renderActiveSurfaces();break;case 'reset-theme-only':state.theme='ACID';setSetting('theme',state.theme);updateBadges();renderActiveSurfaces();break;case 'reset-experience-only':state.experience='original';setSetting('experience',state.experience);updateBadges();renderActiveSurfaces();break;case 'reset-reaction-only':state.reaction='FLUIDO';setSetting('reaction',state.reaction);updateBadges();renderActiveSurfaces();break;case 'reset-visual':state.theme='ACID';state.experience='original';state.reaction='FLUIDO';state.materialLayer='none';for(const k of ['theme','experience','reaction','materialLayer'])setSetting(k,state[k]);updateBadges();renderActiveSurfaces();break;case 'open-stem-player':closeSheet();applyPlayerSurfaceMode('stem');break;case 'go-stems':state.musicTab='stems';openSheet('controls');void refreshCloudStemAvailability();break;case 'go-speed-pitch':state.musicTab='speedPitch';openSheet('controls');break;case 'auto-demucs':void startDemucs();break;case 'cancel-stems':state.demucsAbort?.abort();state.stemStatus='Cancelamento solicitado; o provedor pode continuar consumindo a cota.';renderActiveSurfaces();break;case 'load-stems':if(!state.current){toast('Selecione uma música antes de importar Stems.');break}$('#stems-import').click();break;case 'reset-stems':stems.applyPreset('original');renderActiveSurfaces();break;case 'clear-stems':stems.clear();state.stemModel='';state.stemStatus='Mixer desativado. Voltamos ao áudio original.';renderActiveSurfaces();break;case 'go-controls':state.musicTab='speedPitch';openSheet('controls');break;case 'go-performance':openSheet('performance');break;case 'go-library':openSheet('library');break;case 'download-current':if(state.current)void downloadOfflineTrack(state.current);else toast('Selecione uma faixa antes de baixar');break;case 'go-playlists':openSheet('playlists');break;case 'go-favorites':openSheet('favorites');break;case 'go-queue':openSheet('queue');break;case 'karaoke-mic':void karaokeStage.toggleMic();break;case 'karaoke-expand':karaokeStage.open($('#karaoke-expand-button'));closeSheet();break;case 'karaoke-record':void toggleMicRecording();break;case 'karaoke-share-score':void shareKaraokeScore();break;case 'go-karaoke':openSheet('karaoke');karaokeStage.updateScore();break;case 'go-display':openSheet('display');break;
 case 'cover-presentation-auto':case 'cover-presentation-editorial':case 'cover-presentation-fill':{
  const chosen=command.slice('cover-presentation-'.length);
  if(!WALLPAPER_MODES.includes(chosen))break;
  // Old tabs cannot reactivate editorial/composited cover modes.
  state.coverPresentation='fill';setSetting('coverPresentation','fill');
  renderSheet();break;
 }
 case 'copy-art-diagnostics':{
  const report=JSON.stringify(window.gnarlyArtworkDiagnostics(),null,2);
  if(!navigator.clipboard?.writeText){toast('Cópia indisponível neste navegador.');break}
  void navigator.clipboard.writeText(report).then(
   ()=>toast('Diagnóstico da capa copiado — sem títulos ou URLs.'),
   ()=>toast('Não foi possível copiar o diagnóstico.'));
  break;
 }
 case 'go-tdr':openSheet('tdr');break;
 case 'tdr-refresh':refreshTdrPanel();break;
 case 'tdr-copy':{
  const report=JSON.stringify(tdr.snapshot(),null,2);
  if(!navigator.clipboard?.writeText){toast('Cópia indisponível neste navegador.');break}
  void navigator.clipboard.writeText(report).then(
   ()=>toast('Relatório TDR copiado — sem nomes nem IDs de músicas.'),
   ()=>toast('Não foi possível copiar. Verifique a permissão do navegador.'));
  break;
 }case 'toggle-fullscreen':closeSheet();void fullscreen.toggle();break;case 'go-install':openSheet('install');break;case 'close-display':closeSheet();break;case 'hide-display-panels':displayStore.setGroup(['search','presets','controls','header','player','lyrics','export','performance'],false);applyPanelVisibility();renderActiveSurfaces();break;case 'apply-theme':closeSheet();break}}
let lastVisualSyncAt=0;
function syncVisual(now=performance.now()){
 // Keep experimental playback isolated from high-cadence visual work.
 if(audioV2Lab){visual.setPlaybackActive(false);setTimeout(()=>syncVisual(performance.now()),250);return}
 // A hidden tab or an opaque photo must not keep analyzing audio / sampling
 // spectrum at the monitor's 60–144Hz refresh rate. The audio player and
 // karaoke clocks remain independent of this decorative visual loop.
 if(document.hidden||visual.paused){
  visual.setPlaybackActive(false);
  setTimeout(()=>syncVisual(performance.now()),document.hidden?1000:400);
  return;
 }
 const cadence=state.playing&&visual.workload()==='classic'?1000/60:
  state.playing?1000/30:1000/20;
 if(lastVisualSyncAt&&now-lastVisualSyncAt<cadence){
  requestAnimationFrame(syncVisual);
  return;
 }
 lastVisualSyncAt=now;
 const official=state.audioState==='official'&&officialTrackId===state.current?.id;
 visual.setSong(audio.currentTime||0,state.current?.source!=='preview'?activeTimeline().duration:state.current?.duration||0,state.artworkHue);
 const pulse=pads.getPulse(),active=!document.hidden&&(
  (state.playing&&state.audioState==='playing'&&!audio.paused&&audio.readyState>=3)||
  pads.running||pulse>.009);
 // Loading and failed YouTube sessions must not render the full-resolution
 // shader at 60fps. Restore premium cadence as soon as audio is playing.
 visual.setPlaybackActive(active);
 let signal=active?engine.sampleSpectrum():{bass:0,mid:0,treble:0,beat:0,energy:0};
 // Ambient-only procedural motion, never an audio/beat measurement from YouTube.
 if(official&&!document.hidden&&state.reaction!=='DESLIGADO'){
  const t=performance.now()/1000,envelope=.11+.035*Math.sin(t*.45);
  signal={bass:envelope*.65,mid:envelope*.54,treble:envelope*.26,beat:0,energy:envelope};
 }
 if(pulse>.009){signal.beat=Math.max(signal.beat,pulse);signal.energy=Math.max(signal.energy,pulse*.72);signal.bass=Math.max(signal.bass,pulse*.48)}
 visual.setSpectrum(signal);requestAnimationFrame(syncVisual);
}requestAnimationFrame(syncVisual);
$('#audio-import').addEventListener('change',e=>{importAudio(e.target.files||[]);e.target.value='' });
$('#dj-midi-import').addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';if(file)void analyzeMidi(file)});
$('#lyrics-ai-import').addEventListener('change',e=>{
 const file=e.target.files?.[0];e.target.value='';if(file)void transcribeOwnLyrics(file);
});
$('#lrc-import').addEventListener('change',async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 const track=state.current,selection=playbackSelection;if(!track)return;
 const text=await file.text();
 if(state.current!==track||playbackSelection!==selection)return;
 const lines=parseLRC(text).slice(0,280);
 if(lines.length>=2){
  lyricWorkshop.clear();
  state.lyricsAbort?.abort();lyricsAIController?.abort();
  lyricWorkshop.save(track,lines);
  applyLyricResult({lines,plainLines:lines.map(x=>x.text),synced:true,
   source:'manual',status:'Letra .lrc sincronizada e salva neste dispositivo'});
  state.lyricsLoading=false;toast(lines.length+' linhas sincronizadas importadas');
 }else{
  const plain=text.slice(0,24000).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,280);
  if(plain.length<2){toast('Arquivo sem linhas de letra válidas.');return}
  state.lyricsAbort?.abort();lyricsAIController?.abort();lyricWorkshop.clear();
  applyLyricResult({lines:[],plainLines:plain,synced:false,source:'user-text',
   status:'Texto importado · use Sincronizar ao vivo para marcar os tempos'});
  state.lyricsLoading=false;
 }
});
$('#stems-import').addEventListener('change',async e=>{
 const files=[...(e.target.files||[])];e.target.value='';if(!files.length)return;
 const current=state.current;if(!current)return toast('Escolha uma música primeiro');
 if(state.demucsBusy||state.audioState==='official')return;
 state.stemStatus='Carregando fontes Stems…';if(isModuleOpen('controls'))renderModule('controls');
 try{const loaded=await stems.load(files);if(state.current!==current)return;
  if(!loaded)throw Error('Não foi possível iniciar as quatro fontes. Áudio original preservado.');
  state.stemStatus='Quatro fontes reais conectadas ao mixer GNARLY.';toast('Stems prontos: voz, bateria, baixo e outros.');
 }catch(err){if(state.current!==current)return;state.stemStatus=err.message;toast(err.message)}
 refreshStemSurface();if(isModuleOpen('controls'))renderModule('controls')
});
$('#background-import').addEventListener('change',e=>{const file=e.target.files?.[0];if(!file||!file.type.startsWith('image/'))return;if(state.backgroundURL)URL.revokeObjectURL(state.backgroundURL);state.backgroundURL=URL.createObjectURL(file);state.photoAdjust=false;state.backgroundMode='custom';setSetting('backgroundMode','custom');applyBackground();if(state.sheet==='background')closeSheet();toast('Foto de fundo aplicada');e.target.value=''});
$('#quick-playlist-button').addEventListener('click',openQuickPlaylist);
$('#quick-playlist-popover').addEventListener('click',event=>{
 const button=event.target.closest('[data-quick-playlist]');
 if(!button)return;
 if(button.dataset.quickPlaylist==='close'){closeQuickPlaylist();return}
 if(button.dataset.quickPlaylist==='add')saveQuickPlaylist(button.dataset.playlistName);
});
$('#quick-playlist-popover').addEventListener('submit',event=>{
 if(event.target.id!=='quick-playlist-create')return;
 event.preventDefault();
 const name=$('#quick-playlist-name').value.trim();
 if(!name){toast('Dê um nome à nova playlist.');return}
 saveQuickPlaylist(name,{create:true});
});
document.addEventListener('pointerdown',event=>{
 const menu=$('#quick-playlist-popover');
 if(!menu.hidden&&!menu.contains(event.target)&&!$('#quick-playlist-button').contains(event.target))
  closeQuickPlaylist();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!$('#quick-playlist-popover').hidden){
  closeQuickPlaylist();$('#quick-playlist-button').focus({preventScroll:true});
 }
});
$('#ipod-menu-button').addEventListener('click',()=>{
 if($('#player-surface-menu').hidden)openPlayerSurfaceMenu();
 else closePlayerSurfaceMenu(true);
});
$('#ipod-previous-button').addEventListener('click',()=>previous());
$('#ipod-next-button').addEventListener('click',()=>void next());
for(const id of ['ipod-play-button','ipod-center-button']){
 $('#'+id).addEventListener('click',toggleFirstPlay);
}
$('#cover-button').addEventListener('click',()=>{closePlayerSurfaceMenu();if(!state.current)openSheet('search');else openSheet('background')});
$('#player-surface-button').addEventListener('click',()=>{
 if($('#player-surface-menu').hidden)openPlayerSurfaceMenu();
 else closePlayerSurfaceMenu(true);
});
$('#player-surface-menu').addEventListener('click',e=>{
 const action=e.target.closest('[data-player-surface-action]');
 if(action){
  if(action.dataset.playerSurfaceAction==='official-player'){
   closePlayerSurfaceMenu();
   if(state.current?.source==='youtube')openYouTubePlayer(state.current);
  }else if(action.dataset.playerSurfaceAction==='customize-ipod'){
   action.disabled=true;
   void ensureIPodHardware().then(studio=>{closePlayerSurfaceMenu();studio.open()}).catch(()=>{
    action.disabled=false;
    let status=$('#ipod-studio-load-error');
    if(!status){status=document.createElement('p');status.id='ipod-studio-load-error';status.setAttribute('role','status');$('#player-surface-menu').append(status)}
    status.textContent='Não foi possível abrir a personalização. Confira sua conexão e tente novamente.';
   });
  }else if(action.dataset.playerSurfaceAction==='reset-ipod-skin'){
   void ipodSkinStore.remove().then(()=>{
    setIPodSkin(null);if(ipodHardwarePromise)void ipodHardwarePromise.then(studio=>studio.store.reset());closePlayerSurfaceMenu();toast('Carcaça padrão do iPod restaurada.');
   }).catch(error=>toast('Não foi possível remover a arte: '+(error?.message||'')));
  }
  return;
 }
 const button=e.target.closest('[data-player-surface]');
 if(!button)return;
 applyPlayerSurfaceMode(button.dataset.playerSurface);
 closePlayerSurfaceMenu(true);
});
$('#player-surface-menu').addEventListener('keydown',e=>{
 if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
 e.preventDefault();
 const items=[...e.currentTarget.querySelectorAll('button')];
 const ix=items.indexOf(document.activeElement),step=e.key==='ArrowDown'?1:-1;
 items[(ix+step+items.length)%items.length]?.focus();
});
document.addEventListener('pointerdown',e=>{
 const menu=$('#player-surface-menu');
 if(!menu.hidden&&!menu.contains(e.target)&&!$('#player-surface-button').contains(e.target)&&!$('#ipod-menu-button').contains(e.target)){
  closePlayerSurfaceMenu();
 }
});

$('#add-button').addEventListener('click',()=>$('#audio-import').click());
$('#library-button').addEventListener('click',()=>openSheet('library'));
$('#favorite-button').addEventListener('click',toggleFavorite);
$('#controls-button').addEventListener('click',()=>openSheet('controls'));
// Tap: instantly cycle. Swipe down, desktop right-click or Shift+Enter:
// open the curated selector without Safari long-touch text selection.
const QUICK_THEMES=[...CLASSIC_THEMES,...NATIVE_COLOR_THEMES,...CREATIVE_COLOR_THEMES,...MATERIAL_THEMES,...GNARLY_MODES];
const QUICK_EXPERIENCES=EXPERIENCES.map(x=>x.id);
// While GNARLY 2 is active, selecting other colors/materials edits its anchor
// rather than silently leaving the procedural universe.
function selectVisualTheme(next,{quickCycle=false}={}){
 if(!PALETTES[next])return;
 // The manual picker keeps GNARLY's authored geometry and only updates its
 // reference palette. The one-tap palette shortcut MUST instead switch to
 // the next actual theme, including the boundary GNARLY ORGANISM → ACID.
 if(!quickCycle&&GNARLY_MODES.includes(state.theme)&&!GNARLY_MODES.includes(next)){
  if(state.theme==='GNARLY 2'&&MATERIAL_THEMES.includes(next)){
   state.gnarly2Material=next;state.gnarly2LockMaterial=true;
   setSetting('gnarly2Material',next);setSetting('gnarly2LockMaterial','yes');
  }else{
   state.previousTheme=next;setSetting('previousTheme',next);
   // Manual reference must recolor GNARLY 2 too, without freezing its
   // five evolving stages or replacing its album-first identity.
   state.gnarlyAccentEnabled=true;setSetting('gnarlyAccentEnabled','yes');
  }
 }else{
  if(!GNARLY_MODES.includes(state.theme)&&GNARLY_MODES.includes(next)){
   state.previousTheme=state.theme;setSetting('previousTheme',state.previousTheme);
  }
  state.theme=next;setSetting('theme',next);
 }
 // Selecting a palette must affect the actual animated background, not only
 // the interface. Preserve custom user photos unless removed explicitly.
 if(state.backgroundMode==='cover'){
  state.backgroundMode='visual';setSetting('backgroundMode','visual');
  applyBackground(); // Unpauses the GPU shader previously frozen by cover.
 }
 updateBadges();renderActiveSurfaces();
}
function configureGnarly2Lock(id){
 const map={colors:['gnarly2LockColors','colors'],material:['gnarly2LockMaterial','material'],
  experience:['gnarly2LockExperience','experience']};
 const field=map[id]?.[0];if(!field)return;
 state[field]=!state[field];setSetting(field,state[field]?'yes':'no');
 updateBadges();renderActiveSurfaces();
}
const QUICK_LYRIC_STYLES=['original','art-magazine-cutout','art-xerox-ransom','art-glitch-zine','art-chrome-surge','studio-vogue-editorial','studio-concrete-poster','art-y2k-warp','studio-neon-serif','art-stereo-echo'];
bindQuickCreative($('#theme-button'),{
 cycle:()=>{
  // Never substitute previousTheme here: that pins the shortcut forever at
  // the first GNARLY mode after the final material theme.
  const next=cycleValue(QUICK_THEMES,state.theme);
  selectVisualTheme(next,{quickCycle:true});
 },
 expand:()=>openSheet('theme')
});
bindQuickCreative($('#experience-button'),{
 cycle:()=>{
  state.experience=cycleValue(QUICK_EXPERIENCES,state.experience);
  setSetting('experience',state.experience);updateBadges();renderActiveSurfaces();
 },
 expand:()=>openSheet('experience')
});
bindQuickCreative($('#lyric-style-button'),{
 cycle:()=>{
  // Recover the compact lyrics with one tap after a downward swipe.
  if(!displayStore.isVisible('lyrics')){
   displayStore.set('lyrics',true);applyPanelVisibility();
   return;
  }
  const next=cycleValue(QUICK_LYRIC_STYLES,state.lyricStyle);
  applyChosenLyricFont(next);
 },
 // ↓ hides lyrics without stopping karaoke capture or losing LRC state.
 swipeDown:()=>{
  if(displayStore.isVisible('lyrics')){
   displayStore.set('lyrics',false);applyPanelVisibility();
  }
 },
 // ↑ restores hidden lyrics, otherwise opens the existing font catalog.
 swipeUp:()=>{
  if(!displayStore.isVisible('lyrics')){
   displayStore.set('lyrics',true);applyPanelVisibility();
  }else openSheet('lyric-style');
 },
 expand:()=>openSheet('lyric-style')
});
$('#background-button').addEventListener('click',()=>openSheet('background'));
attachEyeGestures($('#search-toggle'),{
 tap:()=>{iconsCollapsed=!iconsCollapsed;syncEyeBar()},
 swipeHorizontal:direction=>{
  const collapse=direction==='left';
  if(iconsCollapsed!==collapse){iconsCollapsed=collapse;syncEyeBar();}
 },
 swipeVertical:direction=>{
  if(direction==='up'&&state.sheet==='display')closeSheet();
  else if(state.sheet!=='display')openSheet('display');
 },
 context:()=>openSheet('display')
});
syncEyeBar();
applyResponsiveLayout();
$('#omnibox-toggle').addEventListener('click',()=>state.sheet==='search'?closeSheet():openSheet('search'));
$('#more-button').addEventListener('click',()=>openSheet('more'));
$('#fullscreen-button').addEventListener('click',()=>{void fullscreen.toggle()});
// Fullscreen within karaoke is handled by KaraokeStage.click, alongside pause/mic/Aa.
$('#sheet-content').addEventListener('error',e=>{
 const image=e.target;if(image?.tagName!=='IMG'||!image.matches('[data-original-art]'))return;
 const original=image.dataset.originalArt,previous=image.getAttribute('src');
 image.dataset.originalArt='';
 image.src=previous!==original?original:icon;
},true);
let artworkViewportTimer=null;
window.addEventListener('resize',()=>{
 clearTimeout(artworkViewportTimer);
 artworkViewportTimer=setTimeout(()=>{applyResponsiveLayout();fitCompactLyric();lastCoverArt='';lastSurfaceArt='';lastBackgroundArt='';updatePlayer();},350);
});
$('#performance-button').addEventListener('click',()=>{if(state.sheet)closeSheet();toggleModule('performance')});
$('#music-toggle-button').addEventListener('click',toggleMusicShortcut);
$('#share-button').addEventListener('click',()=>{if(state.sheet)closeSheet();toggleModule('export')});
$('#module-dock').addEventListener('click',e=>{const handle=e.target.closest('[data-module-toggle]');if(handle){if(state.sheet)closeSheet();toggleModule(handle.dataset.moduleToggle)}});
async function toggleMicRecording(){
 closeAudioV2Lab(true);
 if(karaokeStage.mic.recording){karaokeStage.mic.stopRecording();return}
 if(!karaokeStage.isCaptureVisible()){karaokeStage.open($('#record-button'));if(state.sheet)closeSheet()}
 if(!karaokeStage.mic.active)await karaokeStage.toggleMic();
 if(karaokeStage.mic.active&&!karaokeStage.mic.beginRecording())toast('Este navegador não permite gravar a voz.');
}
$('#record-button').addEventListener('click',()=>void toggleMicRecording());
$('#karaoke-expand-button').addEventListener('click',e=>{closeAudioV2Lab(true);karaokeStage.open(e.currentTarget);if(state.sheet)closeSheet()});
$('#play-button').addEventListener('click',toggleFirstPlay);
$('#youtube-close').addEventListener('click',closeYouTubePlayer);
$('#youtube-optin-button').addEventListener('click',()=>{if(state.current&&canUseOfficial(state.current,{offline:!!offlineAudio(state.current.id)}))openYouTubePlayer(state.current)});
$('#youtube-native-retry').addEventListener('click',()=>void tryNativeFromOfficial());
$('#youtube-next').addEventListener('click',()=>void next());
$('#youtube-previous').addEventListener('click',previous);
$('#youtube-player-dialog').addEventListener('click',e=>{if(e.target.id==='youtube-player-dialog')closeYouTubePlayer()});
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>applyPreset(b.dataset.preset)));
$('#next-button').addEventListener('click',next);
$('#previous-button').addEventListener('click',previous);
$('#seek-slider').addEventListener('change',e=>{if(v2Snapshot()){delete e.target.dataset.v2Seeking;audioV2Lab.seek(activeTimeline().duration*Number(e.target.value)/1000)}});
$('#seek-slider').addEventListener('input',e=>{if(v2Snapshot()){e.target.dataset.v2Seeking='yes';return}if(activeTimeline().duration)audio.currentTime=activeTimeline().duration*Number(e.target.value)/1000;updateProgress()});
$('#close-sheet').addEventListener('click',closeSheet);$('#panel-backdrop').addEventListener('click',closeSheet);
for(const el of document.querySelectorAll('[data-drawer]'))el.addEventListener('click',()=>openSheet(el.dataset.drawer));
for(const host of [$('#sheet-content'),$('#module-dock')])host.addEventListener('pointerdown',e=>{const pad=e.target.closest('[data-dj-pad]');if(!pad||!isModuleOpen('performance')||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();void pads.trigger(Number(pad.dataset.djPad));},{passive:false});
for(const host of [$('#sheet-content'),$('#module-dock')])host.addEventListener('change',e=>{if(e.target.hasAttribute('data-dj-output'))pads.setOutput(e.target.value)});
$('#sheet-content').addEventListener('submit',e=>{if(e.target.id==='search-form'){e.preventDefault();void runSearch($('#search-term').value)}});
$('#sheet-content').addEventListener('keydown',e=>{
 const input=e.target.id==='search-term',button=e.target.closest?.('[data-search-suggest]');
 if(!input&&!button)return;
 const choices=[...($('#search-suggestions')?.querySelectorAll('[data-search-suggest]')||[])];
 if(e.key==='Escape'&&button){
  e.preventDefault();$('#search-term')?.focus();return;
 }
 if((e.key==='ArrowDown'||e.key==='ArrowUp')&&choices.length){
  e.preventDefault();
  const index=button?choices.indexOf(button):-1;
  const next=e.key==='ArrowDown'?(index+1)%choices.length:
   index<=0?-1:index-1;
  if(next<0)$('#search-term')?.focus();else choices[next].focus();
 }
});
function handlePanelClick(e){const target=e.target.closest('button,[data-lyric-time]');if(!target)return;if(target.hasAttribute('data-guardian-v2-pair')){void pairGuardian().then(()=>{toast('Guardian conectado.');scheduleGuardianV2()}).catch(e=>toast(e.message));return}if(target.hasAttribute('data-audio-v2-open')){void openAudioV2Experiment();return}if(target.dataset.djPad!==undefined){if(e.detail===0)void pads.trigger(Number(target.dataset.djPad));return}if(target.dataset.djCommand){const c=target.dataset.djCommand;if(c==='loop')void pads.startLoop().catch(()=>toast('Não foi possível iniciar o áudio do loop.'));if(c==='record')void pads.setRecording(!pads.recording).catch(()=>toast('Não foi possível iniciar a gravação.'));if(c==='clear')pads.clearPattern();if(c==='refresh')void pads.prepareSong(state.current,{force:true});if(c==='midi')void pads.connectMIDI().then(ok=>{renderModule('performance');toast(ok?'Controlador MIDI conectado aos pads.':'Controlador MIDI indisponível. Os pads funcionam sem ele.')});if(c==='analyze-midi'){if(state.current?.source==='local'&&state.current.file)void analyzeMidi(state.current.file);else $('#dj-midi-import').click()}if(c==='cancel-midi'){invalidateMidiAnalysis();renderModule('performance')}if(c==='save-midi')exportEstimatedMidi();if(c==='map-midi'){const count=pads.applyNotePattern(midiAnalysis.notes);toast(count?`${count} passos da transcrição mapeados para pads. Toque Loop para ouvir os recortes.`:'Nenhuma nota válida para mapear.');renderModule('performance')}return}if(target.dataset.searchSuggest!==undefined){
  const query=target.dataset.searchSuggest;
  if(query) {const box=$('#search-term');if(box)box.value=query;void runSearch(query)}
  return;
 }if(target.id==='search-more'){void loadMoreSearchResults(true);return}if(target.dataset.omniboxTab){openSheet(target.dataset.omniboxTab);return}if(target.dataset.playerSize){displayStore.setSize(target.dataset.playerSize);applyPanelVisibility();renderActiveSurfaces();return}if(target.dataset.playerMaterial){displayStore.setMaterial(target.dataset.playerMaterial);applyPanelVisibility();renderActiveSurfaces();return}if(target.dataset.layout){displayStore.apply(target.dataset.layout);applyPanelVisibility();renderActiveSurfaces();return}if(target.dataset.layoutGroup){displayStore.setGroup(['presets','controls'],target.dataset.layoutGroup==='all');applyPanelVisibility();renderActiveSurfaces();return}if(target.dataset.exportStyle){state.exportStyle=target.dataset.exportStyle;renderActiveSurfaces();return}if(target.dataset.exportFormat){void openShareStudio(target.dataset.exportFormat,target);return}if(target.dataset.lyricTime){if(v2Snapshot())audioV2Lab.seek(Number(target.dataset.lyricTime));else audio.currentTime=Number(target.dataset.lyricTime);return}if(target.dataset.command){handleCommand(target.dataset.command);return}if(target.dataset.visualTab){openSheet(target.dataset.visualTab);return}if(target.dataset.lyricScope){if(!['song','artist','global'].includes(target.dataset.lyricScope))return;lyricScope=target.dataset.lyricScope;renderSheet();return}
 if(target.dataset.fontGroup){lyricGroup=target.dataset.fontGroup;updateLyricFontFilter();return}
 if(target.hasAttribute('data-lyric-reset')){const result=lyricFonts.clear(lyricScope,state.current);state.lyricStyle=result.style;applyLyricStyle(app,result.style);void loadLyricTypeface(designFont(result.style));refreshLyricArtwork();renderSheet();return}
 if(target.hasAttribute('data-lyric-next')){const styles=allLyricStyles();const index=styles.findIndex(x=>x.id===state.lyricStyle);applyChosenLyricFont(styles[(index+1)%styles.length].id);return}
 if(target.dataset.lyricStyle){applyChosenLyricFont(target.dataset.lyricStyle);return}if(target.dataset.experience){state.experience=target.dataset.experience;setSetting('experience',state.experience);updateBadges();renderActiveSurfaces();return}
 if(target.dataset.materialLayer){
  state.materialLayer=MATERIAL_THEMES.includes(target.dataset.materialLayer)?target.dataset.materialLayer:'none';
  setSetting('materialLayer',state.materialLayer);updateBadges();renderActiveSurfaces();
  return;
 }
 if(target.dataset.gnarly2Lock){configureGnarly2Lock(target.dataset.gnarly2Lock);return}
 if(target.dataset.gnarly2Material){
  const value=target.dataset.gnarly2Material;
  if(MATERIAL_THEMES.includes(value)){
   state.gnarly2Material=value;state.gnarly2LockMaterial=true;
   setSetting('gnarly2Material',value);setSetting('gnarly2LockMaterial','yes');
   updateBadges();renderActiveSurfaces();
  }
  return;
 }
 if(target.dataset.stemPreset){stems.applyPreset(target.dataset.stemPreset);renderActiveSurfaces();return}if(target.dataset.preset){applyPreset(target.dataset.preset);return}if(target.dataset.theme){selectVisualTheme(target.dataset.theme);return}if(target.dataset.reaction){state.reaction=target.dataset.reaction;setSetting('reaction',state.reaction);updateBadges();renderActiveSurfaces();return}if(target.dataset.smartMode){setSmartMode(target.dataset.smartMode);return}
 if(target.dataset.action){
  const context=target.dataset.context,list=resolveTracks(context),track=list[Number(target.dataset.index)];
  if(!track)return;
  const action=target.dataset.action;
  if(action==='download'){void downloadOfflineTrack(track);return}
  if(action==='offline-remove'){void deleteOfflineTrack(track);return}
  if(context==='queue'&&['remove','up','down'].includes(action)){
   if(action==='remove'){
    // Removing a suggested song is negative taste feedback; removing an
    // explicitly queued song is only queue management.
    if(track._gnarlyAutoMode)listeningMemory.record('skip',track);
    state.queue=removeTrack(state.queue,track.id);
   }
   else state.queue=moveTrack(state.queue,track.id,action==='up'?-1:1);
   queueAudioWarmup.cancel();prepareUpcomingAudio();updatePlayer();renderSheet();return;
  }
  if(action==='playlist-remove'){playlistStore.remove(selectedPlaylist,track.id);renderSheet();return}
  if(action==='playlist-add'){
   toast(playlistStore.add(selectedPlaylist,track)?'Salvo em '+selectedPlaylist:'Já está salvo ou não pode persistir este arquivo.');
   return;
  }
  if(action==='enqueue'){addToQueue(track);return}
  if(action==='play'){
   selectTrack(track,true,{fromQueue:context==='queue'});
   closeSheet();return;
  }
 }
}

function handlePanelInput(e){const el=e.target;if(v2Snapshot()&&(el.dataset.slider||el.id==='pitch-check')){const key=el.dataset.slider;if(['speed','bass','reverb'].includes(key)){audioV2Lab.setControls({[key]:Number(el.value)});const out=el.closest('.music-parameter')?.querySelector('output');if(out)out.textContent=mixerValue(key,Number(el.value));el.style.setProperty('--mix-fill',((Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))*100)+'%');return}if(el.id==='pitch-check'){audioV2Lab.setControls({pitch:el.checked});return}}if(el.id==='low-bandwidth-mode'){setSetting('lowBandwidth',el.checked?'yes':'no');if(lowBandwidthActive()){queueAudioWarmup.cancel();cancelNextOfflinePrefetch()}return}if(el.id==='lyric-font-search'){updateLyricFontFilter();return}if(el.id==='lyrics-ai-autofallback'){lyricsAIAutoSession=el.checked;if(el.checked&&state.current?.source==='local'&&state.current.file&&!state.lyricsSynced&&!state.lyricsAIWorking&&!lyricsAIOnce.has(state.current.id)){lyricsAIOnce.add(state.current.id);void transcribeOwnLyrics(state.current.file)}return}if(el.hasAttribute('data-dj-bpm')){pads.setBpm(el.value);return}if(el.dataset.photoParameter){const key=el.dataset.photoParameter;const v=Number(el.value);if(['photoZoom','photoX','photoY'].includes(key)&&Number.isFinite(v)){state[key]=v;setSetting(key,v);applyBackground();if(key==='photoZoom')$('#photo-zoom-value').textContent=Math.round(v*100)+'%'}return}if(el.dataset.panelToggle){displayStore.set(el.dataset.panelToggle,el.checked);applyPanelVisibility();renderActiveSurfaces();return}if(el.hasAttribute('data-zen-toggle')){displayStore.setZen(el.checked);applyPanelVisibility();renderActiveSurfaces();return}if(el.id==='search-term'){void runSearch(el.value,{live:true});return}if(el.dataset.stemLevel){const kind=el.dataset.stemLevel;stems.setLevel(kind,el.value);refreshStemSurface();const label=$(`#stem-${kind}-value`);if(label)label.textContent=`${Math.round(stems.levels[kind]*100)}%`;return}if(el.dataset.slider){const id=el.dataset.slider,v=Number(el.value);if(id==='speed'){state.speed=v;scheduleSpeedMix()}if(id==='reverb'){state.reverb=v;engine.setReverb(v)}if(id==='bass'){state.bass=v;engine.setBass(v)}if((id==='speed'||id==='reverb')&&state.preset!=='CUSTOM'){state.preset='CUSTOM';setSetting('preset','CUSTOM');updatePresetButtons()}if((id==='bass'||id==='reverb')&&audioEffectsRequested())void autoEnableStudioEffects();scheduleEffectSetting(id,v);const out=$(`#${id}-value`);if(out)out.textContent=mixerValue(id,v)}if(el.id==='pitch-check'){state.pitch=el.checked;commitSpeedMix();setSetting('pitch',state.pitch?'yes':'no');state.preset='CUSTOM';setSetting('preset','CUSTOM');updatePresetButtons()}}
for(const host of [$('#sheet-content'),$('#module-dock')]){host.addEventListener('click',handlePanelClick);host.addEventListener('input',handlePanelInput);
 host.addEventListener('change',e=>{if(v2Snapshot())return;const id=e.target?.dataset?.slider;if(e.target?.dataset?.slider==='speed')commitSpeedMix();if(['speed','bass','reverb'].includes(id))flushEffectSettings()})}
$('#sheet-content').addEventListener('change',e=>{if(!e.target.hasAttribute('data-smart-playlist'))return;const name=e.target.value;if(!playlistStore.names().includes(name))return;selectedPlaylist=name;setSetting('smartPlaylist',name);if(smartMode==='playlist'){invalidateSmartFill();state.queue=retainManualQueue(state.queue);void maybeFillSmartQueue({force:true})}renderSheet()});
// Live catalogue discovery: user taste only boosts actually matching recordings.
const SEARCH_PAGE_SIZE=20,PREVIEW_PAGE_SIZE=22;
let searchCounter=0,searchPaging=null,searchMoreObserver=null,searchDebounce=null,
 searchSuggestionDebounce=null;
let discoveryRemoteCache={items:[],savedAt:0};
function searchPreferenceContext(){
 return {favorites:state.favorites,history:state.history,queue:state.queue,memory:listeningMemory,originLimited:playbackCooldown.active()};
}
function searchInstantOptions(query){
 const saved=playlistStore.names().flatMap(name=>playlistStore.tracks(name)).slice(0,160);
 // Persisted exact matches and prefix matches are public catalogue metadata,
 // still filtered by the typed query before appearing as instant suggestions.
 const cache=omnibox.cachedMatches(query);
 return {...searchPreferenceContext(),offline:state.tracks,playlists:saved,
  cached:[...cache,...state.searchResults]};
}
/** Empty Omnibox is a discovery feed, not an empty-search error.
 * Render device-local choices synchronously, then blend actual catalogues
 * as they respond, without autoplay or changes to the smart queue.
 */
function refreshSearchDiscovery(page,{loading=false,failed=page.failed===true}={}){
 if(searchPaging!==page||page.revision!==searchCounter||state.searchTerm)return;
 const locals=searchInstantOptions('');
 state.searchResults=mixDiscoveryFeed({
  favorites:locals.favorites,history:locals.history,playlists:locals.playlists,
  offline:locals.offline,queue:locals.queue,remote:page.remote,
  previous:page.previous,current:state.current,memory:listeningMemory,max:36
 });
 const info=loading&&!state.searchResults.length?'Descobrindo músicas…':
  failed?'Catálogo indisponível. Mostrando suas músicas salvas.':'';
 state.searchError=info;
 displaySearch(state.searchResults,info);
}
async function fetchSearchDiscovery(page){
 if(searchPaging!==page||page.revision!==searchCounter||page.started)return;
 page.started=true;
 const valid=()=>searchPaging===page&&page.revision===searchCounter&&
  !page.controller.signal.aborted&&!state.searchTerm;
 const cached=Date.now()-discoveryRemoteCache.savedAt<900000&&discoveryRemoteCache.items.length;
 if(cached){
  page.remote=discoveryRemoteCache.items;
  page.finished=true;page.failed=false;
  refreshSearchDiscovery(page);
  return;
 }
 const queries=discoveryQueries({favorites:state.favorites,history:state.history,
  memory:listeningMemory}).slice(0,2); // One taste query plus one adjacent or broad exploration, serial.
 const batches=queries.map(()=>[]);
 const merge=()=>{
  const out=[];
  for(let i=0;i<16;i++)for(const batch of batches)if(batch[i])out.push(batch[i]);
  return out;
 };
 const refresh=()=>{
  if(!valid())return;
  const originals=merge();
  // Empty discovery is user-taste-first. Never fill the front page with
  // unrelated cached or Audius tracks merely because the provider is alive.
  page.remote=originals;
  refreshSearchDiscovery(page);
 };
 // Discovery must not wait for a YouTube *metadata* failure before showing
 // independent full songs: metadata can succeed while every audio URL is 429.
 const mainQuery=queries[0]||'music';
 // Run searches serially: the backend has a single expensive upstream
 // search slot. A parallel taste+exploration burst returned search_busy 503
 // and turned discovery into an apparently broken empty catalogue.
 for(const [i,query] of queries.entries()){
  if(!valid())return;
  try{
   const songs=await searchNativeBackend(query,{
    limit:14,signal:page.controller.signal
   });
   if(valid()){batches[i]=songs;refresh()}
  }catch(error){
   if(error?.name==='AbortError'||!valid())return;
   // Keep the first successful group when exploratory metadata is offline.
  }
 }
 // No extraction, audio prefetch, or anonymous provider audio requests here.
 if(!valid())return;
 // Previews are explicitly marked; they do not replace full tracks.
 if(!page.remote.length){
  try{
   const previews=await searchCatalog(queries[0]||'music',{limit:12,
    signal:page.controller.signal});
   if(valid())page.remote=previews;
  }catch{}
 }
 if(!valid())return;
 if(page.remote.length)discoveryRemoteCache={items:page.remote,savedAt:Date.now()};
 page.finished=true;page.failed=!page.remote.length;
 refreshSearchDiscovery(page,{failed:!page.remote.length});
}
/** Real query suggestions live above the track list; no rerender of
 * the active input, and no audio/video extraction while typing.
 */
function renderSearchSuggestions(page){
 const host=$('#search-suggestions');
 if(!host||state.sheet!=='search')return;
 const query=page?.query||'',recent=omnibox.recentQueries();
 const known=localMusicSuggestions(query,{
  favorites:state.favorites,history:state.history,
  playlists:playlistStore.names().flatMap(name=>playlistStore.tracks(name)).slice(0,80),
  max:6
 });
 const choices=mergeSearchSuggestions(query,{
  recent,local:known,remote:page?.remoteSuggestions||[],max:8
 });
 host.hidden=!choices.length;
 if(!choices.length){host.innerHTML='';host.dataset.signature='';return}
 const signature=choices.join('|');
 if(host.dataset.signature===signature)return;
 host.dataset.signature=signature;
 host.innerHTML='<span class="search-suggestions-title">'+
  (query?'Buscas sugeridas':'Pesquisas recentes')+'</span>'+
  '<div class="search-suggestions-list">'+choices.map(term=>
   '<button type="button" class="search-suggestion" data-search-suggest="'+safe(term)+
   '" aria-label="Pesquisar '+safe(term)+'"><span class="search-suggestion-icon" aria-hidden="true">'+
   svg('search')+'</span><span class="search-suggestion-text">'+safe(term)+
   '</span></button>').join('')+'</div>';
}
/** Optional lookup, short debounce, and cancellation for superseded typing. */
function scheduleMusicSuggestions(page,{live=false}={}){
 if(!page?.query||page.query.length<3)return;
 const valid=()=>searchPaging===page&&page.revision===searchCounter&&
  !page.controller.signal.aborted;
 page.suggestionsStarted=true;
 const perform=async()=>{
  if(!valid())return;
  try{
   page.remoteSuggestions=await fetchMusicSuggestions(page.query,{
    signal:page.controller.signal
   });
  }finally{
   if(valid()){
    page.suggestionsReady=true;
    renderSearchSuggestions(page);
    if(page.nativeFinished)void attemptSearchRepair(page);
   }
  }
 };
 if(live)searchSuggestionDebounce=setTimeout(()=>{
  searchSuggestionDebounce=null;void perform();
 },310);
 else void perform();
}
/** A native catalogue can autocorrect a typo while its browser filter still
 * rejects the result as not literally identical to the request. Ask once for
 * the strongly evidenced correction, never for guessed playback IDs.
 */
async function attemptSearchRepair(page){
 if(searchPaging!==page||page.revision!==searchCounter||
    page.repairStarted||page.nativeFailed||!page.nativeFinished||
    !page.readyFinished||!page.previewFinished||
    (page.suggestionsStarted&&!page.suggestionsReady)||
    page.controller.signal.aborted)return;
 const direct=curateOfficialSearch(page.query,{native:page.native,ready:page.ready});
 if(direct.songs.length&&direct.mode!=='related-songs')return;
 const known=[...page.local,...state.favorites,...state.history,
  ...playlistStore.names().flatMap(name=>playlistStore.tracks(name)).slice(0,100)];
 const proposed=credibleCorrection(page.query,page.remoteSuggestions)||
  suggestedKnownQuery(page.query,known);
 if(!proposed||normalKey(proposed)===normalKey(page.query))return;
 page.repairStarted=true;page.repairPending=true;page.correctedQuery=proposed;
 refreshLiveResults(page);
 try{
  const songs=await searchNativeBackend(proposed,{
   limit:14,signal:page.controller.signal});
  if(searchPaging===page&&!page.controller.signal.aborted)
   page.correctedNative=songs;
 }catch{/* Unavailable metadata cannot trigger repeated catalogue searches. */}
 finally{
  if(searchPaging===page&&!page.controller.signal.aborted){
   page.repairPending=false;refreshLiveResults(page);
  }
 }
}
function refreshLiveResults(page,info=''){
 if(searchPaging!==page||page.revision!==searchCounter)return;
 // The visible Omnibox is an official-song catalogue, NOT a public audio
 // aggregator. Audius and Jamendo belong only to invisible same-recording
 // recovery after the listener selects a song.
 const result=curateOfficialSearch(page.query,{
  native:page.native,ready:page.ready,
  // Avoid flashing short preview rows and replacing them seconds later with
  // full-catalogue results. Show previews only after native search settles.
  previews:page.nativeFinished?page.previews:[]
 });
 // Repaired-query results are validated against that known public spelling.
 // They keep their own canonical recording IDs: spelling never swaps audio.
 const repaired=page.correctedQuery?
  curateOfficialSearch(page.correctedQuery,{native:page.correctedNative||[]}).songs:[];
 const available=[...result.songs,...repaired];
 // For genuine lyric/description queries there is no literal title match.
 // Preserve the music provider's relevance order rather than letting an old
 // favorite swamp an unfamiliar but genuinely matched song.
 const providerRelated=result.mode==='related-songs'&&!repaired.length;
 state.searchResults=providerRelated?
  [...new Map([...page.local,...available].map(track=>[track.id,track])).values()].slice(0,8):
  rankRequestedSongFirst(
   personalizedRank(page.query,[...page.local,...available],searchPreferenceContext()),
   page.query,{offline:isOffline,taste:track=>searchTasteScore(track,searchPreferenceContext())}
  );
 const waiting=!page.readyFinished||!page.nativeFinished||!page.previewFinished||page.repairPending;
 const status=info||(repaired.length?
  'Busca aproximada · resultados para "'+page.correctedQuery+'".':
  !state.searchResults.length?(waiting?'Buscando músicas oficiais…':
  page.nativeFailed||page.previewFailed?'Catálogo temporariamente indisponível. Pressione Buscar para tentar novamente.':
  'Nenhuma música oficial correspondente. Tente outros termos.'):
  page.nativeFailed?'Busca online temporariamente limitada. Exibindo resultados disponíveis e prévias quando houver.':
  result.mode==='related-songs'?'Resultados aproximados do catálogo · confira a gravação antes de tocar.':
  result.mode==='apple-previews'?'Prévia de até 30 segundos; áudio completo não confirmado nesta busca.':'');
 state.searchError=status;
 displaySearch(state.searchResults,status);
 if(available.length)omnibox.cacheResults(page.query,available);
}
function stopSearchRequests(){
 if(searchDebounce!==null){clearTimeout(searchDebounce);searchDebounce=null}
 if(searchSuggestionDebounce!==null){
  clearTimeout(searchSuggestionDebounce);searchSuggestionDebounce=null;
 }
 searchPaging?.controller?.abort();
}
async function fetchLiveSearch(page){
 if(searchPaging!==page||page.revision!==searchCounter||page.started)return;
 page.started=true;
 const {query,controller}=page,size=query.length===1?8:SEARCH_PAGE_SIZE;
 const valid=()=>searchPaging===page&&page.revision===searchCounter&&!controller.signal.aborted;
 const ready=searchReadyAudio(query,{limit:24,signal:controller.signal}).then(songs=>{
  if(!valid())return [];
  page.ready=songs;refreshLiveResults(page);return songs;
 }).catch(()=>[]).finally(()=>{if(valid()){page.readyFinished=true;refreshLiveResults(page)}});
 const native=searchNativeBackend(query,{limit:size,signal:controller.signal}).then(songs=>{
  if(!valid())return [];
  page.native=songs;
  page.nativeOffset=songs.length;
  page.nativeMore=songs.length>=size&&page.nativeOffset<100;
  const repaired=reconcileCatalogCredits(songs,[omnibox.history,state.favorites,state.queue,[state.current]]);
  if(repaired){
   omnibox.save('history',omnibox.history);
   setSetting('favorites',JSON.stringify(state.favorites.filter(x=>x.source!=='local').slice(-100)));
   state.history=omnibox.history;updatePlayer();
  }
  refreshLiveResults(page);
  return songs;
 }).catch(error=>{if(valid())page.nativeFailed=true;return []}).finally(()=>{
  if(valid()){page.nativeFinished=true;refreshLiveResults(page)}
 });
 const preview=searchCatalog(query,{limit:query.length===1?12:PREVIEW_PAGE_SIZE,
  signal:controller.signal}).then(items=>{
  if(!valid())return [];
  page.previews=items;
  page.previewOffset=items.length;
  page.previewMore=items.length>=(query.length===1?12:PREVIEW_PAGE_SIZE)&&page.previewOffset<200;
  refreshLiveResults(page);
  return items;
 }).catch(error=>{if(valid())page.previewFailed=true;return []}).finally(()=>{
  if(valid()){page.previewFinished=true;refreshLiveResults(page)}
 });
 const [songs,previews]=await Promise.all([native,preview,ready]);
 if(!valid())return;
 enrichSearchCredits(songs,previews);
 page.previewBuffer=songs.length?[]:personalizedRank(query,previews,searchPreferenceContext());
 // The optional autocomplete can corroborate a spelling without risking
 // a burst of simultaneous native searches.
 if(valid())await attemptSearchRepair(page);
 if(valid())refreshLiveResults(page);
}
const searchResultKey=item=>normalKey((item.artist||'')+' '+(item.title||''))||String(item.id||'');
function appendSearchResults(items){
 const ids=new Set(state.searchResults.map(x=>x.id)),names=new Set(state.searchResults.map(searchResultKey));
 const fresh=items.filter(item=>{
  if(!item?.id||ids.has(item.id))return false;
  const name=searchResultKey(item);if(names.has(name))return false;
  ids.add(item.id);names.add(name);return true;
 });
 if(fresh.length){
  const index=state.searchResults.length;
  state.searchResults.push(...fresh);
  displaySearch(state.searchResults,'',fresh,index);
 }
 return fresh.length;
}
function displaySearch(results,info='',append=[],offset=0){
 if(state.sheet!=='search')return;
 const list=$('#search-results'),status=$('#search-state');
 renderSearchSuggestions(searchPaging);
 if(list){
  const rendered=results.map(x=>[x.id,x.title,x.artist,x.artwork].join('|'));
  let previous=[];
  try{previous=JSON.parse(list.dataset.searchRows||'[]')}catch{}
  const unchanged=rendered.length===previous.length&&rendered.every((x,i)=>x===previous[i]);
  if(!unchanged){
   const existing=list.querySelector('.media-list');
   const appended=existing&&previous.length&&rendered.length>previous.length&&
    previous.every((x,i)=>rendered[i]===x);
   if(appended){
    const box=document.createElement('div');
    box.innerHTML=mediaList(results.slice(previous.length),'search',previous.length);
    existing.insertAdjacentHTML('beforeend',box.firstElementChild.innerHTML);
   }else list.innerHTML=results.length?mediaList(results,'search'):'';
   list.dataset.searchRows=JSON.stringify(rendered);
   upgradeMediaArtwork(list);
  }
 }
 if(status){status.textContent=info;status.hidden=!info}
 syncSearchMore();
}
function syncSearchMore(){
 searchMoreObserver?.disconnect();searchMoreObserver=null;
 if(state.sheet!=='search')return;
 const zone=$('#search-more-zone'),button=$('#search-more'),sentinel=$('#search-sentinel');
 if(!zone||!button||!sentinel)return;
 const p=searchPaging,more=!!p&&(p.nativeMore||p.previewBuffer.length>0||p.previewMore);
 zone.hidden=!p||!state.searchResults.length||(!more&&!p.loading);
 if(zone.hidden)return;
 button.disabled=p.loading;
 button.textContent=p.loading?'Carregando…':p.stalled?'Tentar novamente':'Carregar mais resultados';
 if(!p.loading&&!p.stalled&&more&&typeof IntersectionObserver==='function'){
  searchMoreObserver=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting))void loadMoreSearchResults(false);
  },{root:$('#sheet-content'),rootMargin:'170px 0px',threshold:0});
  searchMoreObserver.observe(sentinel);
 }
}
async function loadMoreSearchResults(manual=false){
 const p=searchPaging;
 if(!p||p.loading||(!manual&&p.stalled)||state.sheet!=='search')return;
 if(!p.nativeMore&&!p.previewBuffer.length&&!p.previewMore)return;
 p.loading=true;p.stalled=false;syncSearchMore();
 try{
  let added=0;
  if(p.nativeMore){
   const songs=await searchNativeBackend(p.query,{offset:p.nativeOffset,limit:SEARCH_PAGE_SIZE,signal:p.controller.signal});
   if(searchPaging!==p||p.revision!==searchCounter)return;
   p.nativeOffset+=songs.length;
   p.nativeMore=songs.length>=SEARCH_PAGE_SIZE&&p.nativeOffset<100;
   // A slower first response from the other provider still refreshes the
   // merged list. Retain these pages in that merge instead of losing rows.
   p.native.push(...songs);
   added=appendSearchResults(personalizedRank(p.query,curateOfficialSearch(p.query,{native:songs}).songs,searchPreferenceContext()));
   if(!added)p.nativeMore=false; // Old proxies may repeat the first page.
  }
  if(!p.nativeMore&&!added&&p.previewBuffer.length)
   added=appendSearchResults(p.previewBuffer.splice(0,PREVIEW_PAGE_SIZE));
  if(!p.nativeMore&&!p.previewBuffer.length&&!added&&p.previewMore){
   const previews=await searchCatalog(p.query,{offset:p.previewOffset,limit:PREVIEW_PAGE_SIZE,signal:p.controller.signal});
   if(searchPaging!==p||p.revision!==searchCounter)return;
   p.previewOffset+=previews.length;
   p.previewMore=previews.length>=PREVIEW_PAGE_SIZE&&p.previewOffset<200;
   p.previews.push(...previews);
   if(!p.native.length)added=appendSearchResults(personalizedRank(p.query,curateOfficialSearch(p.query,{previews}).songs,searchPreferenceContext()));
   if(!added)p.previewMore=false;
  }
 }catch(error){
  if(searchPaging===p&&p.revision===searchCounter){
   p.stalled=true;state.searchError='Não foi possível carregar mais resultados.';
   const status=$('#search-state');if(status){status.textContent=state.searchError;status.hidden=false}
   console.warn('Busca GNARLY',error);
  }
 }finally{
  if(searchPaging===p&&p.revision===searchCounter){p.loading=false;syncSearchMore()}
 }
}
async function runSearch(raw,{live=false}={}){
 const query=String(raw||'').trim();
 // A search is playback intent: overlap the existing one-shot Render health
 // warmup with discovery, without fetching any audio or blocking user input.
 if(query&&navigator.onLine&&!navigator.connection?.saveData)audioWarmup.start();
 if(!live&&query&&classifyIntent(query).kind==='text')omnibox.rememberQuery(query);
 const existing=searchPaging;
 if(existing?.query===query&&existing.started&&state.sheet==='search'){
  const pending=existing.kind==='discovery'?!existing.finished:
   !existing.nativeFinished||!existing.audiusFinished||!existing.readyFinished||!existing.previewFinished;
  const retryable=existing.failed||existing.nativeFailed||existing.audiusFailed||existing.previewFailed||!state.searchResults.length;
  if(pending||!retryable){
   if(!query&&existing.kind==='discovery')refreshSearchDiscovery(existing);
   return;
  }
 }
 state.searchTerm=query;
 omnibox.setQuery(query);
 stopSearchRequests();
 const revision=++searchCounter,intent=classifyIntent(query);
 searchPaging=null;
 state.searchError='';
 // A submitted direct link is still playable without searching by its ID.
 if(!live&&intent.kind==='direct'){
  const id=intent.videoId,track={id:'youtube:'+id,videoId:id,title:id,
   artist:'Artista não identificado',artwork:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',
   source:'youtube',duration:0};
  state.searchResults=[track];selectTrack(track,false);displaySearch([track]);return;
 }
 if(!query){
  const page={query:'',kind:'discovery',revision,controller:new AbortController(),
   previous:state.searchResults,remote:discoveryRemoteCache.items,
   started:false,nativeMore:false,previewMore:false,previewBuffer:[],loading:false};
  searchPaging=page;
  refreshSearchDiscovery(page,{loading:!page.remote.length});
  void fetchSearchDiscovery(page);
  return;
 }
 if(intent.kind==='direct'){
  state.searchResults=[];displaySearch([]);return;
 }
 const options=searchInstantOptions(query);
 const page={query,revision,local:instantSearch(query,options).filter(x=>
  !['audius','jamendo'].includes(x.source)&&!unrequestedVersion(x,query)),native:[],ready:[],audius:[],previews:[],
  nativeOffset:0,nativeMore:false,previewOffset:0,previewMore:false,previewBuffer:[],
  loading:false,stalled:false,started:false,nativeFinished:false,readyFinished:false,audiusFinished:true,previewFinished:false,
  nativeFailed:false,audiusFailed:false,previewFailed:false,
  correctedQuery:'',correctedNative:[],repairPending:false,repairStarted:false,
  remoteSuggestions:[],suggestionsReady:false,suggestionsStarted:false,
  controller:new AbortController()};
 searchPaging=page;
 refreshLiveResults(page);
 // Keystrokes must NOT generate remote searches for every one/two-letter
 // prefix. Local favorites, history, offline and cached results remain instant.
 // Enter explicitly searches even short terms.
 // Suggestions have a shorter debounce than full-catalogue search and
 // are always optional. A failed suggestion endpoint never blocks songs.
 scheduleMusicSuggestions(page,{live});
 if(live&&query.length<3){
  page.nativeFinished=true;page.readyFinished=true;page.audiusFinished=true;page.previewFinished=true;
  refreshLiveResults(page,state.searchResults.length?'':'Continue digitando ou pressione Enter para buscar.');
  return;
 }
 // Local suggestions stay instant. Remote queries are debounced to avoid
 // hammering a single search slot for each temporary typed prefix.
 const delay=live?520:0;
 if(delay)searchDebounce=setTimeout(()=>{searchDebounce=null;void fetchLiveSearch(page)},delay);
 else void fetchLiveSearch(page);
}
audio.addEventListener('play',()=>{closeAudioV2Lab(false);if(state.userPaused){audio.pause();return}if(!state.current||audio.paused||audio.ended)return;updatePlayer()});audio.addEventListener('pause',()=>{lyricTransportSync.stop();engine.setTransportPaused(true);silentTailMonitor.cancelSilence();stems.pause();pads.stopLoop();playbackContinuity.resetClock();state.playing=false;if(state.userPaused||!['loading','recovering'].includes(state.audioState))coverCharge.hide();updatePlayer()});audio.addEventListener('timeupdate',()=>{
 const possiblyInflated=activeTimeline().inflated;
 // Never create/attach a WebAudio graph for this diagnosis. When native
 // playback owns the element (especially iOS), silence is UNOBSERVABLE.
 const canHear=possiblyInflated&&!document.hidden&&
  !!engine.mediaSource&&!engine.nativeTransport&&
  engine.ctx?.state==='running'&&engine.transportPaused===false&&
  !audio.paused&&!audio.seeking&&!audio.muted&&audio.volume>0&&
  audio.readyState>=2;
 const rms=canHear?silentTailMonitor.read(engine.analyser):null;
 const confirmedSilentTail=silentTailMonitor.sample({
  mediaDuration:audio.duration,catalogDuration:state.current?.duration,
  source:state.current?.source,offline:!!offlineAudio(state.current?.id),
  currentTime:audio.currentTime,rms,valid:canHear&&rms!==null,
  now:performance.now(),paused:audio.paused,seeking:audio.seeking
 });
 if(tdr.confirmProgress(playbackSelection,audio.currentTime||0))refreshTdrPanel();
 if(state.current)playbackContinuity.sample({
  position:audio.currentTime,timeMs:performance.now(),rate:audio.playbackRate,
  paused:audio.paused,seeking:audio.seeking,readyState:audio.readyState,
  visible:!document.hidden,source:audio.currentSrc||audio.src,
  bufferedAhead:playableBufferAhead(audio),duration:activeTimeline().duration
 });
 if(stems.ready)stems.sync();updateProgress();syncLyrics();
 // A duration discrepancy is only provisional. Finish a suspected phantom
 // tail after continuous decoded silence, never from the catalogue clock.
 if(state.current&&state.audioState==='playing'&&shouldFinishGhostTail({
  mediaDuration:audio.duration,catalogDuration:state.current.duration,
  source:state.current.source,offline:!!offlineAudio(state.current.id),
  currentTime:audio.currentTime,paused:audio.paused,ended:audio.ended,
  recovering:!!recoveryOperation,confirmedSilentTail})){
  completeCurrentRecording({ghost:true});return;
 }
 // A ready R2 successor may already be fully buffered before the first
 // timeupdate tick. Re-check a bounded offline pre-cache after 8 s of stable
 // playback, without waiting for another 'progress' event.
 if(audio.currentTime>=8&&state.playing&&!audio.paused)prepareUpcomingAudio();
 // Warm one upcoming recording in the last 75 seconds, never full playlists.
 const nextTrack=state.queue[0];
 if(!lowBandwidthActive()&&state.playing&&!audio.paused&&nextTrack?.source==='youtube'&&!isOffline(nextTrack?.id)&&canWarmNext({
  current:state.current,next:nextTrack,
  remaining:(activeTimeline().duration||Infinity)-(audio.currentTime||0),
  online:navigator.onLine,saveData:navigator.connection?.saveData,
  effectiveType:navigator.connection?.effectiveType
 }))void queueAudioWarmup.start(nextTrack);
});audio.addEventListener('progress',prepareUpcomingAudio);
audio.addEventListener('durationchange',updateProgress);
audio.addEventListener('loadedmetadata',()=>{
 engine.restoreSpeed(); // WebKit can reset the media rate during load.
 updateProgress();const track=state.current;
 if(!track||!['youtube','local'].includes(track.source)||!Number.isFinite(audio.duration)||audio.duration<=0)return;
 // The browser may report a fabricated duration for progressive M4A.
 // Never promote its estimate into canonical YouTube track metadata.
 if(track.source==='local'&&!(Number(track.duration)>0)&&audio.duration<1200)
  track.duration=audio.duration;
 void enrichSelectedTrack(track,activeTimeline().duration);
 void enrichOfficialAlbumArt(track);
});audio.addEventListener('seeking',()=>{silentTailMonitor.cancelSilence();playbackContinuity.transportEvent('seeking')});
audio.addEventListener('seeked',()=>{playbackContinuity.transportEvent('seeked');stems.seek();syncLyrics();karaokeStage.tick(true);if(!audio.paused&&!audio.ended)lyricTransportSync.start()});let completedPlaybackSelection=-1;
function completeCurrentRecording({ghost=false}={}){
 if(!state.current||state.userPaused||completedPlaybackSelection===playbackSelection)return;
 const completed=playbackSelection;
 completedPlaybackSelection=completed;
 if(ghost){
  console.warn('GNARLY media duration overstated: advancing after catalogued end',{
   media:audio.duration,catalog:state.current.duration,position:audio.currentTime});
  // Stop a phantom media clock without invoking pause(), which would
  // invalidate the smart queue before it can select the next recording.
  audio.pause();state.playing=false;updatePlayer();
 }
 lyricTransportSync.stop();coverCharge.hide();playbackStallGuard.clear();
 if(lastRecordedSelection===completed)listeningMemory.record('finish',state.current);
 karaokeStage.scorer.finish();karaokeStage.updateScore();
 if(state.queue.length||smartMode!=='off'||!navigator.onLine&&
    offlineNextCandidate({current:state.current,queue:state.queue,
     library:state.tracks,isOffline})){
  void next().then(()=>{
   // Sparse smart radios may not have any verified successor. They should
   // stop at the real end instead of displaying a permanent Pause button.
   if(ghost&&playbackSelection===completed&&!state.userPaused)pause();
  });
 }else pause();
}
audio.addEventListener('ended',()=>{
 if(!audio.ended||state.userPaused)return;
 completeCurrentRecording();
});// Real browser events distinguish first-buffer extraction from a later
// interruption. A delayed event from a previous track never grants progress.
function updateBufferingCue(){
 if(!state.current||state.userPaused||audio.paused||audio.ended)return;
 if(state.audioState==='loading')coverCharge.show('loading');
 else if(state.audioState==='recovering')coverCharge.show('recovering');
 else coverCharge.show('buffering');
 const rebuffer=state.audioState==='playing'||state.audioState==='buffering';
 if(rebuffer)state.audioState='buffering'; // Lower shader load while media decoder starves.
 watchPlayback(state.current,playbackSelection,rebuffer?'rebuffer':'startup');
}
audio.addEventListener('waiting',()=>{
 tdr.mark(playbackSelection,'waiting');
 playbackContinuity.transportEvent('waiting');visual.prioritizeAudio('waiting');
 updateBufferingCue();
 if(state.current&&!state.userPaused&&!audio.paused&&!audio.ended)
  reportAudioStatus(state.audioState==='loading'?'Preparando áudio…':'Estabilizando sinal de áudio…');
});
audio.addEventListener('stalled',()=>{
 tdr.mark(playbackSelection,'stalled');
 playbackContinuity.transportEvent('stalled');visual.prioritizeAudio('stalled');
 updateBufferingCue();
});audio.addEventListener('playing',scheduleGuardianV2);audio.addEventListener('playing',()=>{if(!state.current||state.userPaused||audio.paused||audio.ended)return;tdr.playing(playbackSelection,{position:audio.currentTime||0,route:audioSourceCategory(audio.currentSrc||audio.src)});refreshTdrPanel();hideOptionalOfficialSource();coverCharge.hide();if(pendingArtworkTasks.length)setTimeout(flushPendingArtwork,250);rebufferWatch=null;engine.setTransportPaused(false);sourceRouter.cancel();playbackStallGuard.clear();state.playing=true;updatePlayer();if(stems.ready)void stems.play().then(ok=>{refreshStemSurface();if(!ok&&state.current&&state.playing&&!stems.ready){state.stemStatus='Uma fonte falhou; áudio original restaurado.';if(isModuleOpen('controls'))renderModule('controls')}});engine.restoreSpeed();state.audioState='playing';reportAudioStatus('');lyricTransportSync.start();if(state.current&&lastRecordedSelection!==playbackSelection){listeningMemory.record('play',state.current);lastRecordedSelection=playbackSelection;}if(playbackStartedAt){
  const ms=Math.round(performance.now()-playbackStartedAt);
  const origin=audio.currentSrc.startsWith('blob:')?'offline':audio.currentSrc.includes('/fast-audio/')?'fast-edge':audio.currentSrc.includes('/audius-audio/')?'audius':audio.currentSrc.includes('/jamendo-audio/')?'jamendo':'render';
  console.debug('GNARLY startup ms',ms,'origin',origin);
  signalPlaybackMetric(playbackMetricErrorSelection===playbackSelection||
    audioDelivery.attempt>0?'recovered_audio':'first_audio');
  playbackStartedAt=0;
 }prepareUpcomingAudio();void maybeFillSmartQueue()});audio.addEventListener('error',()=>{if(!audio.error||!state.current||state.userPaused||state.audioState==='official'||isAudioAlreadyPlaying())return;
 tdr.mark(playbackSelection,'media_error');
 // Browser MediaError 4 often means the first /fast-audio request got a
 // temporary 503 while the Windows node is still extracting. Record the
 // incident, but DO NOT show a final error or restart a working recovery.
 if(playbackMetricErrorSelection!==playbackSelection){
  playbackMetricErrorSelection=playbackSelection;
  signalPlaybackMetric('initial_media_error',audio.error.code||0);
 }
 if(state.current.source==='youtube'&&!isOffline(state.current.id)){
  const attempt=audioDelivery.attempt;
  const normal=trackAudioURL(state.current,{attempt});
  const cacheOnly=trackAudioURL(state.current,{attempt,cacheOnly:true});
  if(audio.hasAttribute('src')&&[normal,cacheOnly].some(url=>url&&audio.src===new URL(url,location.href).href)){
   if(!recoveryOperation&&state.audioState!=='recovering'){
    state.audioState='recovering';
    reportAudioStatus('O PC está preparando o áudio; aguardando a mesma gravação…');
    void recoverNativeAudio(state.current);
   }
   return;
  }
 }
 state.playing=false;updatePlayer();
 if(state.current.source==='youtube'&&isOffline(state.current.id))
  reportAudioError('Áudio offline indisponível. Remova e baixe novamente.');
 else if(state.current.source!=='youtube')
  reportAudioError((state.current.source==='audius'||state.current.source==='jamendo')?'A fonte independente não conseguiu transmitir esta faixa. Tente outra música.':'Não foi possível carregar o áudio.');
});
// Source swaps can trigger an asynchronous browser reset to 1x. Repair only
// unexpected rate changes: a user preset/slider has already changed engine.speed.
audio.addEventListener('ratechange',()=>{
 playbackContinuity.transportEvent('ratechange');
 if(state.current&&(!Number.isFinite(Number(audio.playbackRate))||
    Math.abs(Number(audio.playbackRate)-engine.speed)>0.001))engine.restoreSpeed();
});
// MediaSession handlers are registered exactly once by externalMedia.
// The native media element owns the authoritative play/pause and clock.
for(const name of ['playing','pause','ended','emptied','durationchange','ratechange','seeked']){
 audio.addEventListener(name,()=>syncSystemPlayback(name!=='playing'));
}
window.addEventListener('pageshow',()=>syncSystemPlayback(true));
// Keep native keyboard activation inside menus separate from player shortcuts.
function routeMenuKeyboard(event){
 const target=event.target.closest?.('button,a[href],summary'),host=target?.closest('.topbar,.quick-actions,#omnibox-shell,#sheet-content,#module-dock,#player-surface-menu,#player-surface-button,#quick-playlist-popover,#quick-playlist-button,#karaoke-expand-button');
 if(!host||!(event.code==='Space'||['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)))return false;
 const tab=target.closest('[role="tab"]'),tabs=tab?.closest('[role="tablist"]');
 if(tabs&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
  const choices=[...tabs.querySelectorAll('[role="tab"]:not(:disabled)')];
  if(choices.length){
   event.preventDefault();const index=choices.indexOf(tab),next=choices[event.key==='Home'?0:event.key==='End'?choices.length-1:(index+(event.key==='ArrowRight'?1:-1)+choices.length)%choices.length];
   const attr=next.hasAttribute('data-omnibox-tab')?'data-omnibox-tab':'data-command',value=next.getAttribute(attr);
   next.click();[...host.querySelectorAll('[role="tab"]')].find(el=>el.getAttribute(attr)===value)?.focus({preventScroll:true});
  }
 }
 return true;
}
window.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;if(isModuleOpen('performance')&&!state.sheet){const pad=PAD_KEYS.indexOf(e.key.toLowerCase());if(pad>=0){e.preventDefault();if(!e.repeat)void pads.trigger(pad);return}}if(['MediaPlayPause','MediaPlay','MediaPause','MediaTrackNext','MediaTrackPrevious','MediaStop'].includes(e.key)){
  if(!state.current)return;
  e.preventDefault();
  if(e.key==='MediaPlayPause')audio.paused?void play():pause();
  else if(e.key==='MediaPlay')void play();
  else if(e.key==='MediaPause')pause();
  else if(e.key==='MediaTrackNext')void next();
  else if(e.key==='MediaTrackPrevious')previous();
  else if(e.key==='MediaStop'){pause();externalSeek(0)}
  return;
 }
 if(routeMenuKeyboard(e))return;
 if(e.code==='Space'){e.preventDefault();if(v2Snapshot())audioV2Lab.toggle();else state.playing?pause():void play()}if(e.code==='Escape'){if(!$('#player-surface-menu').hidden){e.preventDefault();closePlayerSurfaceMenu(true);return}closeSheet();closeYouTubePlayer()};if(e.key==='ArrowRight'&&state.current)audio.currentTime=Math.min(audio.duration||0,audio.currentTime+5);if(e.key==='ArrowLeft'&&state.current)audio.currentTime=Math.max(0,audio.currentTime-5)});
window.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();app.classList.add('dragover')}});window.addEventListener('dragleave',e=>{if(!e.relatedTarget)app.classList.remove('dragover')});window.addEventListener('drop',e=>{e.preventDefault();app.classList.remove('dragover');importAudio(e.dataTransfer?.files||[])});
document.addEventListener('visibilitychange',()=>{if(document.hidden){playbackContinuity.resetClock();lyricTransportSync.stop();karaokeStage.mic.stop();karaokeStage.scorer.stop();karaokeStage.updateScore();if(pads.running)pads.stopLoop();}else if(!audio.paused&&!audio.ended&&state.current){
 lyricTransportSync.start();
 if(!document.hidden&&engine.ctx?.state==='suspended')
  void engine.resume().catch(()=>{});
}syncSystemPlayback(true);});
window.addEventListener('storage',event=>{if(event.key===MEMORY_KEY){listeningMemory.refresh();if(state.sheet==='search'||state.sheet==='queue')renderSheet();}});
window.addEventListener('beforeunload',()=>{coverCharge.destroy();closeAudioV2Lab(false);playbackStallGuard.clear();lyricTransportSync.stop();karaokeStage.destroy();fontPreviewObserver?.disconnect();midiAnalysis.abort?.abort();lyricsAIController?.abort();metadataAbort?.abort();pads.destroy();state.micRecorder?.state==='recording'&&state.micRecorder.stop();state.micStream?.getTracks()?.forEach(x=>x.stop());state.demucsAbort?.abort();stems.clear();for(const url of offlineURLs.values())URL.revokeObjectURL(url);if(state.backgroundURL)URL.revokeObjectURL(state.backgroundURL);if(ipodSkinURL)URL.revokeObjectURL(ipodSkinURL)});
applyPlayerSurfaceMode(state.playerSurfaceMode,{persist:false});updatePlayer();applyPanelVisibility();
void hydrateIPodSkin();
void restoreOfflineLibrary();
if('serviceWorker' in navigator){
 window.addEventListener('load',()=>{
  navigator.serviceWorker.register('/sw.js',{scope:'/'})
   .then(()=>{
    // Warm optional offline UI files only after a free browser idle window.
    // Never compete with the selected track's initial audio buffer.
    const warm=()=>{
     if(document.hidden||state.playing||state.audioState==='loading'||
        state.audioState==='recovering'){
      setTimeout(warm,15000);return;
     }
     void navigator.serviceWorker.ready.then(reg=>
      reg.active?.postMessage({type:'GNARLY_WARM_SHELL'})).catch(()=>{});
    };
    if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:8000});
    else setTimeout(warm,6000);
   })
   .catch(error=>console.debug('GNARLY offline shell unavailable:',error?.message));
 },{once:true});
}
window.addEventListener('online',()=>{
 if(state.sheet==='library'||state.sheet==='queue')renderSheet();
 cacheSavedArtwork(state.tracks.filter(track=>isOffline(track.id)).slice(0,8));
});
window.addEventListener('offline',()=>{cancelNextOfflinePrefetch();
 queueAudioWarmup.cancel();if(state.sheet==='library'||state.sheet==='queue')renderSheet();
 lastCoverArt='';lastSurfaceArt='';lastBackgroundArt='';updatePlayer();
});

// Direct backend playback has no separate invite login or YouTube modal on Play.

// Refresh the visual fill as mixing controls change without replacing native inputs.
function refreshMixerRails(){document.querySelectorAll('.setting input[type="range"],.music-range').forEach(el=>{const min=Number(el.min)||0,max=Number(el.max)||1,val=Number(el.value)||0;el.style.setProperty('--mix-fill',Math.max(0,Math.min(100,100*(val-min)/(max-min)))+'%')})}
document.addEventListener('input',e=>{if(e.target.matches?.('.setting input[type="range"],.music-range'))refreshMixerRails()});
const mixerObserve=new MutationObserver(()=>refreshMixerRails());mixerObserve.observe(document.querySelector('#sheet-content'),{childList:true,subtree:false});refreshMixerRails();

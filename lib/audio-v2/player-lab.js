import {liveGuardianReader} from './live-guardian.js';
import {PCMEngineV2} from './pcm-engine.js';
import {PCM_LIMIT_BYTES} from './pcm-transport.js';
import {openWavPCM} from './wav-pcm-reader.js';
import {feedPCM} from './pcm-feeder.js';
import {openGuardianStemReader,GUARDIAN_RATE} from './guardian-stem-reader.js';
import {STEM_ORDER} from './pcm-transport.js';
import {PlaybackWatchdog,localPlaybackReport} from './playback-watchdog.js';
const INPUT_LIMIT=32*1024*1024;
const fail=()=>Error('Áudio local excede o limite experimental ou não é suportado.');
const time=s=>{const n=Math.max(0,Math.floor(s||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
export function openAudioV2Lab({file,url,position=0,duration,settings,isCurrent,onClose,onResume,onSnapshot,guardian,handoff,pairGuardian,queuedStemHint}){
 if(!file&&!(typeof url==='string'&&url.startsWith('blob:')))throw Error('Somente áudio local ou offline.');
 const dialog=document.createElement('dialog');dialog.className='audio-v2-lab';dialog.setAttribute('aria-label','Audio Engine 2.0 experimental');
 dialog.style.cssText='width:min(420px,90vw);max-height:85vh;overflow:auto;background:#242329;color:#f5f5f5;border:1px solid #666;border-radius:18px;padding:20px;z-index:9999';
 dialog.innerHTML=`<h2>Audio Engine 2.0 · RC2</h2><p>Experimento local. Comece com volume baixo e sem fones. O player principal fica pausado.</p>
 <p role="status" data-v2-status>Pronto para iniciar.</p><p data-v2-diagnostics aria-live="off"></p>
 <button type="button" data-v2-pair>Conectar Guardian local</button><label>Pacote Guardian opcional (.gstem)<input data-v2-package type="file" accept=".gstem"></label>
 <div data-v2-stems hidden></div><div><button type="button" data-v2-start>Iniciar motor</button> <button type="button" data-v2-play disabled>Play</button></div>
 <label>Posição <output data-v2-time>0:00</output><input data-v2-seek type="range" min="0" max="1" step=".01" value="0" disabled></label>
 <label>Speed <output data-v2-speed-value></output><input data-v2-speed type="range" min=".5" max="2" step=".01" value="1"></label>
 <label><input data-v2-pitch type="checkbox" checked> Manter tom original</label>
 <label>Baixo <output data-v2-bass-value></output><input data-v2-bass type="range" min="0" max="12" step=".1" value="0"></label>
 <label>Reverb <output data-v2-reverb-value></output><input data-v2-reverb type="range" min="0" max=".5" step=".01" value="0"></label>
 <label>Volume experimental <input data-v2-volume type="range" min="0" max=".5" step=".01" value=".15"></label>
 <p><button type="button" data-v2-report>Diagnóstico local</button></p><textarea data-v2-report-text hidden readonly rows="8" aria-label="Diagnóstico local" style="width:100%"></textarea>
 <p><button type="button" data-v2-main disabled>Usar controles principais</button> <button type="button" data-v2-return>Voltar ao motor clássico</button> <button type="button" data-v2-close>Fechar</button></p>`;
 const q=s=>dialog.querySelector('[data-v2-'+s+']');
 for(const label of dialog.querySelectorAll('label'))label.style.cssText='display:block;margin:12px 0';
 for(const slider of dialog.querySelectorAll('input[type=range]'))slider.style.cssText='display:block;width:100%';
 q('pair').hidden=!pairGuardian; q('pair').onclick=async()=>{try{guardian=await pairGuardian();q('pair').textContent='Guardian conectado'}catch(error){status.textContent=error.message}};
 const status=q('status'),start=q('start'),play=q('play'),seek=q('seek');
 q('speed').value=String(settings.speed??1);q('pitch').checked=!!settings.pitch;
 q('bass').value=String(settings.bass??0);q('reverb').value=String((settings.reverb??0)/.7*.5);
 let ctx=null,engine=null,output=null,closed=false,starting=false,ready=false,timer=null,busy=false,dirty=false,seekBusy=false;
 let owned=!handoff,guardianMessage='';
 let initialPosition=position,lastPosition=position;const abort=new AbortController();let feedAbort=null, lastControlsKey='', transportBusy=false;
 const watchdog=new PlaybackWatchdog();let startedAt=null,firstAt=null,lastSnapshot=null,reason=null,sourceKind='unknown',contextRate=null,controlCount=0,lastControlAckMs=null,maxControlAckMs=0;
 const report=()=>({...localPlaybackReport({snapshot:lastSnapshot,startMs:startedAt,firstMs:firstAt,elapsedMs:startedAt===null?null:performance.now()-startedAt,reason,sourceKind,contextRate}),version:'2.0.0-rc.2',controlCount,lastControlAckMs,maxControlAckMs});
 q('report').onclick=()=>{const el=q('report-text');el.hidden=false;el.value=JSON.stringify(report(),null,2);el.select()};
 function labels(){q('speed-value').textContent=Number(q('speed').value).toFixed(2)+'×';q('bass-value').textContent=Number(q('bass').value).toFixed(1)+' dB';q('reverb-value').textContent=Math.round(Number(q('reverb').value)*100)+'%'}
 labels();
 const stemBox=q('stems');for(const kind of STEM_ORDER){const label=document.createElement('label');label.textContent=kind+' ';const meter=document.createElement('meter');meter.min=0;meter.max=1;meter.value=0;meter.dataset.stemMeter=kind;const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=2;slider.step=.01;slider.value=1;slider.dataset.v2Stem=kind;slider.oninput=()=>{dirty=true;void sync()};label.append(meter,slider);stemBox.append(label)}
 const disposeAudio=()=>{
  ready=false;q('main').disabled=true;feedAbort?.abort();feedAbort=null;engine?.close();engine=null;
  if(output){try{output.disconnect()}catch{}output=null}
  if(ctx){void ctx.close().catch(()=>{});ctx=null}
 };
 function dispose({restore=true,resume=false}={}){
  if(closed)return;closed=true;abort.abort();clearInterval(timer);
  if(engine&&ready)lastPosition=engine.snapshot.position;
  disposeAudio();document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('pagehide',pagehide);dialog.remove();
  onClose?.({position:lastPosition,restore:restore&&isCurrent()});
  if(resume&&isCurrent())onResume?.();
 }
 function fault(error,code='engine_error'){
  if(closed)return;reason=code;lastSnapshot=engine?.snapshot??lastSnapshot;
  if(engine&&ready)lastPosition=engine.snapshot.position;
  if(handoff){const resume=owned;dispose({restore:owned,resume});return}
  disposeAudio();play.disabled=true;seek.disabled=true;start.disabled=true;
  status.textContent='Motor interrompido. Volte ao clássico para continuar. '+(error?.message||'');
  if(!dialog.open&&dialog.isConnected){try{dialog.showModal()}catch{}}
 }
 function check(){if(closed||!isCurrent())throw Error('Faixa substituída.')}
 function visibility(){if(document.hidden)dispose()}
 function pagehide(){dispose({restore:false})}
 function refresh(){
  if(closed)return;if(!isCurrent()){dispose({restore:false});return}
  if(!ready||!engine)return;
  if(engine.closed||ctx?.state==='closed'){fault(Error('Processamento interrompido.'));return}
  const s=engine.snapshot;lastPosition=s.position;lastSnapshot=s;
  const now=performance.now();if(firstAt===null&&s.playing&&!s.buffering&&s.position>initialPosition+.002)firstAt=now;
  const stalled=watchdog.sample(s,now);if(stalled){fault(Error(stalled==='buffer_timeout'?'Buffer não recuperou.':'Relógio de áudio sem progresso.'),stalled);return}
  if(!seekBusy)seek.value=String(s.position);
  q('diagnostics').textContent=s.streaming?(s.stems?'Guardian · 4 stems · ':'')+'PCM progressivo · '+s.bufferedAhead.toFixed(2)+' s no buffer · '+s.underruns+' interrupções':'PCM integral · arquivo local';
  q('time').textContent=time(s.position)+' / '+time(s.duration);
  play.textContent=s.playing?'Pause':'Play';
  if(s.stems)for(let i=0;i<4;i++)stemBox.querySelector('[data-stem-meter="'+STEM_ORDER[i]+'"]').value=Math.min(1,s.stemRMS[i]);
  if(owned)onSnapshot?.(s);
  status.textContent=guardianMessage&&!s.guardianWet?guardianMessage:s.ended?'Faixa concluída.':s.buffering?'Bufferizando…':s.playing?'Engine 2.0 reproduzindo':'Pausado';
 }
 async function sync(){
  labels();dirty=true;if(busy||!ready||!engine)return;busy=true;
  try{while(dirty&&ready&&!closed){
   dirty=false;const e=engine;
   const values={speed:Number(q('speed').value),mode:q('pitch').checked?'stretch':'tape',semitones:0,bassDB:Number(q('bass').value),reverb:Number(q('reverb').value)};
   if(e.snapshot.stems)values.levels=Array.from(stemBox.querySelectorAll('[data-v2-stem]'),el=>Number(el.value));
   const key=JSON.stringify(values);if(key===lastControlsKey)continue;
   const sent=performance.now();await e.setControls(values);lastControlAckMs=performance.now()-sent;maxControlAckMs=Math.max(maxControlAckMs,lastControlAckMs);controlCount++;lastControlsKey=key;
  }}catch(error){fault(error)}finally{busy=false}
 }
 start.onclick=async()=>{
  if(starting||closed)return;starting=true;startedAt=performance.now();start.disabled=true;q('package').disabled=true;status.textContent='Preparando áudio local…';
  const stage=event=>globalThis.gnarlyGuardianTrace?.({event,mono:performance.now()});
  try{
   stage('context_start');check();const Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)throw Error('AudioContext indisponível.');
   ctx=new Ctor();const active=ctx;contextRate=active.sampleRate;
   if(handoff){
    let timeout;
    try{
     await Promise.race([active.resume(),new Promise((_,reject)=>{
      timeout=setTimeout(()=>reject(Error('Toque em Iniciar motor para autorizar áudio.')),2500);
     })]);
    }finally{clearTimeout(timeout)}
   }else await active.resume();
   check();
   stage('context_ready');
   const blob=file instanceof Blob?file:await (await fetch(url,{signal:abort.signal})).blob();
   check();if(!blob.size)throw fail();
   const pkg=q('package').files?.[0];let reader=null;
   if(pkg){if(blob.size>INPUT_LIMIT)throw fail();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');check();reader=await openGuardianStemReader(pkg,{sourceHash:hash});check();if(!Number.isFinite(duration)||Math.abs(reader.totalFrames/GUARDIAN_RATE-duration)>.15)throw Error('Pacote e gravação têm durações diferentes.')}
   stage('original_read_start');
   const wav=reader?null:await openWavPCM(blob);check();let buffer=null;
   if(guardian&&blob.size>INPUT_LIMIT){if(handoff)throw fail();guardian=null}
   if(!wav&&!reader&&!guardian){
    if(blob.size>INPUT_LIMIT||!Number.isFinite(duration)||duration<=0||duration*active.sampleRate*8>PCM_LIMIT_BYTES)throw fail();
    buffer=await active.decodeAudioData(await blob.arrayBuffer());check();
    if(buffer.numberOfChannels>2||buffer.length*buffer.numberOfChannels*4>PCM_LIMIT_BYTES)throw fail();
   }
   if(!reader && guardian && blob.size<=INPUT_LIMIT){
    let original=wav;
    if(!original || original.sourceRate!==GUARDIAN_RATE){
     if(!Number.isFinite(duration)||duration*GUARDIAN_RATE*8>PCM_LIMIT_BYTES)throw fail();
     const decoder=new OfflineAudioContext(2,1,GUARDIAN_RATE);
     const decoded=await decoder.decodeAudioData(await blob.arrayBuffer());check();
     if(decoded.numberOfChannels>2||decoded.length*decoded.numberOfChannels*4>PCM_LIMIT_BYTES)throw fail();
     original={totalFrames:decoded.length,channelCount:decoded.numberOfChannels,read:({startFrame,frameCount})=>
      Array.from({length:decoded.numberOfChannels},(_,c)=>decoded.getChannelData(c).subarray(startFrame,startFrame+frameCount))};
    }
    reader=liveGuardianReader({original,source:blob,...guardian,nextHint:queuedStemHint?.(abort.signal),snapshot:()=>engine?.snapshot,signal:abort.signal,onStatus:s=>{guardianMessage=s}});
   }
   stage('original_ready');
   sourceKind=reader&&guardian&&!pkg?'guardian_live':reader?'guardian_package':wav?'wav_progressive':'local_decode';
   const sourceDuration=reader?reader.totalFrames/GUARDIAN_RATE:wav?.duration??buffer.duration;
   stage('worklet_start');const e=await PCMEngineV2.create(active);stage('worklet_ready');
   if(closed||!isCurrent()){e.close();throw Error('Faixa substituída.')}
   engine=e;output=active.createGain();output.gain.value=Number(q('volume').value);e.connect(output);output.connect(active.destination);
   if(reader){await e.beginStemStream({sourceRate:GUARDIAN_RATE,totalFrames:reader.totalFrames,capacitySeconds:4});stemBox.hidden=false}
   else if(wav)await e.beginStream({sourceRate:wav.sourceRate,channelCount:wav.channelCount,totalFrames:wav.totalFrames,capacitySeconds:8});
   else await e.loadAudioBuffer(buffer);check();
   const anchor=handoff?handoff.position():lastPosition;
   initialPosition=anchor>=sourceDuration?0:Math.max(0,anchor);
   await e.seek(initialPosition);check();
   if(wav||reader){const controller=new AbortController();feedAbort=controller;
    void feedPCM(e,request=>(reader||wav).read(request),{signal:controller.signal,keepAlive:true,maxAheadSeconds:sourceKind==='guardian_live'?1.5:Infinity}).catch(error=>{if(!controller.signal.aborted&&engine===e)fault(error)});
   }
   seek.max=String(sourceDuration);seek.disabled=false;play.disabled=false;ready=true;
   await sync();check();if(!ready)return;
   // Prebuffer once instead of repeatedly starting at the underrun threshold.
   if(wav||reader){const deadline=performance.now()+5000;while(ready&&e.snapshot.bufferedAhead<Math.min(handoff ? .8 : 1.5,sourceDuration-initialPosition)&&performance.now()<deadline){await new Promise(resolve=>setTimeout(resolve,20));check()}if(!ready)return;}
   if(handoff){
    stage('ring_ready');check();const at=handoff.position();
    if(!handoff.playing()||!e.snapshot.streaming||at<initialPosition||at+.12>e.snapshot.nextFrame/GUARDIAN_RATE)throw Error('Mudança de posição durante a preparação.');
    handoff.pause();owned=true;
    await e.command('adopt',{seconds:at});
   }
   await e.play();q('main').disabled=false;refresh();
  }catch(error){fault(error)}finally{starting=false}
 };
 play.onclick=async()=>{if(!ready||!engine||transportBusy)return;transportBusy=true;try{
  if(engine.snapshot.playing)await engine.pause();else{if(engine.snapshot.ended){await engine.seek(0);watchdog.reset()}await ctx.resume();await engine.play()}refresh()
 }catch(error){fault(error)}finally{transportBusy=false}};
 seek.oninput=()=>{seekBusy=true;q('time').textContent=time(Number(seek.value))};
 seek.onchange=async()=>{q('return').disabled=true;try{if(ready){const result=await engine.seek(Number(seek.value));watchdog.reset();lastPosition=result.position}}catch(error){fault(error)}finally{seekBusy=false;q('return').disabled=false;refresh()}};
 for(const k of ['speed','pitch','bass','reverb'])q(k).oninput=()=>void sync();
 q('volume').oninput=()=>{if(output&&ctx)output.gain.setTargetAtTime(Number(q('volume').value),ctx.currentTime,.02)};
 q('main').onclick=()=>{if(ready&&dialog.open)dialog.close()};
 q('return').onclick=()=>{if(!q('return').disabled)dispose({resume:true})};q('close').onclick=()=>dispose();
 dialog.addEventListener('cancel',e=>{e.preventDefault();dispose()});
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);
 document.body.append(dialog);try{if(handoff)queueMicrotask(()=>start.click());else dialog.showModal()}catch(error){dispose();throw error}
 timer=setInterval(refresh,100);
 return {dispose,dialog,setStemLevel(kind,value){const slider=stemBox.querySelector('[data-v2-stem="'+(kind==='vocal'?'vocals':kind)+'"]');if(slider){slider.value=String(value);void sync()}},get snapshot(){return owned&&ready&&engine&&!engine.closed?engine.snapshot:null},show(){if(!closed&&!dialog.open)dialog.showModal()},toggle(){if(ready)void play.onclick()},seek(seconds){if(!ready)return;const target=Math.max(0,Math.min(engine.snapshot.duration,Number(seconds)));if(Number.isFinite(target)){seek.value=String(target);void seek.onchange()}},setControls(values){if(!ready)return;for(const key of ['speed','bass','reverb'])if(Number.isFinite(values[key]))q(key).value=String(key==='reverb'?values[key]/.7*.5:values[key]);if(typeof values.pitch==='boolean')q('pitch').checked=values.pitch;void sync()}};
}

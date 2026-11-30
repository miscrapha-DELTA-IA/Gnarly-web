import {PCMEngineV2} from './pcm-engine.js';
import {PCM_LIMIT_BYTES} from './pcm-transport.js';
import {openWavPCM} from './wav-pcm-reader.js';
import {feedPCM} from './pcm-feeder.js';
const INPUT_LIMIT=32*1024*1024;
const fail=()=>Error('Áudio local excede o limite experimental ou não é suportado.');
const time=s=>{const n=Math.max(0,Math.floor(s||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
export function openAudioV2Lab({file,url,position=0,duration,settings,isCurrent,onClose,onResume}){
 if(!file&&!(typeof url==='string'&&url.startsWith('blob:')))throw Error('Somente áudio local ou offline.');
 const dialog=document.createElement('dialog');dialog.className='audio-v2-lab';dialog.setAttribute('aria-label','Audio Engine 2.0 experimental');
 dialog.style.cssText='width:min(420px,90vw);max-height:85vh;overflow:auto;background:#242329;color:#f5f5f5;border:1px solid #666;border-radius:18px;padding:20px;z-index:9999';
 dialog.innerHTML=`<h2>Audio Engine 2.0 · v0.8</h2><p>Experimento local. Comece com volume baixo e sem fones. O player principal fica pausado.</p>
 <p role="status" data-v2-status>Pronto para iniciar.</p><p data-v2-diagnostics aria-live="off"></p>
 <div><button type="button" data-v2-start>Iniciar motor</button> <button type="button" data-v2-play disabled>Play</button></div>
 <label>Posição <output data-v2-time>0:00</output><input data-v2-seek type="range" min="0" max="1" step=".01" value="0" disabled></label>
 <label>Speed <output data-v2-speed-value></output><input data-v2-speed type="range" min=".5" max="2" step=".01" value="1"></label>
 <label><input data-v2-pitch type="checkbox" checked> Manter tom original</label>
 <label>Baixo <output data-v2-bass-value></output><input data-v2-bass type="range" min="0" max="12" step=".1" value="0"></label>
 <label>Reverb <output data-v2-reverb-value></output><input data-v2-reverb type="range" min="0" max=".5" step=".01" value="0"></label>
 <label>Volume experimental <input data-v2-volume type="range" min="0" max=".5" step=".01" value=".15"></label>
 <p><button type="button" data-v2-return>Voltar ao motor clássico</button> <button type="button" data-v2-close>Fechar</button></p>`;
 const q=s=>dialog.querySelector('[data-v2-'+s+']');
 for(const label of dialog.querySelectorAll('label'))label.style.cssText='display:block;margin:12px 0';
 for(const slider of dialog.querySelectorAll('input[type=range]'))slider.style.cssText='display:block;width:100%';
 const status=q('status'),start=q('start'),play=q('play'),seek=q('seek');
 q('speed').value=String(settings.speed??1);q('pitch').checked=!!settings.pitch;
 q('bass').value=String(settings.bass??0);q('reverb').value=String((settings.reverb??0)/.7*.5);
 let ctx=null,engine=null,output=null,closed=false,starting=false,ready=false,timer=null,busy=false,dirty=false,seekBusy=false;
 let lastPosition=position;const abort=new AbortController();let feedAbort=null;
 function labels(){q('speed-value').textContent=Number(q('speed').value).toFixed(2)+'×';q('bass-value').textContent=Number(q('bass').value).toFixed(1)+' dB';q('reverb-value').textContent=Math.round(Number(q('reverb').value)*100)+'%'}
 labels();
 const disposeAudio=()=>{
  ready=false;feedAbort?.abort();feedAbort=null;engine?.close();engine=null;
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
 function fault(error){
  if(closed)return;
  if(engine&&ready)lastPosition=engine.snapshot.position;
  disposeAudio();play.disabled=true;seek.disabled=true;start.disabled=true;
  status.textContent='Motor interrompido. Volte ao clássico para continuar. '+(error?.message||'');
 }
 function check(){if(closed||!isCurrent())throw Error('Faixa substituída.')}
 function visibility(){if(document.hidden)dispose()}
 function pagehide(){dispose({restore:false})}
 function refresh(){
  if(closed)return;if(!isCurrent()){dispose({restore:false});return}
  if(!ready||!engine)return;
  if(engine.closed||ctx?.state==='closed'){fault(Error('Processamento interrompido.'));return}
  const s=engine.snapshot;lastPosition=s.position;
  if(!seekBusy)seek.value=String(s.position);
  q('diagnostics').textContent=s.streaming?'PCM progressivo · '+s.bufferedAhead.toFixed(2)+' s no buffer · '+s.underruns+' interrupções':'PCM integral · arquivo local';
  q('time').textContent=time(s.position)+' / '+time(s.duration);
  play.textContent=s.playing?'Pause':'Play';
  status.textContent=s.ended?'Faixa concluída.':s.buffering?'Bufferizando…':s.playing?'Engine 2.0 reproduzindo':'Pausado';
 }
 async function sync(){
  labels();dirty=true;if(busy||!ready||!engine)return;busy=true;
  try{while(dirty&&ready&&!closed){
   dirty=false;const e=engine;
   await e.setSpeed(Number(q('speed').value));
   await e.setPreservePitch(q('pitch').checked);
   await e.setEffects(Number(q('bass').value),Number(q('reverb').value));
  }}catch(error){fault(error)}finally{busy=false}
 }
 start.onclick=async()=>{
  if(starting||closed)return;starting=true;start.disabled=true;status.textContent='Preparando áudio local…';
  try{
   check();const Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)throw Error('AudioContext indisponível.');
   ctx=new Ctor();const active=ctx;await active.resume();check();
   const blob=file instanceof Blob?file:await (await fetch(url,{signal:abort.signal})).blob();
   check();if(!blob.size)throw fail();
   const wav=await openWavPCM(blob);check();let buffer=null;
   if(!wav){
    if(blob.size>INPUT_LIMIT||!Number.isFinite(duration)||duration<=0||duration*active.sampleRate*8>PCM_LIMIT_BYTES)throw fail();
    buffer=await active.decodeAudioData(await blob.arrayBuffer());check();
    if(buffer.numberOfChannels>2||buffer.length*buffer.numberOfChannels*4>PCM_LIMIT_BYTES)throw fail();
   }
   const sourceDuration=wav?.duration??buffer.duration;
   const e=await PCMEngineV2.create(active);
   if(closed||!isCurrent()){e.close();throw Error('Faixa substituída.')}
   engine=e;output=active.createGain();output.gain.value=Number(q('volume').value);e.connect(output);output.connect(active.destination);
   if(wav)await e.beginStream({sourceRate:wav.sourceRate,channelCount:wav.channelCount,totalFrames:wav.totalFrames,capacitySeconds:4});
   else await e.loadAudioBuffer(buffer);check();
   await e.seek(lastPosition>=sourceDuration?0:Math.max(0,lastPosition));check();
   if(wav){const controller=new AbortController();feedAbort=controller;
    void feedPCM(e,request=>wav.read(request),{signal:controller.signal,keepAlive:true}).catch(error=>{if(!controller.signal.aborted&&engine===e)fault(error)});
   }
   seek.max=String(sourceDuration);seek.disabled=false;play.disabled=false;ready=true;
   await sync();check();if(!ready)return;
   await e.play();refresh();
  }catch(error){fault(error)}finally{starting=false}
 };
 play.onclick=async()=>{if(!ready||!engine)return;try{
  if(engine.snapshot.playing)await engine.pause();else{if(engine.snapshot.ended)await engine.seek(0);await ctx.resume();await engine.play()}refresh()
 }catch(error){fault(error)}};
 seek.oninput=()=>{seekBusy=true;q('time').textContent=time(Number(seek.value))};
 seek.onchange=async()=>{q('return').disabled=true;try{if(ready){const result=await engine.seek(Number(seek.value));lastPosition=result.position}}catch(error){fault(error)}finally{seekBusy=false;q('return').disabled=false;refresh()}};
 for(const k of ['speed','pitch','bass','reverb'])q(k).oninput=()=>void sync();
 q('volume').oninput=()=>{if(output&&ctx)output.gain.setTargetAtTime(Number(q('volume').value),ctx.currentTime,.02)};
 q('return').onclick=()=>{if(!q('return').disabled)dispose({resume:true})};q('close').onclick=()=>dispose();
 dialog.addEventListener('cancel',e=>{e.preventDefault();dispose()});
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);
 document.body.append(dialog);try{dialog.showModal()}catch(error){dispose();throw error}
 timer=setInterval(refresh,100);
 return {dispose,dialog};
}

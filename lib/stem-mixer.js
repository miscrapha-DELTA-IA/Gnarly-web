/** Four *real separated media* tracks mixed through the ONE GNARLY AudioContext.
 * This never claims to run neural separation. Each supplied file is real.
 * The main HTMLAudio element remains playback clock and is gated while stems play.
 */
export const STEM_KINDS=Object.freeze(['vocal','drums','bass','other']);
export const STEM_LABELS=Object.freeze({vocal:'Voz',drums:'Bateria',bass:'Baixo',other:'Outros'});
export const STEM_PRESETS=Object.freeze({original:{vocal:1,drums:1,bass:1,other:1},karaoke:{vocal:0,drums:1,bass:1,other:1},acapella:{vocal:1,drums:0,bass:0,other:0},rhythm:{vocal:0,drums:1,bass:1,other:0}});
export function classifyStemFilename(name){const s=String(name||'').toLowerCase();if(/vocal|voice|voz|acapella/.test(s))return 'vocal';if(/drum|bateria|percuss/.test(s))return 'drums';if(/bass|baixo/.test(s))return 'bass';if(/other|outros|instrument|accompaniment/.test(s))return 'other';return null;}
export function mapStemFiles(files){const result={};for(const file of files){const type=classifyStemFilename(file.name);if(!type||result[type])throw Error(`Nome de arquivo não identificado ou repetido: ${file.name}. Use vocals, drums, bass e other.`);result[type]=file;}if(STEM_KINDS.some(k=>!result[k]))throw Error('Importe 4 arquivos: vocals, drums, bass e other.');return result;}
// A tiny post-fader meter; independent decoded audio, never the master FFT.
// Map -50..-8 dBFS to a display envelope, with quick attack / slower release.
export function stemMeterEnvelope(samples,previous=0,dt=50){
 let sum=0;
 for(let i=0;i<samples.length;i++){const x=samples[i];sum+=x*x}
 const rms=Math.sqrt(sum/Math.max(1,samples.length));
 const target=rms>0?Math.max(0,Math.min(1,(20*Math.log10(rms)+50)/42)):0;
 const alpha=1-Math.exp(-Math.max(0,Math.min(250,dt))/(target>previous?32:180));
 return Math.max(0,Math.min(1,previous+(target-previous)*alpha));
}
export class StemMixer{
 constructor(engine,clock){this.engine=engine;this.clock=clock;this.ready=false;this.entries=new Map();this.levels={...STEM_PRESETS.original};this.syncing=false;this.revision=0;this.lastCorrectionAt=0;this.activity=Object.fromEntries(STEM_KINDS.map(k=>[k,0]));this.lastMeterAt=null;}
 get ready(){return this.progressive?this.progressive.ready:this.importedReady;}
 set ready(value){this.importedReady=value;}
 async load(files){
  const mapped=mapStemFiles(files);this.clear();const version=this.revision;
  const controller=new AbortController();this.loadController=controller;
  try{
   await this.engine.resume({requireGraph:true});
   if(version!==this.revision)return false;
   for(const kind of STEM_KINDS){
    const el=new Audio();el.preload='auto';el.crossOrigin='anonymous';el.playsInline=true;
    const source=this.engine.ctx.createMediaElementSource(el),gain=this.engine.ctx.createGain();
    const analyser=this.engine.ctx.createAnalyser();analyser.fftSize=512;
    const samples=new Float32Array(analyser.fftSize);
    const url=URL.createObjectURL(mapped[kind]);this.entries.set(kind,{el,source,gain,url,analyser,samples});
    el.src=url;gain.gain.value=this.levels[kind];source.connect(gain);gain.connect(this.engine.input);gain.connect(analyser);
   }
   await Promise.all([...this.entries.values()].map(({el})=>new Promise((resolve,reject)=>{
    if(el.readyState>=1)return resolve();
    const cleanup=()=>{clearTimeout(timer);el.removeEventListener('loadedmetadata',ok);el.removeEventListener('error',fail);controller.signal.removeEventListener('abort',abort)};
    const ok=()=>{cleanup();resolve()};
    const fail=()=>{cleanup();reject(Error('Arquivo de Stems não pode ser decodificado.'))};
    const abort=()=>{cleanup();reject(Object.assign(Error('Carregamento cancelado'),{name:'AbortError'}))};
    const timer=setTimeout(fail,15000);
    el.addEventListener('loadedmetadata',ok,{once:true});el.addEventListener('error',fail,{once:true});
    controller.signal.addEventListener('abort',abort,{once:true});
    if(controller.signal.aborted)abort();else el.load();
   })));
   if(version!==this.revision)return false;
   const durations=[...this.entries.values()].map(({el})=>el.duration),duration=this.clock.duration||0;
   if(durations.some(d=>!Number.isFinite(d)||d<=0)||Math.max(...durations)-Math.min(...durations)>3||
      (duration&&durations.some(d=>Math.abs(d-duration)>3)))throw Error('Stems têm duração diferente da música original.');
   this.ready=true;this.engine.setOriginalGain(0);this.seek();
   if(!this.clock.paused&&!(await this.play()))return false;
   return version===this.revision&&this.ready;
  }catch(err){if(version!==this.revision)return false;this.clear();throw err;}
  finally{if(this.loadController===controller)this.loadController=null;}
 }
 resetActivity(){for(const k of STEM_KINDS)this.activity[k]=0;this.lastMeterAt=null;return this.activity;}
 sampleActivity(now=performance.now()){
  if(!this.ready||this.clock.paused||this.clock.seeking||this.engine.ctx?.state!=='running')return this.resetActivity();
  const dt=this.lastMeterAt===null?50:Math.max(0,now-this.lastMeterAt);
  this.lastMeterAt=now;
  for(const kind of STEM_KINDS){
   if(this.progressive){
    const meter=this.progressive.meters.get(kind);
    if(!this.progressive.groups.length||this.levels[kind]<=0){this.activity[kind]=0;continue;}
    meter.analyser.getFloatTimeDomainData(meter.samples);
    this.activity[kind]=stemMeterEnvelope(meter.samples,this.activity[kind],dt);
    continue;
   }
   const e=this.entries.get(kind);
   if(!e?.analyser||!e.samples||e.el.paused||e.el.seeking||e.el.ended||e.el.readyState<2||this.levels[kind]<=0){this.activity[kind]=0;continue}
   try{e.analyser.getFloatTimeDomainData(e.samples);this.activity[kind]=stemMeterEnvelope(e.samples,this.activity[kind],dt)}
   catch{this.activity[kind]=0}
  }
  return this.activity;
 }
 setLevel(kind,level){if(!STEM_KINDS.includes(kind))return;this.levels[kind]=Math.max(0,Math.min(2,Number(level)||0));this.progressive?.setLevel(kind,this.levels[kind]);const entry=this.entries.get(kind);if(entry)entry.gain.gain.setTargetAtTime(this.levels[kind],this.engine.ctx.currentTime,.025);}
 applyPreset(name){const p=STEM_PRESETS[name];if(!p)return false;for(const k of STEM_KINDS)this.setLevel(k,p[k]);return true;}
 seek(){
  if(this.progressive){this.progressive.stop();this.progressive.tick();return;}
  if(!this.ready)return;
  this.lastCorrectionAt=Date.now();
  const time=Math.max(0,Number(this.clock.currentTime)||0);
  for(const {el} of this.entries.values()){
   if(el.readyState>=1)try{el.currentTime=Math.min(time,el.duration||Infinity)}catch{}
  }
 }
 sync(){
  if(this.progressive){this.progressive.tick();return;}
  if(!this.ready||this.clock.paused||this.clock.seeking)return;
  // Chromium/Safari clocks are updated asynchronously. Seeking all four
  // stems every 250ms on 160ms jitter causes an audible repeated micro-loop.
  // Only correct a REAL sustained drift and never more than once per 3s.
  const t=Number(this.clock.currentTime)||0,now=Date.now();
  let drifted=false;
  for(const {el} of this.entries.values()){
   if(el.paused||el.readyState<1)continue;
   if(Math.abs(el.playbackRate-this.clock.playbackRate)>.001)
    el.playbackRate=this.clock.playbackRate;
   if(el.preservesPitch!==this.clock.preservesPitch)
    el.preservesPitch=this.clock.preservesPitch;
   if(Math.abs((el.currentTime||0)-t)>.65)drifted=true;
  }
  if(drifted&&now-this.lastCorrectionAt>=3000)this.seek();
 }
 async play(){
  if(this.progressive){this.progressive.tick();return true;}
  if(!this.ready)return false;
  const version=this.revision;this.seek();
  const results=await Promise.allSettled([...this.entries.values()].map(({el})=>Promise.resolve().then(()=>el.play())));
  if(version!==this.revision)return false;
  if(this.clock.paused){this.pause();return true}
  if(results.some(r=>r.status==='rejected')){this.clear();return false}
  return true;
 }
 pause(){this.progressive?.stop();for(const {el} of this.entries.values())el.pause();this.resetActivity();}
 clear(){this.progressive?.dispose();this.progressive=null;this.revision++;this.loadController?.abort();this.loadController=null;this.pause();for(const {el,source,gain,url,analyser} of this.entries.values()){el.removeAttribute('src');el.load();source.disconnect();gain.disconnect();analyser?.disconnect();URL.revokeObjectURL(url)}this.entries.clear();this.ready=false;this.engine.setOriginalGain(1);}
}

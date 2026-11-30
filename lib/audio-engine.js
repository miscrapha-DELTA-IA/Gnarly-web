/** GNARLY playback / DSP, modeled after NightcoreLab AudioEngineManager.
 *
 * iOS AVAudioEngine: player -> varispeed -> optional timePitch -> low shelf EQ
 * -> medium hall reverb -> peak limiter -> -1.5 dB output.
 *
 * Browsers cannot attach AVAudioUnitTimePitch or AVAudioUnitPeakLimiter to an
 * HTMLMediaElement. Native preservesPitch provides the browser-equivalent
 * tape-vs-stretch behavior; one persistent Web Audio graph implements the
 * EQ/reverb/mastering stages. Never rebuild the graph on slider input.
 */
export function isIOSWebKitAudioDevice(device={}){
 const ua=String(device.userAgent||''),platform=String(device.platform||'');
 return /iPad|iPhone|iPod/i.test(ua)||(platform==='MacIntel'&&Number(device.maxTouchPoints)>1);
}
export function prefersNativeBackgroundAudio(device={},priority=true){
 return Boolean(priority)&&isIOSWebKitAudioDevice(device);
}
const clip=(value,min,max,fallback)=>{
 const number=Number(value);
 return Number.isFinite(number)?Math.max(min,Math.min(max,number)):fallback;
};
export const OUTPUT_HEADROOM_DB=-1.5;
export const BASS_FREQUENCY_HZ=120;
export const REVERB_MAX_WET=.5; // Swift AVAudioUnitReverb wetDryMix 0…50%
export function playbackDSPPlan(speed=1,preservePitch=true){
 const rate=clip(speed,.5,2,1),keep=Boolean(preservePitch);
 // Swift's playbackRates(): keep pitch -> time stretch; tape effect ->
 // varispeed only. Web Audio has no equivalent built-in high quality
 // timePitch node; the native media decoder decides stretch quality.
 return {speed:rate,preservePitch:keep,tapeRate:keep?1:rate,stretchRate:keep?rate:1};
}
export function masteringLevels({bass=0,reverb=0}={}){
 const bassDB=clip(bass,0,12,0),uiWet=clip(reverb,0,.7,0);
 const wet=uiWet/.7*REVERB_MAX_WET;
 return {bassDB,wet,dry:1-wet,eqCompensation:Math.pow(10,-bassDB/20),
  outputGain:Math.pow(10,OUTPUT_HEADROOM_DB/20)};
}
// Replace pending ramps instead of stacking control events during a drag.
const automationTargets=new WeakMap();
function smooth(param,value,ctx,seconds=.022){
 if(!param||automationTargets.get(param)===value)return;
 automationTargets.set(param,value);
 if(typeof param.setTargetAtTime==='function'){
  const now=ctx.currentTime;
  try{
   if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);
   else param.cancelScheduledValues?.(now);
  }catch{param.cancelScheduledValues?.(now)}
  param.setTargetAtTime(value,now,seconds);
 }else param.value=value;
}
// Finite, damped hall reflections. No feedback path: a bounded input cannot
// excite a self-sustaining tail, even during decoder rate changes on WebKit.
// The positive tap weights sum to less than unity at every frequency.
export const HALL_TAPS=Object.freeze([
 [.029,.19],[.053,.16],[.089,.13],[.157,.09],[.293,.055],[.487,.025]
].map(Object.freeze));
export const HALL_MAX_GAIN=HALL_TAPS.reduce((sum,tap)=>sum+tap[1],0);
export function createAlgorithmicHall(ctx){
 const input=ctx.createGain(),sum=ctx.createGain(),damping=ctx.createBiquadFilter();
 input.gain.value=1;sum.gain.value=1;
 damping.type='lowpass';damping.frequency.value=3800;
 if(damping.Q)damping.Q.value=0;
 input.connect(damping);
 const voices=[];
 for(const [delaySeconds,level] of HALL_TAPS){
  const delay=ctx.createDelay(.7),tap=ctx.createGain();
  delay.delayTime.value=delaySeconds;tap.gain.value=level;
  damping.connect(delay);delay.connect(tap);tap.connect(sum);
  voices.push({delay,tap});
 }
 return {input,output:sum,voices};
}
// WaveShaper clamps samples outside [-1,1]. Identity within the range;
// the downstream fixed headroom bounds the digital output even if the
// compressor attack has not reacted yet. This is not an SPL/true-peak meter.
export function peakCeilingCurve(){
 return Float32Array.from([-1,0,1]);
}
export class WebAudioEngine{
 constructor(element,{device=globalThis.navigator,backgroundPriority=true}={}){
  this.audio=element;this.ctx=null;this.analyser=null;this.energy=0;
  this.spectrum={bass:0,mid:0,treble:0,beat:0,energy:0};
  this.speed=1;this.keepOriginalPitch=true;this.reverb=0;this.bass=0;this.device=device;
  // On iOS: native HTMLMediaElement keeps headset/lock-screen background
  // audio until the user explicitly requests DSP or Stems/DJ graph operation.
  this.nativeTransport=prefersNativeBackgroundAudio(device,backgroundPriority);
  this.reverbConnected=false;
  this.hall=null;
  // Transport gate is independent of the mastering gain: effect automation
  // must never re-open audio when the listener pressed Pause.
  this.transportPaused=Boolean(element?.paused);
  this.transportGain=null;this.resumePending=null;
  this.outputFault=null;this.outputLastCheck=0;this.outputRepeat=0;this.outputHot=0;
 }
 setBackgroundPriority(priority=true){
  const next=prefersNativeBackgroundAudio(this.device,priority);
  // MediaElementAudioSourceNode permanently claims the element. Do not
  // flip back to native playback without replacing the media element.
  if(this.ctx&&this.nativeTransport!==next)return false;
  this.nativeTransport=next;return true;
 }
 async resume({requireGraph=false}={}){
  if(this.nativeTransport&&!requireGraph)return; // background survives on iOS
  if(!this.ctx){
   const Ctor=globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext;
   if(!Ctor)throw new Error('Web Audio indisponível neste navegador');
   const ctx=new Ctor();
   // Single persistent connection. Source attachment must not happen each
   // time Speed/Pitch/Bass/Reverb changes; that causes audible discontinuity.
   // Construct and configure the graph before claiming the media element.
   // A node construction error must not permanently mute native playback.
   let src=null;
   const sourceGain=ctx.createGain(),input=ctx.createGain();
   const bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=BASS_FREQUENCY_HZ;
   if(bass.Q)bass.Q.value=.707;
   const eqOutput=ctx.createGain();
   const dry=ctx.createGain(),wet=ctx.createGain();
   const levels=masteringLevels({bass:this.bass,reverb:this.reverb});
   bass.gain.value=levels.bassDB;eqOutput.gain.value=levels.eqCompensation;
   dry.gain.value=levels.dry;wet.gain.value=levels.wet;
   const hall=createAlgorithmicHall(ctx);
   const mix=ctx.createGain();
   const limiter=ctx.createDynamicsCompressor();
   // Approximate AVAudioUnit PeakLimiter, rather than unbounded 12 dB bass
   // plus a second wet output that could hard-clip on headphone devices.
   limiter.threshold.value=-2;
   limiter.knee.value=0;
   limiter.ratio.value=16;
   limiter.attack.value=.003;
   limiter.release.value=.08;
   const master=ctx.createGain(),transport=ctx.createGain();
   const ceiling=typeof ctx.createWaveShaper==='function'?ctx.createWaveShaper():null;
   if(ceiling){ceiling.curve=peakCeilingCurve();ceiling.oversample='none'}
   master.gain.value=Math.pow(10,OUTPUT_HEADROOM_DB/20);
   transport.gain.value=this.transportPaused?0:1;
   const analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.86;

   sourceGain.connect(input);
   input.connect(bass);
   bass.connect(eqOutput);
   eqOutput.connect(dry);dry.connect(mix);
   // Built once. Its INPUT is enabled only when the user requests reverb;
   // the stereo dry/wet mix and algorithmic delay graph never reconstruct.
   const hallSend=ctx.createGain();hallSend.gain.value=levels.wet>0?1:0;
   eqOutput.connect(hallSend);hallSend.connect(hall.input);
   hall.output.connect(wet);wet.connect(mix);
   mix.connect(limiter);
   if(ceiling){limiter.connect(ceiling);ceiling.connect(master)}else limiter.connect(master);
   master.connect(transport);transport.connect(analyser);analyser.connect(ctx.destination);
   src=this.nativeTransport?null:ctx.createMediaElementSource(this.audio);
   if(src)src.connect(sourceGain);
   this.ctx=ctx;this.mediaSource=src;this.sourceGain=sourceGain;this.input=input;
   this.bassNode=bass;this.eqOutput=eqOutput;
   this.dry=dry;this.wet=wet;this.hall=hall;this.hallSend=hallSend;this.masterMix=mix;
   this.limiter=limiter;this.ceiling=ceiling;this.masterGain=master;this.transportGain=transport;
   this.analyser=analyser;this.samples=new Uint8Array(analyser.frequencyBinCount);
   this.outputFrame=new Float32Array(analyser.fftSize);this.previousOutputFrame=new Float32Array(analyser.fftSize);
   this.setBass(this.bass);this.setReverb(this.reverb);
  }
  await this.resumeContext();
 }
 async resumeContext(){
  const ctx=this.ctx;if(!ctx||ctx.state==='running'||ctx.state==='closed')return;
  if(this.resumePending)return this.resumePending;
  const pending=Promise.resolve(ctx.resume()).finally(()=>{if(this.resumePending===pending)this.resumePending=null});
  this.resumePending=pending;return pending;
 }
 /** Opt-in iOS Studio. There is only ONE MediaElementAudioSourceNode.
  * Never detach the current HTMLAudioElement and create a new one just
  * because two effects are combined. Caller serializes this operation.
  */
 async enableStudioEffects(){
  if(!this.nativeTransport){await this.resume();return true}
  const Ctor=globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext;
  if(!this.ctx&&!Ctor)return false;
  if(!this.ctx){
   this.nativeTransport=false;
   try{await this.resume();return true}
   catch(error){if(!this.mediaSource)this.nativeTransport=true;throw error}
  }
  // Stems/DJ may have initialized a graph without claiming native audio.
  if(!this.mediaSource){
   this.mediaSource=this.ctx.createMediaElementSource(this.audio);
   this.mediaSource.connect(this.sourceGain);
  }
  this.nativeTransport=false;
  await this.resumeContext();
  this.setBass(this.bass);this.setReverb(this.reverb);
  return true;
 }
 /** Silence all song, stem and reverb output on transport Pause without
  * suspending/closing the shared context or rebuilding nodes on Resume.
  * The MediaElement owns the authoritative transport state.
  */
 setTransportPaused(paused=true){
  this.transportPaused=!!paused;
  if(!paused&&this.outputFault){this.transportPaused=true;return;}
  const gain=this.transportGain?.gain,ctx=this.ctx;
  if(!gain||!ctx)return;
  smooth(gain,this.transportPaused?0:1,ctx,this.transportPaused?.006:.012);
 }
 setOriginalGain(level=1){
  const gain=clip(level,0,1,1);
  if(this.nativeTransport){this.audio.muted=gain<=0;return}
  if(this.sourceGain)smooth(this.sourceGain.gain,gain,this.ctx,.018);
 }
 setSpeed(value,preservePitch=true,{persistDefault=true}={}){
  const plan=playbackDSPPlan(value,preservePitch);
  this.speed=plan.speed;this.keepOriginalPitch=plan.preservePitch;
  // Write pitch BEFORE playbackRate, and only through ONE supported
  // property: legacy vendor aliases may reference the SAME decoder internals.
  // Never toggle all three, which can create redundant stretch resets.
  const pitchKeys=('preservesPitch' in this.audio)?['preservesPitch']:
   (('webkitPreservesPitch' in this.audio)?['webkitPreservesPitch']:
    (('mozPreservesPitch' in this.audio)?['mozPreservesPitch']:['preservesPitch']));
  for(const key of pitchKeys){
   if(key in this.audio||key==='preservesPitch'){
    try{if(this.audio[key]!==plan.preservePitch)this.audio[key]=plan.preservePitch}catch{}
   }
  }
  // Keep the browser's load-time default at 1x. Retaining an earlier
  // Nightcore/Slowed value here can accelerate the NEXT recording after its
  // decoder resets, even when the listener has switched back to Original.
  // The saved creative speed lives in this.speed and is restored on metadata,
  // Play and ratechange; playbackRate is its only active decoder control.
  // Never write defaultPlaybackRate during playback (decoder glitch risk).
  try{if(persistDefault&&this.audio.paused!==false&&
    this.audio.defaultPlaybackRate!==1)
    this.audio.defaultPlaybackRate=1}catch{}
  try{if(this.audio.playbackRate!==plan.speed)this.audio.playbackRate=plan.speed}catch{}
 }
 restoreSpeed(){this.setSpeed(this.speed,this.keepOriginalPitch)}
 setReverb(value){
  this.reverb=clip(value,0,.7,0);
  if(!this.ctx||!this.wet)return;
  const levels=masteringLevels({bass:this.bass,reverb:this.reverb});
  // No graph topology edits on slider input, including zero crossings.
  this.reverbConnected=levels.wet>0;
  smooth(this.hallSend.gain,this.reverbConnected?1:0,this.ctx);
  smooth(this.wet.gain,levels.wet,this.ctx);
  smooth(this.dry.gain,levels.dry,this.ctx);
 }
 setBass(value){
  this.bass=clip(value,0,12,0);
  if(!this.ctx||!this.bassNode)return;
  const levels=masteringLevels({bass:this.bass,reverb:this.reverb});
  smooth(this.bassNode.gain,levels.bassDB,this.ctx,.03);
  smooth(this.eqOutput.gain,levels.eqCompensation,this.ctx,.03);
  smooth(this.masterGain.gain,levels.outputGain,this.ctx,.03);
 }
 // Best-effort main-thread fail-stop for sustained, repeated loud PCM or
 // non-finite output. It cannot guarantee detection of device/driver loops.
 inspectOutput(now){
  if(this.outputFault||!this.analyser||!this.outputFrame||!this.previousOutputFrame||
    this.ctx?.state!=='running'||this.transportPaused||this.audio.paused||
    !(this.bass>0||this.reverb>0)||typeof this.analyser.getFloatTimeDomainData!=='function'){
   this.outputRepeat=0;this.outputHot=0;this.outputLastCheck=0;return null;
  }
  if(now-this.outputLastCheck<180)return null;
  const previousCheck=this.outputLastCheck;this.outputLastCheck=now;
  this.analyser.getFloatTimeDomainData(this.outputFrame);
  let sum=0,hot=0,same=previousCheck>0,reason=null;
  for(let i=0;i<this.outputFrame.length;i++){
   const x=this.outputFrame[i];if(!Number.isFinite(x)){reason='nonfinite';break}
   sum+=x*x;if(Math.abs(x)>.83)hot++;
   if(x!==this.previousOutputFrame[i])same=false;
  }
  const loud=Math.sqrt(sum/this.outputFrame.length)>.25;
  this.outputRepeat=same&&loud?this.outputRepeat+1:0;
  this.outputHot=hot/this.outputFrame.length>.85?this.outputHot+1:0;
  this.previousOutputFrame.set(this.outputFrame);
  if(!reason&&this.outputRepeat>=3)reason='repeated-loud-buffer';
  if(!reason&&this.outputHot>=3)reason='sustained-saturation';
  if(!reason)return null;
  this.outputFault=reason;this.transportPaused=true;
  const gain=this.transportGain?.gain;
  if(gain){gain.cancelScheduledValues?.(this.ctx.currentTime);gain.setValueAtTime?.(0,this.ctx.currentTime);gain.value=0;automationTargets.delete(gain)}
  return reason;
 }
 acknowledgeOutputFault(){
  this.outputFault=null;this.outputRepeat=0;this.outputHot=0;this.outputLastCheck=0;
 }
 sampleSpectrum(){
  const s=this.spectrum;
  if(!this.analyser||this.ctx?.state!=='running'){
   s.bass=s.mid=s.treble=s.beat=s.energy=0;return s;
  }
  this.analyser.getByteFrequencyData(this.samples);
  const band=(start,end,div)=>{
   let sum=0;for(let i=start;i<Math.min(end,this.samples.length);i++)sum+=this.samples[i];
   return Math.min(1,sum/Math.max(1,end-start)/div)
  };
  const bass=band(1,6,138),mid=band(6,32,126),treble=band(32,112,118);
  const old=s.bass;
  s.bass=.72*s.bass+.28*bass;s.mid=.79*s.mid+.21*mid;s.treble=.82*s.treble+.18*treble;
  s.energy=Math.min(1,.5*s.bass+.34*s.mid+.16*s.treble);
  s.beat=Math.max(0,Math.min(1,Math.max(bass-old*1.25,0)*2.4));
  this.energy=s.energy;return s;
 }
}

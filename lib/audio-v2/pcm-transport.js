// GNARLY Engine 2.0 v0.6: bounded, allocation-free PCM render core.
import {buildSincTable,SINC_TAPS,SINC_PHASES,SINC_BANKS,SINC_TABLE_SIZE} from './sinc-resampler.js';
import {StretchGrains} from './stretch-grains.js';
import {MasterDSP,DSP_HEADROOM} from './master-dsp.js';
import {PCMRing,streamFormat} from './pcm-ring.js';
export const PCM_LIMIT_BYTES=64*1024*1024;
export const FADE_SECONDS=.005;
export const STEM_ORDER=Object.freeze(['vocals','drums','bass','other']);
export class PCMTransport {
 constructor(outputRate){
  if(!Number.isFinite(outputRate)||outputRate<8000||outputRate>192000)throw RangeError('output rate');
  this.outputRate=outputRate;this.channels=[];this.sourceRate=outputRate;
  this.position=0;this.frames=0;this.rate=1;this.targetRate=1;this.rateStep=0;this.rampLeft=0;
  this.playing=false;this.ended=false;this.gain=DSP_HEADROOM;this.table=null;
  this.fadeFrames=Math.max(1,Math.round(outputRate*FADE_SECONDS));
  this.fadeCurve=new Float32Array(this.fadeFrames+1);
  for(let i=0;i<=this.fadeFrames;i++)this.fadeCurve[i]=.5-.5*Math.cos(Math.PI*i/this.fadeFrames);
  this.fadeLeft=0;this.lastL=0;this.lastR=0;this.fromL=0;this.fromR=0;
  this.mode='tape';this.pitchSemitones=0;this.pitchRate=1;
  this.ring=null;this.streamEpoch=0;this.buffering=false;this.underruns=0;
  this.stems=false;this.stemGain=new Float64Array(4).fill(1);this.stemTarget=new Float64Array(4).fill(1);
  this.stemFrame=new Float64Array(8);this.stemFirst=new Float64Array(8);this.stemMeter=new Float64Array(4);
  this.faderAlpha=1-Math.exp(-1/(.015*outputRate));this.meterAlpha=1-Math.exp(-1/(.05*outputRate));
  this.dsp=new MasterDSP(outputRate);this.stretch=new StretchGrains(outputRate);this.sampleL=0;this.sampleR=0;
 }
 load(channels,sourceRate,table){
  if(!Array.isArray(channels)||channels.length<1||channels.length>2||
     !Number.isFinite(sourceRate)||sourceRate<8000||sourceRate>192000)throw RangeError('PCM format');
  const frames=channels[0]?.length;
  if(!frames||frames*channels.length*4>PCM_LIMIT_BYTES||
     channels.some(c=>!(c instanceof Float32Array)||c.length!==frames))throw RangeError('PCM size/alignment');
  if(table===undefined)table=buildSincTable(sourceRate,this.outputRate);
  if(!(table instanceof Float32Array)||table.length!==SINC_TABLE_SIZE)throw RangeError('sinc table');
  this.beginFade();this.stems=false;this.stemMeter.fill(0);this.ring=null;this.streamEpoch++;this.buffering=false;this.underruns=0;this.table=table;this.channels=channels;this.sourceRate=sourceRate;this.frames=frames;this.position=0;
  this.playing=false;this.ended=false;this.rate=this.targetRate;this.rampLeft=0;
  this.stretch.load(channels,sourceRate);this.dsp.reset();
 }
 beginStream(options,table,storage){
  const format=streamFormat(options);
  if(!(table instanceof Float32Array)||table.length!==SINC_TABLE_SIZE)throw RangeError('sinc table');
  const ring=new PCMRing(format,storage);
  this.firstStemSample=null;this.beginFade();this.stems=format.layout==='stems';this.stemMeter.fill(0);this.stemGain.set(this.stemTarget);this.ring=ring;this.streamEpoch++;this.buffering=false;this.underruns=0;
  this.channels=ring.channels;this.table=table;this.sourceRate=format.sourceRate;this.frames=format.totalFrames;this.position=0;
  this.playing=false;this.ended=false;this.rate=this.targetRate;this.rampLeft=0;
  this.stretch.load(this.channels,this.sourceRate,ring);this.dsp.reset();
 }
 appendPCM(epoch,startFrame,channels,blend){
  if(!this.ring||epoch!==this.streamEpoch)throw RangeError('stale stream epoch');
  this.ring.reclaim(this.position);this.ring.append(startFrame,channels,blend);
 }
 streamReady(){
  if(!this.ring)return true;
  const threshold=this.buffering?Math.max(this.ring.lookahead,Math.ceil(this.sourceRate*.25*Math.max(1,this.rate,this.targetRate))):this.ring.lookahead;
  if(this.ring.ready(this.position,threshold)){
   if(this.buffering){this.buffering=false;this.beginFade();this.stretch.reset()}
   return true;
  }
  if(!this.buffering){this.buffering=true;this.underruns++;this.beginFade();this.stretch.reset();this.dsp.reset()}
  return false;
 }
 beginFade(){this.fromL=this.lastL;this.fromR=this.lastR;this.fadeLeft=this.fadeFrames}
 setRate(value){
  if(!Number.isFinite(value)||value<.5||value>2)throw RangeError('rate');
  if(value===this.targetRate)return;
  this.targetRate=value;
  if(!this.playing){this.rate=value;this.rampLeft=0;return}
  this.rampLeft=Math.max(1,Math.round(this.outputRate*.012));
  this.rateStep=(value-this.rate)/this.rampLeft;
 }
 setPitchMode(mode,semitones=0){
  if(mode!=='tape'&&mode!=='stretch')throw RangeError('pitch mode');
  if(!Number.isFinite(semitones)||semitones< -12||semitones>12)throw RangeError('pitch semitones');
  if(mode!==this.mode){this.beginFade();this.stretch.reset()}
  this.mode=mode;this.pitchSemitones=mode==='tape'?0:semitones;this.pitchRate=2**(this.pitchSemitones/12);
 }
 setControls({speed,mode,semitones=0,bassDB,reverb,levels}){
  // Validate the complete transaction before changing any target.
  if(!Number.isFinite(speed)||speed<.5||speed>2||!['tape','stretch'].includes(mode)||
     !Number.isFinite(semitones)||semitones< -12||semitones>12||
     !Number.isFinite(bassDB)||bassDB<0||bassDB>12||
     !Number.isFinite(reverb)||reverb<0||reverb>.5||
     (levels!==undefined&&(!Array.isArray(levels)||levels.length!==4||levels.some(v=>!Number.isFinite(v)||v<0||v>2))))
   throw RangeError('controls transaction');
  this.setRate(speed);this.setPitchMode(mode,semitones);this.setEffects(bassDB,reverb);
  if(levels)for(let i=0;i<4;i++)this.setStemLevel(STEM_ORDER[i],levels[i]);
 }
 setEffects(bassDB,reverb){this.dsp.setEffects(bassDB,reverb)}
 setStemLevel(kind,value){
  const index=STEM_ORDER.indexOf(kind==='vocal'?'vocals':kind);
  if(index<0||!Number.isFinite(value)||value<0||value>2)throw RangeError('stem level');
  this.stemTarget[index]=value;if(!this.playing)this.stemGain[index]=value;
 }
 mixStemFrame(weight=1){
  let l=0,r=0;
  for(let k=0;k<4;k++){
   const i=k*2;let g=this.stemGain[k];g+=(this.stemTarget[k]-g)*this.faderAlpha;
   if(Math.abs(g-this.stemTarget[k])<1e-6)g=this.stemTarget[k];this.stemGain[k]=g;
   const a=(this.stemFrame[i]+(this.stemFirst[i]-this.stemFrame[i])*weight)*g;
   const b=(this.stemFrame[i+1]+(this.stemFirst[i+1]-this.stemFrame[i+1])*weight)*g;
   l+=a;r+=b;this.stemMeter[k]+=((a*a+b*b)*.5-this.stemMeter[k])*this.meterAlpha;
  }
  this.sampleL=l;this.sampleR=r;
 }
 seek(seconds){
  if(!Number.isFinite(seconds))throw RangeError('seek');
  this.firstStemSample=null;this.beginFade();this.stretch.reset();this.dsp.reset();this.stemMeter.fill(0);
  this.position=Math.max(0,Math.min(this.frames,seconds*this.sourceRate));
  this.ended=this.position>=this.frames&&this.frames>0;
  if(this.ended)this.playing=false;
  if(this.ring){this.streamEpoch++;this.ring.reset(this.position);this.buffering=this.playing}
 }
 play(){if(!this.playing&&this.frames&&this.position<this.frames){this.beginFade();this.stretch.reset();this.playing=true;this.ended=false;this.buffering=!!this.ring}}
 pause(){if(this.playing){this.beginFade();this.playing=false;this.buffering=false;this.rate=this.targetRate;this.rampLeft=0;this.dsp.reset()}}
 readFrame(position,rate){
  const pcmL=this.channels[0],pcmR=this.channels[1],table=this.table,ring=this.ring;
  let l=0,r=0;
  if(this.stems)this.stemFrame.fill(0);
    const a=Math.floor(position),phase=(position-a)*SINC_PHASES;
    const p=Math.min(SINC_PHASES-1,Math.floor(phase)),pf=phase-p;
    const bank=(rate-.5)*(SINC_BANKS-1)/1.5;
    const b=Math.max(0,Math.min(SINC_BANKS-2,Math.floor(bank))),bf=Math.max(0,Math.min(1,bank-b));
    const o=(b*(SINC_PHASES+1)+p)*SINC_TAPS,bankStride=(SINC_PHASES+1)*SINC_TAPS;
    const start=a-(SINC_TAPS/2-1);
    // Clip valid taps once and walk the ring in order, avoiding modulo and
    // two range checks for every tap of every output frame.
    const first=Math.max(0,-start,ring?ring.start-start:0);
    const last=Math.min(SINC_TAPS,this.frames-start,ring?ring.end-start:SINC_TAPS);
    let index=ring?(start+first)%ring.capacity:start+first;
    for(let k=first;k<last;k++){

     const c0=table[o+k],c1=table[o+k+SINC_TAPS];
     const c2=table[o+k+bankStride],c3=table[o+k+bankStride+SINC_TAPS];
     const lo=c0+(c1-c0)*pf,hi=c2+(c3-c2)*pf,c=lo+(hi-lo)*bf;
     if(this.stems){for(let ch=0;ch<8;ch++){const x=this.channels[ch][index];if(Number.isFinite(x))this.stemFrame[ch]+=Math.max(-4,Math.min(4,x))*c}}
     else{const x=pcmL[index];if(Number.isFinite(x))l+=x*c;
     if(pcmR){const y=pcmR[index];if(Number.isFinite(y))r+=y*c}}
     index++;if(ring&&index===ring.capacity)index=0;
    }
    if(!pcmR)r=l;

  if(this.stems && ring?.blend){
   const wet=ring.blend[Math.max(0,Math.min(this.frames-1,a))%ring.capacity]/255;
   if(wet<1){
    for(let ch=0;ch<8;ch+=2){
     l+=this.stemFrame[ch]*(1-wet);r+=this.stemFrame[ch+1]*(1-wet);
     this.stemFrame[ch]*=wet;this.stemFrame[ch+1]*=wet;
    }
   }
  }
  this.sampleL=l;this.sampleR=r;
 }
 render(outputs){
  if(!outputs.length)return;
  const left=outputs[0],right=outputs[1],n=left.length,ratio=this.sourceRate/this.outputRate;
  for(let i=0;i<n;i++){
   let l=0,r=0;
   if(this.playing&&this.position<this.frames&&this.streamReady()){
    if(this.mode==='stretch'){
     const g=this.stretch;g.next(this.position,this.pitchRate);
     this.readFrame(g.primary,g.primaryRate);l=this.sampleL;r=this.sampleR;
     if(this.stems){this.stemFirst.set(this.stemFrame);if(g.weight<1)this.readFrame(g.secondary,g.secondaryRate);const dryL=this.sampleL+(l-this.sampleL)*g.weight,dryR=this.sampleR+(r-this.sampleR)*g.weight;this.mixStemFrame(g.weight);l=this.sampleL+dryL;r=this.sampleR+dryR}
     else if(g.weight<1){
      this.readFrame(g.secondary,g.secondaryRate);
      l=this.sampleL+(l-this.sampleL)*g.weight;r=this.sampleR+(r-this.sampleR)*g.weight;
     }
    }else{this.readFrame(this.position,this.rate);l=this.sampleL;r=this.sampleR;if(this.stems){this.stemFirst.set(this.stemFrame);this.mixStemFrame();l+=this.sampleL;r+=this.sampleR}}
    if(this.firstStemSample===null && this.stems && this.ring?.blend && (this.sampleL||this.sampleR) &&
       (this.stemMeter[0]||this.stemMeter[1]||this.stemMeter[2]||this.stemMeter[3])){
     this.firstStemSample={position:this.position,outputFrame:(globalThis.currentFrame||0)+i,epoch:this.streamEpoch,
       rms:Array.from(this.stemMeter,v=>Math.sqrt(v))};
    }
    // Fade the natural end without extending the source duration.
    const remain=(this.frames-this.position)/(this.rate*ratio);
    const edge=this.fadeCurve[Math.min(this.fadeFrames,Math.max(0,Math.floor(remain-1)))];
    this.dsp.process(l,r);l=this.dsp.left*edge;r=this.dsp.right*edge;
    if(this.rampLeft>0){this.rate+=this.rateStep;if(--this.rampLeft===0)this.rate=this.targetRate}
    this.position=Math.min(this.frames,this.position+this.rate*ratio);
    if(this.position>=this.frames){this.playing=false;this.buffering=false;this.ended=true;this.fadeLeft=0;this.dsp.reset();l=0;r=0}
   }
   else if(this.stems)this.stemMeter.fill(0);
   if(this.fadeLeft>0){
    const w=this.fadeCurve[this.fadeFrames-this.fadeLeft];this.fadeLeft--;
    l=this.fromL+(l-this.fromL)*w;r=this.fromR+(r-this.fromR)*w;
   }
   this.lastL=Number.isFinite(l)?Math.max(-this.gain,Math.min(this.gain,l)):0;
   this.lastR=Number.isFinite(r)?Math.max(-this.gain,Math.min(this.gain,r)):0;
   left[i]=this.lastL;if(right)right[i]=this.lastR;
   for(let ch=2;ch<outputs.length;ch++)outputs[ch][i]=0;
  }
  if(this.ring)this.ring.reclaim(this.position);
 }
 get currentTime(){return this.position/this.sourceRate}
 get duration(){return this.frames/this.sourceRate}
}

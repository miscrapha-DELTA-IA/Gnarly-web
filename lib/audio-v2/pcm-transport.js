// GNARLY Engine 2.0 alpha: allocation-free PCM render core.
// Position is measured in source frames, independent of wall-clock/HTMLAudio.
export const PCM_LIMIT_BYTES=64*1024*1024;
export class PCMTransport {
 constructor(outputRate){
  if(!Number.isFinite(outputRate)||outputRate<8000||outputRate>192000)throw RangeError('output rate');
  this.outputRate=outputRate;this.channels=[];this.sourceRate=outputRate;
  this.position=0;this.frames=0;this.rate=1;this.targetRate=1;this.rateStep=0;this.rampLeft=0;
  this.playing=false;this.ended=false;this.gain=10**(-1.5/20);
 }
 load(channels,sourceRate){
  if(!Array.isArray(channels)||channels.length<1||channels.length>2||
     !Number.isFinite(sourceRate)||sourceRate<8000||sourceRate>192000)throw RangeError('PCM format');
  const frames=channels[0]?.length;
  if(!frames||frames*channels.length*4>PCM_LIMIT_BYTES||
     channels.some(c=>!(c instanceof Float32Array)||c.length!==frames))throw RangeError('PCM size/alignment');
  this.channels=channels;this.sourceRate=sourceRate;this.frames=frames;this.position=0;
  this.playing=false;this.ended=false;this.rate=this.targetRate;this.rampLeft=0;
 }
 setRate(value){
  if(!Number.isFinite(value)||value<.5||value>2)throw RangeError('rate');
  if(value===this.targetRate)return;
  this.targetRate=value;
  if(!this.playing){this.rate=value;this.rampLeft=0;return}
  this.rampLeft=Math.max(1,Math.round(this.outputRate*.025));
  this.rateStep=(value-this.rate)/this.rampLeft;
 }
 seek(seconds){
  if(!Number.isFinite(seconds))throw RangeError('seek');
  this.position=Math.max(0,Math.min(this.frames,seconds*this.sourceRate));
  this.ended=this.position>=this.frames&&this.frames>0;
  if(this.ended)this.playing=false;
 }
 play(){if(this.frames&&this.position<this.frames){this.playing=true;this.ended=false}}
 pause(){this.playing=false}
 render(outputs){
  for(const out of outputs)out.fill(0);
  if(!this.playing||!this.frames||!outputs.length)return;
  const n=outputs[0].length,ratio=this.sourceRate/this.outputRate;
  for(let i=0;i<n;i++){
   if(this.position>=this.frames){this.position=this.frames;this.playing=false;this.ended=true;break}
   const a=Math.floor(this.position),b=Math.min(a+1,this.frames-1),f=this.position-a;
   for(let ch=0;ch<outputs.length;ch++){
    const pcm=this.channels[Math.min(ch,this.channels.length-1)];
    const x=pcm[a]+(pcm[b]-pcm[a])*f;
    outputs[ch][i]=Number.isFinite(x)?Math.max(-1,Math.min(1,x))*this.gain:0;
   }
   if(this.rampLeft>0){this.rate+=this.rateStep;if(--this.rampLeft===0)this.rate=this.targetRate}
   this.position=Math.min(this.frames,this.position+this.rate*ratio);
  }
  if(this.position>=this.frames){this.playing=false;this.ended=true}
 }
 get currentTime(){return this.position/this.sourceRate}
 get duration(){return this.frames/this.sourceRate}
}

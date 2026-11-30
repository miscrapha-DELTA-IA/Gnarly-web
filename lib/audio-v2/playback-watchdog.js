// Local watchdog: distinguish progress stalls from explicit pause and buffering.
// Never automatically resume a potentially faulty audio output.
export class PlaybackWatchdog{
 constructor({stallMs=2500,bufferMs=12000}={}){
  this.stallMs=stallMs;this.bufferMs=bufferMs;this.reset();
 }
 reset(){this.position=null;this.lastProgress=null;this.bufferSince=null;this.reason=null;this.epoch=null}
 sample(s,now){
  if(this.reason)return this.reason;
  if(!s||!Number.isFinite(now)||!Number.isFinite(s.position)||!s.playing||s.ended){this.reset();return null}
  if(this.epoch!==s.streamEpoch||this.position===null||s.position<this.position-.05){
   this.reset();this.epoch=s.streamEpoch;this.position=s.position;this.lastProgress=now;
  }
  if(s.buffering){
   this.bufferSince??=now;this.lastProgress=now;this.position=s.position;
   if(now-this.bufferSince>=this.bufferMs)this.reason='buffer_timeout';
   return this.reason;
  }
  this.bufferSince=null;
  if(Math.abs(s.position-this.position)>.002){this.position=s.position;this.lastProgress=now}
  else if(now-this.lastProgress>=this.stallMs)this.reason='clock_stalled';
  return this.reason;
 }
}
export function localPlaybackReport({snapshot,startMs,firstMs,elapsedMs,reason,sourceKind,contextRate}){
 const s=snapshot||{};
 const number=x=>Number.isFinite(x)?x:null;
 return {version:'2.0.0-rc.1',sourceKind,contextRate:number(contextRate),
  startupMs:number(firstMs===null?null:firstMs-startMs),sessionMs:number(elapsedMs),
  duration:number(s.duration),position:number(s.position),rate:number(s.targetRate),
  buffering:!!s.buffering,underruns:number(s.underruns),stems:!!s.stems,
  capacityFrames:number(s.capacityFrames),reason:reason||null};
}

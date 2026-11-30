// Bounded waveform-similarity overlap-add (WSOLA) scheduler.
// One grain selection for both channels. The source-time clock is external:
// matching offsets never accumulate into duration or transport drift.
// No allocation, network, decoding or trigonometry in next().
export class StretchGrains{
 constructor(outputRate){
  this.outputRate=outputRate;
  this.hop=Math.max(32,Math.round(outputRate*.020));
  this.overlap=Math.max(16,Math.round(outputRate*.010));
  this.window=new Float32Array(this.overlap+1);
  for(let i=0;i<=this.overlap;i++)this.window[i]=.5-.5*Math.cos(Math.PI*i/this.overlap);
  this.reset();
 }
 reset(){this.active=false;this.age=0;this.primary=0;this.secondary=0;this.weight=1;this.primaryRate=1;this.secondaryRate=1}
 load(channels,sourceRate,ring=null){
  this.channels=channels;this.l=channels[0];this.r=channels[1];this.ring=ring;this.frames=ring?ring.totalFrames:this.l.length;this.ratio=sourceRate/this.outputRate;
  this.radius=Math.round(sourceRate*.008);this.coarse=Math.max(1,Math.round(sourceRate*.0005));
  this.stride=Math.max(1,Math.round(this.outputRate*.00017));
  this.reset();
 }
 score(candidate,previous,step,oldStep){
  let dot=0,aa=0,bb=0;
  const l=this.l,r=this.r,n=this.frames,ring=this.ring;
  for(let i=0;i<this.overlap;i+=this.stride){
   let a=Math.round(previous+i*oldStep),b=Math.round(candidate+i*step);
   if(a<0||b<0||a>=n||b>=n)continue;
   if(ring){if(a<ring.start||b<ring.start||a>=ring.end||b>=ring.end)continue;a%=ring.capacity;b%=ring.capacity;}
   const x=l[a],y=l[b];
   if(Number.isFinite(x)&&Number.isFinite(y)){dot+=x*y;aa+=x*x;bb+=y*y}
   if(r){const u=r[a],v=r[b];if(Number.isFinite(u)&&Number.isFinite(v)){dot+=u*v;aa+=u*u;bb+=v*v}}
   for(let ch=2;ch<this.channels.length;ch++){const u=this.channels[ch][a],v=this.channels[ch][b];if(Number.isFinite(u)&&Number.isFinite(v)){dot+=u*v;aa+=u*u;bb+=v*v}}
  }
  return aa>1e-10&&bb>1e-10?dot/Math.sqrt(aa*bb):0;
 }
 choose(nominal,previous,step,oldStep){
  const center=Math.round(nominal);
  // Avoid pulling the final grain out of range and keep silence deterministic.
  const lo=Math.max(0,center-this.radius),hi=Math.min(this.frames-1,center+this.radius);
  let best=Math.max(lo,Math.min(hi,center)),bestScore=this.score(best,previous,step,oldStep);
  for(let x=lo;x<=hi;x+=this.coarse){
   const score=this.score(x,previous,step,oldStep)-.012*Math.abs(x-center)/Math.max(1,this.radius);
   if(score>bestScore){best=x;bestScore=score}
  }
  const from=Math.max(lo,best-this.coarse),to=Math.min(hi,best+this.coarse);
  // Bounded refinement even with 192 kHz sources.
  const fine=Math.max(1,Math.floor(this.coarse/12));
  for(let x=from;x<=to;x+=fine){
   const score=this.score(x,previous,step,oldStep)-.012*Math.abs(x-center)/Math.max(1,this.radius);
   if(score>bestScore){best=x;bestScore=score}
  }
  return best;
 }
 next(position,pitchRate){
  if(!this.active){
   this.active=true;this.age=0;this.anchor=position;this.grainRate=pitchRate;this.hasPrevious=false;
  }else if(this.age>=this.hop){
   this.previousAnchor=this.anchor+this.age*this.grainRate*this.ratio;
   this.previousRate=this.grainRate;
   this.grainRate=pitchRate;this.age=0;this.hasPrevious=true;
   this.anchor=this.choose(position,this.previousAnchor,this.grainRate*this.ratio,this.previousRate*this.ratio);
  }
  this.primary=this.anchor+this.age*this.grainRate*this.ratio;
  this.primaryRate=this.grainRate;
  if(this.hasPrevious&&this.age<this.overlap){
   this.secondary=this.previousAnchor+this.age*this.previousRate*this.ratio;
   this.secondaryRate=this.previousRate;this.weight=this.window[this.age];
  }else{this.weight=1;this.secondary=this.primary;this.secondaryRate=this.primaryRate}
  this.age++;
 }
}

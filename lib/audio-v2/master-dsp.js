// GNARLY v0.4: bounded stereo DSP. No feedback delay loops, no allocation
// per frame, no graph reconstruction. All storage is allocated at construction.
export const DSP_HEADROOM=10**(-1.5/20);
export const BASS_HZ=120;
export const MAX_REVERB=.5;
// Sparse, damped feed-forward hall prototype; total absolute tap gain < 1.
export const HALL_TAPS=Object.freeze([
 [.029,.12],[.047,.11],[.071,.10],[.109,.09],[.163,.08],[.223,.07],
 [.307,.06],[.419,.05],[.563,.04],[.743,.03],[.967,.022],[1.217,.014]
].map(Object.freeze));
const finite=x=>Number.isFinite(x)?Math.max(-4,Math.min(4,x)):0;
export class MasterDSP{
 constructor(sampleRate){
  if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw RangeError('sample rate');
  this.sampleRate=sampleRate;
  this.bassAlpha=1-Math.exp(-2*Math.PI*BASS_HZ/sampleRate);
  this.hallAlpha=1-Math.exp(-2*Math.PI*3600/sampleRate);
  this.smoothAlpha=1-Math.exp(-1/(.015*sampleRate));
  this.releaseAlpha=1-Math.exp(-1/(.085*sampleRate));
  this.delays=Int32Array.from(HALL_TAPS,t=>Math.round(t[0]*sampleRate));
  this.weights=Float32Array.from(HALL_TAPS,t=>t[1]);
  const size=this.delays[this.delays.length-1]+1;
  this.ringL=new Float32Array(size);this.ringR=new Float32Array(size);
  this.bassDB=0;this.reverb=0;this.eqTarget=1;this.wetTarget=0;
  this.reset();
 }
 setEffects(bassDB,reverb){
  if(!Number.isFinite(bassDB)||bassDB<0||bassDB>12||
     !Number.isFinite(reverb)||reverb<0||reverb>MAX_REVERB)throw RangeError('effects range');
  this.bassDB=bassDB;this.reverb=reverb;this.eqTarget=10**(-bassDB/20);this.wetTarget=reverb;
 }
 reset(){
  // Invalidate the ring in O(1); old samples cannot leak across seeks/tracks.
  this.write=0;this.valid=0;this.lowL=0;this.lowR=0;this.dampL=0;this.dampR=0;
  this.eq=this.eqTarget;this.wet=this.wetTarget;this.limiterGain=1;
  this.left=0;this.right=0;this.peak=0;
 }
 process(left,right){
  let l=finite(left),r=finite(right);
  this.eq+=(this.eqTarget-this.eq)*this.smoothAlpha;
  this.wet+=(this.wetTarget-this.wet)*this.smoothAlpha;
  if(Math.abs(this.eqTarget-this.eq)<1e-6)this.eq=this.eqTarget;
  if(Math.abs(this.wetTarget-this.wet)<1e-6)this.wet=this.wetTarget;
  // Compensated low shelf: unity DC gain and attenuated high band.
  this.lowL+=(l-this.lowL)*this.bassAlpha;this.lowR+=(r-this.lowR)*this.bassAlpha;
  l=this.eq*l+(1-this.eq)*this.lowL;r=this.eq*r+(1-this.eq)*this.lowR;
  // Continue storing damped dry audio so switching wet on never reallocates
  // or starts a second decoder. Delay taps never feed back into the ring.
  this.dampL+=(l-this.dampL)*this.hallAlpha;this.dampR+=(r-this.dampR)*this.hallAlpha;
  const size=this.ringL.length;let wetL=0,wetR=0;
  if(this.wet>0){
   for(let i=0;i<this.delays.length;i++){
    const d=this.delays[i];if(d>this.valid)continue;
    let index=this.write-d;if(index<0)index+=size;
    const a=this.ringL[index],b=this.ringR[index],w=this.weights[i];
    // Alternating stereo reflections, bounded convex crossfeed.
    if(i%2){wetL+=(.8*a+.2*b)*w;wetR+=(.8*b+.2*a)*w}
    else{wetL+=a*w;wetR+=b*w}
   }
  }
  this.ringL[this.write]=this.dampL;this.ringR[this.write]=this.dampR;
  if(++this.write===size)this.write=0;
  this.valid=Math.min(size-1,this.valid+1);
  l=l*(1-this.wet)+wetL*this.wet;r=r*(1-this.wet)+wetR*this.wet;
  // Stereo-linked sample peak limiter with immediate attack and smooth
  // release. No lookahead, no added transport latency; not a true-peak limiter.
  const peak=Math.max(Math.abs(l),Math.abs(r)),required=peak>1?1/peak:1;
  this.limiterGain=Math.min(required,this.limiterGain+(1-this.limiterGain)*this.releaseAlpha);
  this.left=Math.max(-DSP_HEADROOM,Math.min(DSP_HEADROOM,l*this.limiterGain*DSP_HEADROOM));
  this.right=Math.max(-DSP_HEADROOM,Math.min(DSP_HEADROOM,r*this.limiterGain*DSP_HEADROOM));
  this.peak=Math.max(Math.abs(this.left),Math.abs(this.right));
 }
}

/**
 * Adaptive visual-only workload budget. Audio, static album artwork, typography,
 * source resolution and authored shader equations are not modified.
 * A desktop Retina viewport can be 8MP+; expensive multilayer fragments at
 * that size × 60fps can stall the browser/compositor even on capable machines.
 */
import {resolveVisual,GNARLY_MODES} from './visual-selection.js';

export function visualWorkload({theme='ACID',experience='original',reaction='FLUIDO',materialLayer='none'}={}){
 const independent=materialLayer&&materialLayer!=='none'&&!GNARLY_MODES.includes(theme);
 const choice=resolveVisual(independent?materialLayer:theme,experience,reaction);
 const layered=theme==='GNARLY 2'||!!choice.secondary||!!independent;
 const complex=!!choice.look||!!choice.texture;
 return layered?'layered':complex?'complex':'classic';
}

export function visualPixelBudget({
 desktop=false,playing=false,workload='classic',deviceMemory=8,saveData=false,marble=false
}={}){
 const heavy=workload==='complex'||workload==='layered';
 const layered=workload==='layered';
 // Rendering 8.3 million animated fragments every 16ms is inappropriate for
 // a first paint. Offer higher resolution after real playback, with smaller
 // targets for expensive textures and GNARLY 2 composition.
 let pixels=desktop?
  (playing?(layered?2200000:heavy?3000000:4600000):
   (layered?1250000:heavy?1750000:2600000)):
  (playing?(layered?1500000:heavy?2000000:3200000):
   (layered?900000:heavy?1300000:2200000));
 // Original liquid marble performs 16 noise octaves per fragment. Bound
 // initial work independently of reported RAM (which may be absent/coarse).
 if(marble)pixels=Math.min(pixels,desktop?(playing?1350000:1000000):(playing?1050000:750000));
 if(saveData)pixels=Math.min(pixels,1250000);
 const memory=Number(deviceMemory)||8;
 if(memory<=2)pixels=Math.min(pixels,1100000);
 else if(memory<=4)pixels=Math.min(pixels,2100000);
 return pixels;
}

export function visualFramePeriod({
 reduced=false,playing=false,workload='classic',interacting=false,
 audioPriority=false,severeAudioPressure=false,marble=false,marbleTier=0
}={}){
 if(reduced)return 1000/12;
 if(marble){
  if(audioPriority&&playing)return 1000/(severeAudioPressure?20:24);
  if(marbleTier>=2)return 1000/24;
  if(marbleTier===1)return 1000/30;
  return 1000/(playing?45:interacting?40:24);
 }
 if(playing&&audioPriority)return severeAudioPressure?1000/24:1000/30;
 if(workload==='layered')return playing?1000/30:1000/18;
 if(workload==='complex')return playing?1000/36:1000/22;
 if(playing)return 1000/60;
 return interacting?1000/60:1000/24;
}

/** Hysteretic original-marble pacing. A long frame is a signal, not a sample
 * to discard. Do not react to hidden-tab time: caller resets timing on resume. */
export function marblePacing({tier=0,slow=0,healthy=0,lastChange=-Infinity}={},delta,period,now){
 if(!Number.isFinite(delta)||delta<=0||!Number.isFinite(now))return {tier,slow,healthy,lastChange};
 const late=delta>Math.max(period*1.5,34);
 slow=late?slow+1:Math.max(0,slow-1);
 healthy=!late&&delta<=period*1.2?healthy+1:0;
 if(slow>=5&&tier<2&&now-lastChange>=800)return {tier:tier+1,slow:0,healthy:0,lastChange:now};
 if(healthy>=180&&tier>0&&now-lastChange>=10000)return {tier:tier-1,slow:0,healthy:0,lastChange:now};
 return {tier,slow,healthy,lastChange};
}

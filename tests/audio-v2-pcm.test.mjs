import test from 'node:test';
import assert from 'node:assert/strict';
import {PCMTransport,PCM_LIMIT_BYTES} from '../lib/audio-v2/pcm-transport.js';
const buffer=(n=48000)=>new Float32Array(n).map((_,i)=>.5*Math.sin(2*Math.PI*440*i/48000));
test('tape rates consume original frames without touching decoder or duration',()=>{
 for(const rate of [.5,.8,1,1.25,2]){
  const t=new PCMTransport(48000);t.load([buffer(96000)],48000);t.setRate(rate);t.play();
  const l=new Float32Array(4800),r=new Float32Array(4800);t.render([l,r]);
  assert.ok(Math.abs(t.currentTime-.1*rate)<1e-8);
  assert.equal(t.duration,2);assert.deepEqual(l,r);assert.ok(l.some(x=>Math.abs(x)>.1));
 }
});
test('rate ramp, pause, seek and end use the same source-frame clock',()=>{
 const t=new PCMTransport(48000);t.load([buffer()],48000);t.play();t.setRate(2);
 const out=new Float32Array(1200);t.render([out]);assert.equal(t.rate,2);
 assert.ok(t.currentTime>.025&&t.currentTime<.05);
 t.pause();const position=t.currentTime;t.render([out]);assert.equal(t.currentTime,position);assert.ok(out.subarray(t.fadeFrames).every(x=>x===0));
 t.seek(.99);t.play();t.render([out]);assert.equal(t.currentTime,1);assert.equal(t.ended,true);assert.equal(t.playing,false);
});
test('sample rates, stereo alignment and numerical guards',()=>{
 const t=new PCMTransport(48000);
 t.load([Float32Array.from([NaN,Infinity,2,-2]),Float32Array.from([0,0,0,0])],24000);
 t.play();const l=new Float32Array(16),r=new Float32Array(16);t.render([l,r]);
 assert.ok(l.every(x=>Number.isFinite(x)&&Math.abs(x)<=.841396));assert.ok(r.every(x=>x===0));
 assert.equal(t.duration,4/24000);assert.equal(t.currentTime,t.duration);
 assert.throws(()=>t.load([new Float32Array(2),new Float32Array(3)],48000));
 assert.throws(()=>t.setRate(NaN));assert.throws(()=>t.seek(Infinity));
 assert.equal(PCM_LIMIT_BYTES,64*1024*1024);
});

const rms=x=>Math.sqrt(x.reduce((sum,v)=>sum+v*v,0)/x.length);
function renderTone(hz,rate){
 const sr=48000,t=new PCMTransport(sr);
 t.load([Float32Array.from({length:sr},(_,i)=>.5*Math.sin(2*Math.PI*hz*i/sr))],sr);
 t.setRate(rate);t.play();
 const out=new Float32Array(12000);t.render([out]);return out.subarray(2000,10000);
}
test('bandlimited tape resampling preserves passband and rejects above-Nyquist tones',()=>{
 const pass=rms(renderTone(4000,2)),alias=rms(renderTone(18000,2));
 const rejection=20*Math.log10(alias/pass);
 assert.ok(pass>.28,'passband energy '+pass);
 assert.ok(rejection<-45,'alias rejection '+rejection);
 console.log('v0.2 synthetic 2x alias rejection dB',rejection.toFixed(2));
});
test('tape mode changes frequency and duration independently of browser decoder',()=>{
 const out=renderTone(440,1.25);let crossings=0;
 for(let i=1;i<out.length;i++)if(out[i-1]<=0&&out[i]>0)crossings++;
 assert.ok(Math.abs(crossings*48000/out.length-550)<8);
});
test('pause, seek, rapid transport commands and resume have bounded discontinuity',()=>{
 const t=new PCMTransport(48000);
 const src=Float32Array.from({length:48000},(_,i)=>i<24000?.65:-.65);
 t.load([src],48000);t.play();
 const block=new Float32Array(512);t.render([block]);let prev=block.at(-1);
 t.seek(.75);t.render([block]);
 assert.ok(Math.abs(block[0]-prev)<1e-6);
 for(let i=1;i<block.length;i++)assert.ok(Math.abs(block[i]-block[i-1])<.02);
 prev=block.at(-1);const position=t.currentTime;t.pause();t.render([block]);
 assert.ok(Math.abs(block[0]-prev)<1e-6);assert.equal(t.currentTime,position);assert.equal(block.at(-1),0);
 t.play();t.render([block]);assert.equal(block[0],0);
 for(let i=0;i<40;i++){
  t.setRate(i%2?.5:2);t.seek(.2+i*.001);t.render([block]);
  assert.ok(block.every(x=>Number.isFinite(x)&&Math.abs(x)<=.841396));
 }
});

function stretchTone(rate,semitones=0){
 const sr=48000,t=new PCMTransport(sr),src=Float32Array.from({length:sr*3},(_,i)=>.4*Math.sin(2*Math.PI*440*i/sr));
 const anti=src.map(x=>-x);
 t.load([src,anti],sr);t.setRate(rate);t.setPitchMode('stretch',semitones);t.play();
 const l=new Float32Array(sr),r=new Float32Array(sr);
 const start=performance.now();t.render([l,r]);const elapsed=performance.now()-start;
 assert.ok(Math.abs(t.currentTime-rate)<1e-7);assert.equal(t.duration,3);
 assert.ok(l.every((x,i)=>Number.isFinite(x)&&Math.abs(x+r[i])<1e-6));
 let crossings=0;for(let i=4801;i<l.length;i++)if(l[i-1]<=0&&l[i]>0)crossings++;
 const measured=crossings/.9,expected=440*2**(semitones/12);
 assert.ok(Math.abs(measured-expected)<expected*.025+2,JSON.stringify({rate,semitones,measured,expected}));
 assert.ok(rms(l.subarray(4800))>.13);
 return {rate,semitones,measured,expected,renderMs:Math.round(elapsed*100)/100};
}
test('WSOLA preserves 440 Hz across tempos with one stereo-linked grain selection',()=>{
 const results=[.5,.8,1,1.25,2].map(rate=>stretchTone(rate));
 console.log('v0.3 synthetic pitch-preserving tempo',JSON.stringify(results));
});
test('independent pitch changes retain the same source-time clock',()=>{
 console.log('v0.3 synthetic independent pitch',JSON.stringify([stretchTone(.8,-12),stretchTone(1.25,7),stretchTone(1.5,12)]));
});
test('stretch mode, tape switching and seeks are bounded and retain transport invariants',()=>{
 const t=new PCMTransport(48000);t.load([buffer(96000)],48000);t.play();
 const out=new Float32Array(512);t.render([out]);let prev=out.at(-1);
 t.setPitchMode('stretch');t.setRate(1.5);t.render([out]);assert.ok(Math.abs(out[0]-prev)<1e-6);
 t.seek(.75);t.render([out]);assert.ok(t.currentTime>.75);
 t.pause();const pos=t.currentTime;t.render([out]);assert.equal(t.currentTime,pos);assert.equal(out.at(-1),0);
 t.setPitchMode('tape');t.play();t.render([out]);assert.ok(t.currentTime>pos);
 assert.throws(()=>t.setPitchMode('invalid'));assert.throws(()=>t.setPitchMode('stretch',13));
 assert.throws(()=>t.setPitchMode('stretch',NaN));
});

import {MasterDSP,DSP_HEADROOM,HALL_TAPS} from '../lib/audio-v2/master-dsp.js';

function dspTone(hz,bass){
 const sr=48000,d=new MasterDSP(sr);d.setEffects(bass,0);d.reset();
 let sum=0,n=0;
 for(let i=0;i<sr;i++){const x=.4*Math.sin(2*Math.PI*hz*i/sr);d.process(x,x);if(i>=sr/2){sum+=d.left*d.left;n++}}
 return Math.sqrt(sum/n);
}
test('v0.4 compensated low shelf: relative bass boost without increasing DC gain',()=>{
 const low=20*Math.log10(dspTone(30,12)/dspTone(30,0));
 const high=20*Math.log10(dspTone(4000,12)/dspTone(4000,0));
 assert.ok(low<=.01&&low> -1);assert.ok(high< -10&&high> -13);
 console.log('v0.4 compensated EQ dB',JSON.stringify({low,high,relative:low-high}));
});
test('v0.4 finite stereo hall impulse decays and reset invalidates old delay samples',()=>{
 const sr=48000,d=new MasterDSP(sr);d.setEffects(0,.5);d.reset();
 let early=0,late=0,tail=0;
 for(let i=0;i<sr*2;i++){
  d.process(i===0?1:0,0);
  const p=Math.max(Math.abs(d.left),Math.abs(d.right));
  if(i>=sr*.025&&i<sr*.2)early=Math.max(early,p);
  if(i>=sr*.9&&i<sr*1.3)late=Math.max(late,p);
  if(i>sr*1.35)tail=Math.max(tail,p);
 }
 assert.ok(early>.001&&late>.00001);assert.ok(tail<1e-7);
 assert.ok(HALL_TAPS.reduce((sum,t)=>sum+t[1],0)<1);
 d.process(1,1);d.reset();
 for(let i=0;i<sr*1.3;i++){d.process(0,0);assert.equal(d.peak,0)}
 console.log('v0.4 hall impulse',JSON.stringify({early,late,tail}));
});
test('v0.4 stereo limiter protects both channels, releases smoothly and sanitizes invalid input',()=>{
 const d=new MasterDSP(48000);d.process(3,.75);
 assert.ok(Math.abs(d.left-DSP_HEADROOM)<1e-7);assert.ok(Math.abs(d.right/d.left-.25)<1e-7);
 const initial=d.limiterGain;d.process(.1,.1);assert.ok(d.limiterGain>initial&&d.limiterGain<initial+.01);
 for(let i=0;i<48000;i++)d.process(0,0);
 assert.ok(d.limiterGain>.999);
 d.process(NaN,Infinity);assert.equal(d.peak,0);
 assert.throws(()=>d.setEffects(13,0));assert.throws(()=>d.setEffects(0,.51));assert.throws(()=>d.setEffects(NaN,0));
});
test('v0.4 combined effects survive rapid updates at all rates in tape and stretch modes',()=>{
 const sr=48000,src=Float32Array.from({length:sr*4},(_,i)=>.85*Math.sin(i*2*Math.PI*60/sr)+.7*Math.sin(i*2*Math.PI*1000/sr));
 const right=src.map(x=>-.7*x),l=new Float32Array(128),r=new Float32Array(128),t=new PCMTransport(sr);
 let maxPeak=0,renderMs=0,frames=0;
 for(const mode of ['tape','stretch'])for(const rate of [.5,.8,1,1.25,2]){
  t.load([src,right],sr);t.setPitchMode(mode,mode==='stretch'?7:0);t.setRate(rate);t.setEffects(12,.5);t.play();
  const start=performance.now();
  for(let k=0;k<100;k++){
   if(k%4===0)t.setEffects(k%8?0:12,k%8?0:.5);
   t.render([l,r]);frames+=128;
   for(let i=0;i<l.length;i++){
    assert.ok(Number.isFinite(l[i])&&Number.isFinite(r[i]));
    maxPeak=Math.max(maxPeak,Math.abs(l[i]),Math.abs(r[i]));
   }
  }
  renderMs+=performance.now()-start;
  assert.ok(Math.abs(t.currentTime-12800/sr*rate)<1e-7);assert.equal(t.duration,4);
  t.pause();const pos=t.currentTime;
  for(let i=0;i<4;i++)t.render([l,r]);
  assert.equal(t.currentTime,pos);assert.ok(l.every(x=>x===0)&&r.every(x=>x===0));
 }
 assert.ok(maxPeak<=DSP_HEADROOM+1e-6&&maxPeak>.2);
 console.log('v0.4 combined synthetic stress',JSON.stringify({maxPeak,peakDBFS:20*Math.log10(maxPeak),frames,renderMs,wallRatio:renderMs/(frames/sr*1000)}));
});

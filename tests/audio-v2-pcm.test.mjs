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

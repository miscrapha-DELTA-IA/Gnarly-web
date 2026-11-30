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
 t.pause();const position=t.currentTime;t.render([out]);assert.equal(t.currentTime,position);assert.ok(out.every(x=>x===0));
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

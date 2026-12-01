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

import {PCMRing,streamFormat} from '../lib/audio-v2/pcm-ring.js';
import {buildSincTable} from '../lib/audio-v2/sinc-resampler.js';
import {feedPCM} from '../lib/audio-v2/pcm-feeder.js';
const streamSR=48000;
function streamTransport(totalFrames,channelCount=1,capacitySeconds=1){
 const t=new PCMTransport(streamSR);
 t.beginStream({sourceRate:streamSR,totalFrames,channelCount,capacitySeconds},buildSincTable(streamSR,streamSR));
 return t;
}
function appendFixture(t,source,max=24000){
 const start=t.ring.end,count=Math.min(max,t.ring.free,t.frames-start);
 if(count>0)t.appendPCM(t.streamEpoch,start,source.map(c=>c.subarray(start,start+count)));
 return count;
}
test('v0.5 ring enforces capacity, ordering and contiguous wraparound',()=>{
 const f=streamFormat({sourceRate:8000,channelCount:2,totalFrames:24000,capacitySeconds:1}),r=new PCMRing(f);
 const chunk=start=>[Float32Array.from({length:4000},(_,i)=>start+i),Float32Array.from({length:4000},(_,i)=>-(start+i))];
 r.append(0,chunk(0));r.append(4000,chunk(4000));assert.equal(r.free,0);
 assert.throws(()=>r.append(8000,chunk(8000)));assert.throws(()=>r.append(4000,chunk(4000)));
 r.reclaim(7000);r.append(8000,chunk(8000));
 assert.equal(r.end,12000);assert.ok(r.end-r.start<=r.capacity);
 for(let i=r.start;i<r.end;i++){assert.equal(r.channels[0][i%r.capacity],i);assert.equal(r.channels[1][i%r.capacity],-i)}
 assert.throws(()=>streamFormat({sourceRate:48000,channelCount:2,totalFrames:100,capacitySeconds:99}));
});
test('v0.5 startup buffering and underrun freeze source clock; refill resumes without skipping',()=>{
 const source=[Float32Array.from({length:streamSR*3},(_,i)=>.4*Math.sin(i*2*Math.PI*440/streamSR))];
 const t=streamTransport(source[0].length),out=new Float32Array(128);t.play();t.render([out]);
 assert.equal(t.currentTime,0);assert.equal(t.underruns,0);assert.ok(t.buffering);assert.ok(out.every(x=>x===0));
 appendFixture(t,source);
 for(let i=0;i<300&&!t.underruns;i++)t.render([out]);
 assert.equal(t.underruns,1);assert.ok(t.buffering);assert.ok(t.currentTime>0&&t.currentTime<.5);
 const frozen=t.position;
 for(let i=0;i<16;i++)t.render([out]);
 assert.equal(t.position,frozen);assert.ok(out.every(x=>x===0));
 appendFixture(t,source);t.render([out]);assert.equal(t.buffering,false);assert.equal(t.position,frozen+128);
 const oldEpoch=t.streamEpoch;t.seek(1.5);assert.equal(t.currentTime,1.5);assert.ok(t.buffering);
 assert.throws(()=>t.appendPCM(oldEpoch,t.ring.end,[new Float32Array(128)]));
 appendFixture(t,source);appendFixture(t,source);t.render([out]);assert.equal(t.buffering,false);assert.ok(t.currentTime>1.5);
 t.pause();const paused=t.position;t.render([out]);assert.equal(t.position,paused);
 console.log('v0.5 underrun recovery',JSON.stringify({frozenSeconds:frozen/streamSR,resumedFrames:128,underruns:t.underruns,capacityBytes:t.ring.capacity*4}));
});
test('v0.5 progressive and full-file render match across ring wraps in tape and stretch modes',()=>{
 const sr=streamSR,frames=sr*3,source=[Float32Array.from({length:frames},(_,i)=>.35*Math.sin(i*2*Math.PI*440/sr)+.15*Math.sin(i*2*Math.PI*93/sr)),Float32Array.from({length:frames},(_,i)=>.3*Math.cos(i*2*Math.PI*660/sr))];
 for(const [mode,rate] of [['tape',2],['stretch',.8],['stretch',2]]){
  const streamed=streamTransport(frames,2),full=new PCMTransport(sr);full.load(source,sr);
  for(const t of [streamed,full]){t.setPitchMode(mode,mode==='stretch'?7:0);t.setRate(rate);t.setEffects(8,.3);t.play()}
  appendFixture(streamed,source);appendFixture(streamed,source);
  const l=new Float32Array(256),r=new Float32Array(256),a=new Float32Array(256),b=new Float32Array(256);
  let maxError=0,blocks=0;
  while(!streamed.ended&&blocks++<1500){
   if(streamed.ring.free>=12000||frames-streamed.ring.end<=streamed.ring.free)appendFixture(streamed,source);
   streamed.render([l,r]);full.render([a,b]);
   for(let i=0;i<l.length;i++)maxError=Math.max(maxError,Math.abs(l[i]-a[i]),Math.abs(r[i]-b[i]));
   assert.equal(streamed.position,full.position);
   assert.equal(streamed.underruns,0);
  }
  assert.equal(streamed.ended,true);assert.equal(streamed.currentTime,3);assert.equal(streamed.ring.end,frames);
  assert.ok(maxError<1e-6,JSON.stringify({mode,rate,maxError}));
  console.log('v0.5 full/stream parity',JSON.stringify({mode,rate,maxError,blocks,capacityBytes:streamed.ring.capacity*8}));
 }
});
test('v0.5 feeder discards stale reads after seek and appends only current-generation credit',async()=>{
 const controller=new AbortController(),calls=[],writes=[];
 const engine={closed:false,snapshot:{streaming:true,ended:false,streamEpoch:1,sourceRate:8000,channelCount:1,totalFrames:8000,nextFrame:0,freeFrames:2000},
  async appendPCM(epoch,startFrame,channels){writes.push({epoch,startFrame,count:channels[0].length});controller.abort()}};
 await feedPCM(engine,async request=>{
  calls.push(request.epoch);
  if(request.epoch===1)engine.snapshot={...engine.snapshot,streamEpoch:2,nextFrame:3000};
  return [new Float32Array(request.frameCount)];
 },{signal:controller.signal});
 assert.deepEqual(calls,[1,2]);assert.deepEqual(writes,[{epoch:2,startFrame:3000,count:2000}]);
});

import {GuardianStemReader,openGuardianStemReader,GUARDIAN_RATE,GUARDIAN_SEGMENT_FRAMES} from '../lib/audio-v2/guardian-stem-reader.js';
import {STEM_ORDER} from '../lib/audio-v2/pcm-transport.js';
import {createHash} from 'node:crypto';
test('v0.6 four stereo stems use one clock, common grain decisions and independent meters',()=>{
 const sr=48000,n=sr*3;
 const source=Array.from({length:8},(_,ch)=>Float32Array.from({length:n},(_,i)=>.12*(ch%2?-1:1)*Math.sin(i*2*Math.PI*[220,330,440,550][ch>>1]/sr)));
 const t=new PCMTransport(sr);
 t.beginStream({sourceRate:sr,totalFrames:n,channelCount:8,layout:'stems',capacitySeconds:1},buildSincTable(sr,sr));
 t.setRate(.8);t.setPitchMode('stretch');t.play();appendFixture(t,source);appendFixture(t,source);
 const l=new Float32Array(256),r=new Float32Array(256);
 const render=blocks=>{for(let j=0;j<blocks;j++){
  if(t.ring.free>=12000||n-t.ring.end<=t.ring.free)appendFixture(t,source);
  t.render([l,r]);assert.ok(l.every((x,i)=>Number.isFinite(x)&&Math.abs(x+r[i])<1e-6&&Math.abs(x)<=DSP_HEADROOM+1e-6));
 }};
 render(80);assert.ok(t.stemMeter.every(v=>v>.001));assert.equal(t.underruns,0);
 const pos=t.position;const before=t.stemMeter[0];
 t.setStemLevel('vocal',0);render(80);
 assert.ok(Math.abs(t.position-pos-80*256*.8)<1e-7);
 assert.ok(t.stemMeter[0]<before*.002);assert.ok(t.stemMeter.slice(1).every(v=>v>.001));
 t.setStemLevel('bass',2);render(20);
 const epoch=t.streamEpoch;t.seek(2);assert.throws(()=>t.appendPCM(epoch,t.ring.end,source.map(c=>c.subarray(0,128))));
 appendFixture(t,source);appendFixture(t,source);render(20);assert.ok(t.currentTime>2);
 assert.equal(t.duration,3);assert.throws(()=>t.setStemLevel('unknown',1));assert.throws(()=>t.setStemLevel('bass',3));
 console.log('v0.6 stem sync',JSON.stringify({underruns:t.underruns,capacityBytes:t.ring.capacity*8*4,meters:Array.from(t.stemMeter,x=>Math.sqrt(x))}));
});
test('v0.6 stem mixer sum is sample-identical to a pre-summed source in tape mode',()=>{
 const sr=48000,n=sr,stems=Array.from({length:8},(_,ch)=>Float32Array.from({length:n},(_,i)=>.08*Math.sin(i*2*Math.PI*(200+ch*37)/sr)));
 const mix=[0,1].map(ch=>Float32Array.from({length:n},(_,i)=>stems[ch][i]+stems[ch+2][i]+stems[ch+4][i]+stems[ch+6][i]));
 const t=new PCMTransport(sr),ref=new PCMTransport(sr);
 t.beginStream({sourceRate:sr,totalFrames:n,channelCount:8,layout:'stems',capacitySeconds:1},buildSincTable(sr,sr));
 ref.load(mix,sr);appendFixture(t,stems);appendFixture(t,stems);
 for(const p of [t,ref]){p.setRate(1.25);p.setEffects(10,.5);p.play()}
 const l=new Float32Array(256),r=new Float32Array(256),a=new Float32Array(256),b=new Float32Array(256);
 let error=0;
 while(!t.ended){t.render([l,r]);ref.render([a,b]);for(let i=0;i<256;i++)error=Math.max(error,Math.abs(l[i]-a[i]),Math.abs(r[i]-b[i]))}
 assert.equal(t.position,ref.position);assert.ok(error<1e-6);console.log('v0.6 pre-summed parity max error',error);
});
test('v0.6 Guardian adapter validates hash, source identity, exact frames, scale and boundary reads',async()=>{
 const sourceHash='a'.repeat(64),totalFrames=GUARDIAN_SEGMENT_FRAMES+1000;
 let invalid='',reads=0;
 const readSegment=async({index})=>{
  reads++;const frames=Math.min(GUARDIAN_SEGMENT_FRAMES,totalFrames-index*GUARDIAN_SEGMENT_FRAMES);
  const files=STEM_ORDER.map((_,i)=>new Uint8Array([index,i]).buffer);
  const sha=Object.fromEntries(STEM_ORDER.map((k,i)=>[k,createHash('sha256').update(new Uint8Array(files[i])).digest('hex')]));
  if(invalid==='hash')sha.vocals='0'.repeat(64);
  return {sourceHash:invalid==='identity'?'b'.repeat(64):sourceHash,meta:{index,start:index*GUARDIAN_SEGMENT_FRAMES,frames,scale:invalid==='scale'?100:2,sha},files};
 };
 const decode=async bytes=>{
  const [index,k]=new Uint8Array(bytes),length=Math.min(GUARDIAN_SEGMENT_FRAMES,totalFrames-index*GUARDIAN_SEGMENT_FRAMES);
  return {sampleRate:GUARDIAN_RATE,numberOfChannels:2,length:invalid==='length'?length-1:length,getChannelData:ch=>new Float32Array(length).fill((k+1)*.02+index*.1+ch*.005)};
 };
 const reader=new GuardianStemReader({sourceHash,totalFrames,readSegment,decode});
 const req={sourceRate:GUARDIAN_RATE,channelCount:8,startFrame:GUARDIAN_SEGMENT_FRAMES-10,frameCount:20};
 const result=await reader.read(req);assert.equal(reads,2);assert.equal(result.length,8);
 assert.ok(Math.abs(result[0][0]-.04)<1e-6&&Math.abs(result[0][10]-.24)<1e-6);
 assert.ok(Math.abs(result[7][0]-.17)<1e-6&&Math.abs(result[7][10]-.37)<1e-6);
 await reader.read({...req,startFrame:GUARDIAN_SEGMENT_FRAMES,frameCount:10});assert.equal(reads,2);
 for(const problem of ['hash','identity','scale','length']){
  invalid=problem;reader.cached=null;
  await assert.rejects(reader.read({...req,startFrame:0,frameCount:10}));
 }
 assert.throws(()=>streamFormat({sourceRate:48000,channelCount:8,totalFrames:100}));
 assert.throws(()=>streamFormat({sourceRate:192000,channelCount:8,layout:'stems',totalFrames:100,capacitySeconds:8}));
});

test('v0.6 real Guardian package container opens lazily and rejects wrong recording or trailing bytes',async()=>{
 const sourceHash='c'.repeat(64),files=STEM_ORDER.map((_,i)=>new Uint8Array([i+1]));
 const sha=Object.fromEntries(STEM_ORDER.map((k,i)=>[k,createHash('sha256').update(files[i]).digest('hex')]));
 const manifest=new TextEncoder().encode(JSON.stringify({source:sourceHash,frames:100,segments:[{start:0,frames:100,scale:1,sizes:[1,1,1,1],sha}]}));
 const header=new Uint8Array(16);header.set(new TextEncoder().encode('GNSTEM01'));new DataView(header.buffer).setBigUint64(8,BigInt(manifest.length),true);
 const file=new Blob([header,manifest,...files]);let decoded=0;
 const decode=async bytes=>{decoded++;return {sampleRate:GUARDIAN_RATE,numberOfChannels:2,length:100,getChannelData:()=>new Float32Array(100).fill(new Uint8Array(bytes)[0]/10)}};
 const reader=await openGuardianStemReader(file,{sourceHash,decode});assert.equal(decoded,0);
 const result=await reader.read({startFrame:10,frameCount:10,sourceRate:GUARDIAN_RATE,channelCount:8});
 assert.equal(decoded,4);assert.ok(Math.abs(result[6][0]-.4)<1e-6);
 await assert.rejects(openGuardianStemReader(file,{sourceHash:'d'.repeat(64),decode}));
 await assert.rejects(openGuardianStemReader(new Blob([file,new Uint8Array([0])]),{sourceHash,decode}));
});

import {openWavPCM} from '../lib/audio-v2/wav-pcm-reader.js';
function wavFixture(bits,code=1){
 const n=8000,channels=2,align=channels*bits/8,bytes=new Uint8Array(56+n*align),v=new DataView(bytes.buffer);
 const tag=(at,s)=>bytes.set(new TextEncoder().encode(s),at);
 tag(0,'RIFF');v.setUint32(4,bytes.length-8,true);tag(8,'WAVE');tag(12,'JUNK');v.setUint32(16,3,true);
 tag(24,'fmt ');v.setUint32(28,16,true);v.setUint16(32,code,true);v.setUint16(34,channels,true);v.setUint32(36,8000,true);v.setUint32(40,8000*align,true);v.setUint16(44,align,true);v.setUint16(46,bits,true);tag(48,'data');v.setUint32(52,n*align,true);
 for(let i=0;i<n;i++)for(let ch=0;ch<channels;ch++){const x=(ch?-1:1)*((i%4+1)/8),p=56+i*align+ch*bits/8;
  if(code===3)v.setFloat32(p,x,true);else if(bits===16)v.setInt16(p,x*32768,true);else if(bits===32)v.setInt32(p,x*2147483648,true);else{const y=x*8388608;bytes[p]=y&255;bytes[p+1]=(y>>8)&255;bytes[p+2]=(y>>16)&255}}
 return new Blob([bytes]);
}
test('v0.8 WAV reads exact frame ranges, padded metadata and signed PCM formats',async()=>{
 for(const [bits,code] of [[16,1],[24,1],[32,1],[32,3]]){
  const b=wavFixture(bits,code),reader=await openWavPCM(b);
  assert.equal(reader.totalFrames,8000);assert.equal(reader.duration,1);
  const req={startFrame:3998,frameCount:4,sourceRate:8000,channelCount:2};
  const [l,r]=await reader.read(req);assert.deepEqual(Array.from(l),[.375,.5,.125,.25]);assert.deepEqual(Array.from(r),[-.375,-.5,-.125,-.25]);
  await assert.rejects(reader.read({...req,frameCount:4001}));await assert.rejects(reader.read({...req,startFrame:7999}));
  await assert.rejects(openWavPCM(b.slice(0,b.size-1)));
 }
 assert.equal(await openWavPCM(new Blob(['not a RIFF file'])),null);
});
test('v0.8 feeder remains available after EOF and honors abort',async()=>{
 const controller=new AbortController(),writes=[];
 const engine={closed:false,snapshot:{streaming:true,ended:true,streamEpoch:1,sourceRate:8000,channelCount:1,totalFrames:8000,nextFrame:8000,freeFrames:2000},
  async appendPCM(epoch,startFrame,channels){writes.push([epoch,startFrame,channels[0].length]);controller.abort()}};
 const running=feedPCM(engine,async request=>[new Float32Array(request.frameCount)],{signal:controller.signal,keepAlive:true,pollMs:10});
 engine.snapshot={...engine.snapshot,ended:false,streamEpoch:2,nextFrame:0};
 await running;assert.deepEqual(writes,[[2,0,2000]]);
});

import {PlaybackWatchdog,localPlaybackReport} from '../lib/audio-v2/playback-watchdog.js';
test('RC1 watchdog distinguishes stall, explicit pause, epoch changes and buffer timeout',()=>{
 const w=new PlaybackWatchdog(),s={playing:true,ended:false,buffering:false,position:1,streamEpoch:1};
 assert.equal(w.sample(s,0),null);assert.equal(w.sample({...s,position:1.1},2000),null);
 assert.equal(w.sample({...s,position:1.1},4499),null);assert.equal(w.sample({...s,position:1.1},4500),'clock_stalled');
 w.reset();assert.equal(w.sample(s,0),null);assert.equal(w.sample({...s,playing:false},3000),null);
 assert.equal(w.sample(s,5000),null);assert.equal(w.sample({...s,streamEpoch:2},10000),null);
 assert.equal(w.sample({...s,streamEpoch:2,buffering:true},11000),null);assert.equal(w.sample({...s,streamEpoch:2,buffering:true},22999),null);
 assert.equal(w.sample({...s,streamEpoch:2,buffering:true},23000),'buffer_timeout');
});
test('RC1 diagnostics omit source paths, identifiers and audio data',()=>{
 const r=localPlaybackReport({snapshot:{duration:12,position:4,targetRate:1.5,underruns:0,url:'blob:private',trackId:'secret'},startMs:10,firstMs:200,elapsedMs:800,sourceKind:'wav_progressive',contextRate:48000});
 assert.equal(r.startupMs,190);assert.equal(r.position,4);assert.equal(r.version,'2.0.0-rc.1');assert.ok(!JSON.stringify(r).includes('private')&&!JSON.stringify(r).includes('secret'));
});

test('RC2 applies combined controls atomically and reaches new tape speed within 12ms',()=>{
 const sr=48000,t=new PCMTransport(sr);t.load([buffer(96000)],sr);t.play();
 const values={speed:2,mode:'tape',semitones:0,bassDB:12,reverb:.5};
 t.setControls(values);
 assert.equal(t.targetRate,2);assert.equal(t.dsp.bassDB,12);assert.equal(t.dsp.reverb,.5);
 const n=Math.round(sr*.012),out=new Float32Array(n);t.render([out]);
 assert.equal(t.rate,2);assert.ok(t.currentTime>.012&&t.currentTime<.024);
 assert.throws(()=>t.setControls({...values,speed:.8,reverb:2}));assert.equal(t.targetRate,2);
 for(let i=0;i<100;i++){
  t.setControls({...values,speed:i%2?.8:1.5,bassDB:i%2?0:12,reverb:i%2?0:.5});
  t.render([out]);assert.equal(t.rate,t.targetRate);assert.ok(out.every(x=>Number.isFinite(x)&&Math.abs(x)<=DSP_HEADROOM+1e-6));
 }
 assert.equal(t.duration,2);
});

test('original bypasses muted stem gains and meters on the same clock in tape and WSOLA',()=>{
 const sr=16000,n=sr;
 for(const mode of ['tape','stretch']){
  const t=new PCMTransport(sr);
  t.beginStream({sourceRate:sr,totalFrames:n,channelCount:8,layout:'stems',capacitySeconds:1},buildSincTable(sr,sr));
  for(const kind of STEM_ORDER)t.setStemLevel(kind,0);
  const source=Float32Array.from({length:n/2},(_,i)=>.15*Math.sin(2*Math.PI*250*i/sr));
  const silence=new Float32Array(source.length);
  const channels=[source,source,...Array(6).fill(silence)];
  t.appendPCM(t.streamEpoch,0,channels,new Uint8Array(source.length));
  t.appendPCM(t.streamEpoch,n/2,channels,new Uint8Array(source.length).fill(255));
  t.setPitchMode(mode);t.play();
  const l=new Float32Array(n),r=new Float32Array(n);
  t.render([l,r]);
  assert.ok(l.subarray(sr/8,sr/4).some(x=>Math.abs(x)>.08));
  assert.ok(l.subarray(3*sr/4).every(x=>Math.abs(x)<1e-6));
  assert.deepEqual(l,r);assert.equal(t.currentTime,1);
  assert.ok(t.stemMeter.every(x=>x===0));
 }
});

// Reproducible CPU microbenchmark, not a physical audio device deadline test.
import {PCMTransport} from '../lib/audio-v2/pcm-transport.js';
import {buildSincTable} from '../lib/audio-v2/sinc-resampler.js';
import assert from 'node:assert/strict';
const sr=48000,sourceRate=44100,frames=sourceRate*6,quantum=128,deadlineMs=quantum/sr*1000;
const source=Array.from({length:8},(_,ch)=>Float32Array.from({length:frames},(_,i)=>
 .12*Math.sin(2*Math.PI*(90+ch*127)*i/sourceRate)+.04*Math.sin(2*Math.PI*(800+ch*277)*i/sourceRate)));
const table=buildSincTable(sourceRate,sr),l=new Float32Array(quantum),r=new Float32Array(quantum);
const stats=[];
for(const count of [2,8])for(const mode of ['tape','stretch'])for(const speed of [.8,2]){
 const t=new PCMTransport(sr);
 t.beginStream({sourceRate,totalFrames:frames,channelCount:count,layout:count===8?'stems':'pcm',capacitySeconds:4},table);
 function fill(){
  const at=t.ring.end,n=Math.min(t.ring.free,t.frames-at,Math.floor(sourceRate/2));
  if(n>0)t.appendPCM(t.streamEpoch,at,source.slice(0,count).map(c=>c.subarray(at,at+n)));
 }
 for(let i=0;i<8;i++)fill();
 t.setPitchMode(mode,mode==='stretch'?7:0);t.setEffects(12,.5);t.setRate(speed);t.play();
 const elapsed=[];
 for(let i=0;i<800;i++){
  if(t.ring.free>=sourceRate/4)fill();
  const start=performance.now();t.render([l,r]);const duration=performance.now()-start;
  if(i>=100)elapsed.push(duration);
  assert.ok(Number.isFinite(l[0])&&Number.isFinite(r[0]));
 }
 assert.equal(t.underruns,0);
 elapsed.sort((a,b)=>a-b);
 const p=q=>elapsed[Math.min(elapsed.length-1,Math.floor(q*elapsed.length))];
 stats.push({channels:count,mode,speed,deadlineMs,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),maxMs:elapsed.at(-1),
  overDeadline:elapsed.filter(x=>x>deadlineMs).length,blocks:elapsed.length,underruns:t.underruns});
}
console.log('v0.8 render quantum profiling',JSON.stringify(stats));

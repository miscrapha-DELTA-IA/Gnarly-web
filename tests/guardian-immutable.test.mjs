import test from 'node:test';
import assert from 'node:assert/strict';
import {connectGuardian} from '../lib/guardian-progressive.js';

const hash='a'.repeat(64), model='b'.repeat(64);
const meta=(index,ch)=>({index,generation:ch.repeat(32),sourceHash:hash,model,
  state:'ready',sizes:[1,1,1,1],start:index*396900,frames:396900});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate){
 const end=performance.now()+4500;
 while(!predicate()){if(performance.now()>end)throw Error('simulator deadline');await pause(5)}
}
test('delayed immutable publications survive contention, reordered generations, seeks and cancellation',async()=>{
 let request={},segments=[],index=8,epoch=2,blocked=true,reads=0,truncated=true;
 const accepted=[],requests=new Set(),detected=[],buffers=new Map(),gate=Promise.withResolvers();
 const dir={async getFileHandle(name){return {async getFile(){
  if(name==='guardian.json')return new Blob([JSON.stringify({protocol:1,delivery:2,time:Date.now()/1000})]);
  if(name==='request.json')return new Blob([JSON.stringify(request)]);
  if(name==='reply.json'){
   if(truncated){truncated=false;return new Blob(['{"'])}
   return new Blob([JSON.stringify({...request,model,delivery:2,state:segments.length?'processing':'waiting',segments,frames:4410000})]);
  }
  reads++;
  if(blocked){blocked=false;throw new DOMException('busy','NotReadableError')}
  return new Blob([Uint8Array.of(1)]);
 },async createWritable(){return {async write(v){request=JSON.parse(v);if(request.id)requests.add(request.id)},async close(){}}}}}};
 const player={index,buffers,clock:{paused:false},get timing(){return {epoch}},async add(m,files,signal,frames,observe,valid){
  if(m.generation.startsWith('c'))await gate.promise;
  if(valid()&&!signal.aborted){accepted.push(m.generation);buffers.set(m.index,files)}
 }};
 const stop=new AbortController();
 globalThis.gnarlyGuardianTrace=v=>{if(v.event==='manifest_detected')detected.push(v.generation)};
 const running=connectGuardian({dir,source:new Blob(['s']),sourceHash:hash,player,signal:stop.signal,onStatus(){}});
 try{
  await until(()=>request.delivery===2);
  segments=[meta(8,'c')];await until(()=>reads>=4);
  // The new generation must be discovered while the previous decode is stalled.
  segments=[meta(9,'f'),meta(8,'d')];await until(()=>detected.includes('d'.repeat(32)));
  epoch++;gate.resolve();await until(()=>accepted.length===2);
  await until(()=>request.ack?.length===2);
  await pause(110);assert.deepEqual(accepted,['d'.repeat(32),'f'.repeat(32)]);
  assert.equal(requests.size,1);
  player.index=0;epoch++;buffers.clear();segments=[meta(0,'e')];
  await until(()=>accepted.length===3);
 }finally{stop.abort();gate.resolve();await running.catch(e=>{if(e.name!=='AbortError')throw e});delete globalThis.gnarlyGuardianTrace}
 assert.deepEqual(request,{});assert.equal(buffers.size,1);
});

test('a publication for 72–81 s that arrives at 82.92 s cannot replace committed original PCM',async()=>{
 const {liveGuardianReader}=await import('../lib/audio-v2/live-guardian.js');
 const source=new Blob(['fixture']),identity=await crypto.subtle.digest('SHA-256',await source.arrayBuffer());
 const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
 const sha=hex(identity),bytes=Uint8Array.of(1),digest=hex(await crypto.subtle.digest('SHA-256',bytes));
 const step=396900,total=step*12,samples=new Float32Array(step).fill(.125);
 let pos=74,epoch=1,request={},current=8,locked=true;
 const started=Promise.withResolvers(),release=Promise.withResolvers();
 const nativeDecoder=globalThis.OfflineAudioContext;
 globalThis.OfflineAudioContext=class {async decodeAudioData(){return {sampleRate:44100,length:step,numberOfChannels:2,getChannelData:()=>samples}}};
 const publication=i=>({...meta(i,i===8?'c':'d'),sourceHash:sha,start:i*step,
  scale:1,sha:Object.fromEntries(['vocals','drums','bass','other'].map(k=>[k,digest]))});
 const dir={async getFileHandle(name){return {async getFile(){
  if(name==='guardian.json')return new Blob([JSON.stringify({protocol:1,delivery:2,time:Date.now()/1000})]);
  if(name==='request.json')return new Blob([JSON.stringify(request)]);
  if(name==='reply.json')return new Blob([JSON.stringify({...request,delivery:2,model,frames:total,segments:[publication(current)],state:'processing'})]);
  if(locked){started.resolve();await release.promise}
  return new Blob([bytes]);
 },async createWritable(){return {async write(v){request=JSON.parse(v)},async close(){}}}}}};
 const stop=new AbortController();
 const reader=liveGuardianReader({dir,source,signal:stop.signal,onStatus(){},snapshot:()=>({position:pos,streamEpoch:epoch,playing:true}),
  original:{channelCount:2,totalFrames:total,read:({frameCount})=>Array.from({length:2},()=>new Float32Array(frameCount).fill(.25))}});
 const read=()=>reader.read({startFrame:Math.floor(pos*44100),frameCount:1000,epoch,signal:stop.signal});
 try{
  await Promise.race([started.promise,pause(3500)]);
  assert.equal(locked,true);
  const original=await read();assert.ok(original.blend.every(x=>!x));
  pos=82.92;current=9;locked=false;release.resolve();
  let packet;
  for(let tries=0;tries<150;tries++){packet=await read();if(packet.blend.includes(255))break;await pause(10)}
  assert.equal(packet.channels.length,8);assert.ok(packet.blend.includes(255));assert.equal(packet.channels[6][700],.125);
  assert.ok(original.channels[0].every(x=>x===.25));
  epoch++;pos=0;stop.abort();const next=await read();assert.ok(next.blend.every(x=>!x));
 }finally{stop.abort();release.resolve();globalThis.OfflineAudioContext=nativeDecoder}
});

test('rapid track replacement ignores replies from the previous recording and request',async()=>{
 let request={},replies=0,files=0,admitted=0;
 const stop=new AbortController(), buffers=new Map();
 const dir={async getFileHandle(name){return {async getFile(){
  if(name==='request.json')return new Blob([JSON.stringify(request)]);
  if(name==='guardian.json')return new Blob([JSON.stringify({protocol:1,delivery:2,time:Date.now()/1000})]);
  if(name==='reply.json'){
   const i=++replies;
   return new Blob([JSON.stringify({id:i===1?'old':request.id,hash:i===2?'f'.repeat(64):hash,
    delivery:2,model,state:'processing',frames:396900,segments:[meta(0,'a')]})]);
  }
  assert.ok(replies>=3);files++;return new Blob([Uint8Array.of(1)]);
 },async createWritable(){return {async write(data){request=JSON.parse(data)},async close(){}}}}}};
 const player={buffers,index:0,timing:{epoch:1},clock:{paused:false},async add(){
  admitted++;buffers.set(0,true);stop.abort();
 }};
 await connectGuardian({dir,sourceHash:hash,source:new Blob(['replacement']),player,signal:stop.signal,onStatus(){}})
  .catch(e=>{if(e.name!=='AbortError')throw e});
 assert.equal(files,4);assert.equal(admitted,1);assert.deepEqual(request,{});
});

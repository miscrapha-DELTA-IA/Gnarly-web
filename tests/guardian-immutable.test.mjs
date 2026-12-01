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

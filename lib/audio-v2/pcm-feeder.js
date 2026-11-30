import {STREAM_CHUNK_SECONDS} from './pcm-ring.js';
// A producer supplies already decoded, aligned PCM. No fetch/decode in the
// worklet, no assumption that compressed HTTP chunks decode independently.
// One outstanding producer request and one acknowledged append at a time.
// Caller owns cancellation and may restart after natural end.
export async function feedPCM(engine,read,{signal,pollMs=25,keepAlive=false}={}){
 if(typeof read!=='function'||!Number.isFinite(pollMs)||pollMs<10||pollMs>250)throw RangeError('producer');
 const wait=()=>new Promise(resolve=>setTimeout(resolve,pollMs));
 while(!signal?.aborted&&!engine.closed){
  const s=engine.snapshot;
  if(!s.streaming)return;
  if(s.ended){if(!keepAlive)return;await wait();continue}
  const count=Math.min(s.freeFrames,Math.floor(s.sourceRate*STREAM_CHUNK_SECONDS),s.totalFrames-s.nextFrame);
  if(count<=0){await wait();continue}
  const epoch=s.streamEpoch,startFrame=s.nextFrame;
  const channels=await read({epoch,startFrame,frameCount:count,sourceRate:s.sourceRate,channelCount:s.channelCount,signal});
  if(signal?.aborted||engine.closed||!engine.snapshot.streaming)return;
  if(engine.snapshot.streamEpoch!==epoch)continue;
  if(!Array.isArray(channels)||channels.length!==s.channelCount||
     channels.some(c=>!(c instanceof Float32Array)||c.length!==count))
   throw Error('producer returned incomplete or unaligned PCM');
  try{await engine.appendPCM(epoch,startFrame,channels)}
  catch(error){if(engine.snapshot.streamEpoch!==epoch)continue;throw error}
 }
}

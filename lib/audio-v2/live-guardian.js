import {GuardianStemReader, guardianDecoder, GUARDIAN_RATE as RATE, GUARDIAN_SEGMENT_FRAMES as STEP} from './guardian-stem-reader.js';
import {connectGuardian,sha256} from '../guardian-progressive.js';
import {streamRemote} from '../guardian-remote.js';

// The producer always has an aligned original. Missing network/disk data never blocks the ring.
export function liveGuardianReader({original,source,dir,grant,nextHint,snapshot,signal,onStatus}){
 const buffers=new Map();
 const totalFrames=original.totalFrames;
 let observe;
 let epoch=-1,firstWet=-1,lastWetEnd=-1;
 const index=()=>Math.max(0,Math.min(Math.ceil(totalFrames/STEP)-1,Math.floor((snapshot()?.position||0)*RATE/STEP)));
 const player={
  deliverySeconds:1,
  buffers,get timing(){const s=snapshot();return {position:s?.position||0,rate:s?.targetRate||1,effectiveRate:s?.rate||1,epoch:s?.streamEpoch??-1,nextFrame:s?.nextFrame||0,deliverySeconds:this.deliverySeconds,ahead:s?.bufferedAhead||0}},get index(){return index()},get ready(){return buffers.has(index())},
  get clock(){const s=snapshot();return {duration:totalFrames/RATE,paused:s?!s.playing:false,playbackRate:s?.rate||1}},
 };
 const prune=()=>{for(const i of buffers.keys())if(i<index()||i>index()+2)buffers.delete(i)};
 async function receive(){
  const before=performance.now();const hash=await sha256(await source.arrayBuffer());
  globalThis.gnarlyGuardianTrace?.({event:'source_hash',hash,ms:performance.now()-before,mono:performance.now()});
  signal.throwIfAborted();
  const decode=guardianDecoder();
  player.add=async(meta,files,active,frames,observer,valid=()=>true)=>{
   observe=observer;
   const atEpoch=snapshot()?.streamEpoch;
   if(frames!==undefined && frames!==totalFrames)throw Error('Duração Guardian divergente.');
   const reader=new GuardianStemReader({sourceHash:hash,totalFrames,observe:(event,kind,ms)=>observe?.(event,{kind,index:meta.index,ms}),decode,readSegment:async()=>({sourceHash:hash,meta,files})});
   const channels=await reader.segment(meta.index,active);
   active.throwIfAborted();prune();
   if(valid() && atEpoch===snapshot()?.streamEpoch && meta.index>=index() && meta.index<=index()+2)buffers.set(meta.index,channels);
  };
  if(grant)await streamRemote(grant,source,player,signal,onStatus,hash);
  else{
   let delay=500;
   while(!signal.aborted){
    try{
     await connectGuardian({dir,source,sourceHash:hash,player,signal,onStatus,nextHint});
     return;
    }catch(error){
     signal.throwIfAborted();
     const transient=['NotReadableError','NotFoundError','InvalidStateError'].includes(error.name)||
      /Guardian indisponível|Guardian não respondeu|Guardian em uso/.test(error.message);
     if(!transient)throw error;
     onStatus('Áudio original · reconectando ao Guardian local…');
     await new Promise(resolve=>{
      const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve()};
      const timer=setTimeout(done,delay);
      signal.addEventListener('abort',done,{once:true});
      if(signal.aborted)done();
     });
     delay=Math.min(5000,delay*2);
    }
   }
  }
 }
 void receive().catch(error=>{if(!signal.aborted)onStatus(error.message)});
 return {totalFrames,async read(request){
  const {startFrame,frameCount}=request;
  if(request.epoch!==epoch){epoch=request.epoch;firstWet=-1;lastWetEnd=-1;}
  prune();
  const channels=Array.from({length:8},()=>new Float32Array(frameCount)),blend=new Uint8Array(frameCount);
  let offset=0;
  while(offset<frameCount){
   const at=startFrame+offset,i=Math.floor(at/STEP),local=at%STEP;
   const count=Math.min(frameCount-offset,STEP-local),segment=buffers.get(i);
   if(segment){
    for(let ch=0;ch<8;ch++)channels[ch].set(segment[ch].subarray(local,local+count),offset);
    if(lastWetEnd!==at)firstWet=at;
    const end=buffers.has(i+1)?Infinity:Math.min((i+1)*STEP,totalFrames);
    for(let j=0;j<count;j++)blend[offset+j]=Math.round(255*Math.min(1,(at+j-firstWet)/441,(end-at-j-1)/441));
    lastWetEnd=at+count;
   }else{
    const pcm=await original.read({...request,startFrame:at,frameCount:count,channelCount:original.channelCount});
    channels[0].set(pcm[0],offset);channels[1].set(pcm[1]||pcm[0],offset);
   }
   offset+=count;
  }
  return {channels,blend,onAppend:observe&&blend.some(Boolean)?()=>observe("pcm_append",{startFrame,epoch}):undefined};
 }};
}

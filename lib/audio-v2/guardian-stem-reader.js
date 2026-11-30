// Adapter for the Codex Guardian progressive manifest (PR #170).
// Does not own a Guardian request or switch legacy playback. The caller
// supplies the verified recording identity and a cancellable segment reader.
import {feedPCM} from './pcm-feeder.js';
import {STEM_ORDER} from './pcm-transport.js';
export const GUARDIAN_RATE=44100,GUARDIAN_SEGMENT_FRAMES=9*GUARDIAN_RATE;
const MAX_BYTES=4*1024*1024;
const hashPattern=/^[a-f0-9]{64}$/;
async function digest(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export class GuardianStemReader{
 constructor({sourceHash,totalFrames,readSegment,decode}){
  if(!hashPattern.test(sourceHash)||!Number.isInteger(totalFrames)||totalFrames<1||totalFrames>600*GUARDIAN_RATE||
     typeof readSegment!=='function'||typeof decode!=='function')throw RangeError('Guardian reader configuration');
  this.sourceHash=sourceHash;this.totalFrames=totalFrames;this.readSegment=readSegment;this.decode=decode;
  this.cached=null;
 }
 async segment(index,signal){
  if(signal?.aborted)throw signal.reason;
  if(this.cached?.index===index)return this.cached.channels;
  this.cached=null;
  const start=index*GUARDIAN_SEGMENT_FRAMES,frames=Math.min(GUARDIAN_SEGMENT_FRAMES,this.totalFrames-start);
  if(frames<1)throw RangeError('Guardian index');
  const {sourceHash,meta,files}=await this.readSegment({index,sourceHash:this.sourceHash,signal});
  if(signal?.aborted)throw signal.reason;
  if(sourceHash!==this.sourceHash||meta?.index!==index||meta.start!==start||meta.frames!==frames||
     !Number.isFinite(meta.scale)||meta.scale<1||meta.scale>16||
     !Array.isArray(files)||files.length!==4)throw Error('Guardian identity, scale or alignment');
  const channels=[];
  // Sequential decoding caps transient allocations; cache exactly one segment.
  for(let i=0;i<4;i++){
   const bytes=files[i],expected=meta.sha?.[STEM_ORDER[i]];
   if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_BYTES||
      !hashPattern.test(expected)||await digest(bytes)!==expected)throw Error('Guardian segment integrity');
   const b=await this.decode(bytes);
   if(signal?.aborted)throw signal.reason;
   if(b.sampleRate!==GUARDIAN_RATE||b.numberOfChannels!==2||b.length!==frames)throw Error('Guardian PCM alignment');
   for(let ch=0;ch<2;ch++){
    const src=b.getChannelData(ch),out=new Float32Array(frames);
    for(let j=0;j<frames;j++){
     const v=src[j]*meta.scale;
     if(!Number.isFinite(v)||Math.abs(v)>4)throw Error('Guardian invalid PCM');
     out[j]=v;
    }
    channels.push(out);
   }
  }
  this.cached={index,channels};return channels;
 }
 async read({startFrame,frameCount,sourceRate,channelCount,signal}){
  if(sourceRate!==GUARDIAN_RATE||channelCount!==8||!Number.isInteger(startFrame)||startFrame<0||
     !Number.isInteger(frameCount)||frameCount<1||frameCount>GUARDIAN_RATE/2||startFrame+frameCount>this.totalFrames)
   throw RangeError('Guardian read');
  const out=Array.from({length:8},()=>new Float32Array(frameCount));
  let copied=0;
  while(copied<frameCount){
   const at=startFrame+copied,index=Math.floor(at/GUARDIAN_SEGMENT_FRAMES),offset=at%GUARDIAN_SEGMENT_FRAMES;
   const channels=await this.segment(index,signal),n=Math.min(frameCount-copied,channels[0].length-offset);
   for(let ch=0;ch<8;ch++)out[ch].set(channels[ch].subarray(offset,offset+n),copied);
   copied+=n;
  }
  return out;
 }
}
export function guardianDecoder(){
 const Ctor=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
 if(!Ctor)throw Error('OfflineAudioContext unavailable');
 const context=new Ctor(2,1,GUARDIAN_RATE);
 return bytes=>context.decodeAudioData(bytes);
}
export async function feedGuardianStems(engine,reader,{signal,capacitySeconds=4}={}){
 await engine.beginStemStream({sourceRate:GUARDIAN_RATE,totalFrames:reader.totalFrames,capacitySeconds});
 return feedPCM(engine,request=>reader.read(request),{signal});
}

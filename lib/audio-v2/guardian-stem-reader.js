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
 constructor({sourceHash,totalFrames,readSegment,decode,observe}){
  if(!hashPattern.test(sourceHash)||!Number.isInteger(totalFrames)||totalFrames<1||totalFrames>600*GUARDIAN_RATE||
     typeof readSegment!=='function'||typeof decode!=='function')throw RangeError('Guardian reader configuration');
  this.observe=observe;this.sourceHash=sourceHash;this.totalFrames=totalFrames;this.readSegment=readSegment;this.decode=decode;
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
     !Number.isFinite(meta.scale)||meta.scale<1||meta.scale>64||
     !Array.isArray(files)||files.length!==4)throw Error('Guardian identity, scale or alignment');
  const channels=[];
  // Sequential decoding caps transient allocations; cache exactly one segment.
  for(let i=0;i<4;i++){
   const before=performance.now();
   const bytes=files[i],expected=meta.sha?.[STEM_ORDER[i]];
   if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>MAX_BYTES||
      !hashPattern.test(expected)||await digest(bytes)!==expected)throw Error('Guardian segment integrity');
   this.observe?.('validated',STEM_ORDER[i],performance.now()-before);
   const validated=performance.now();
   const b=await this.decode(bytes);
   this.observe?.('decoded',STEM_ORDER[i],performance.now()-validated);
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

// Real GNSTEM01 package from NightcoreLab stem_package.py. Only the manifest
// is read at open; each segment is sliced on demand and hash-checked by reader.
export async function openGuardianStemReader(file,{sourceHash,decode=guardianDecoder()}={}){
 if(!hashPattern.test(sourceHash)||!file||typeof file.slice!=='function'||!Number.isSafeInteger(file.size)||file.size<17)
  throw Error('Guardian package input');
 const header=new Uint8Array(await file.slice(0,16).arrayBuffer());
 if(header.length!==16||new TextDecoder().decode(header.subarray(0,8))!=='GNSTEM01')throw Error('Guardian package magic');
 const length=Number(new DataView(header.buffer).getBigUint64(8,true));
 if(!Number.isSafeInteger(length)||length<1||length>131072||16+length>file.size)throw Error('Guardian manifest size');
 const data=JSON.parse(await file.slice(16,16+length).text());
 if(data.source!==sourceHash||!Number.isInteger(data.frames)||data.frames<1||data.frames>600*GUARDIAN_RATE||
    !Array.isArray(data.segments)||data.segments.length!==Math.ceil(data.frames/GUARDIAN_SEGMENT_FRAMES))throw Error('Guardian manifest identity');
 let offset=16+length;
 const parts=data.segments.map((meta,index)=>{
  const start=index*GUARDIAN_SEGMENT_FRAMES,frames=Math.min(GUARDIAN_SEGMENT_FRAMES,data.frames-start);
  if(meta.start!==start||meta.frames!==frames||!Number.isFinite(meta.scale)||meta.scale<1||meta.scale>64||
     !Array.isArray(meta.sizes)||meta.sizes.length!==4||STEM_ORDER.some(k=>!hashPattern.test(meta.sha?.[k])))
   throw Error('Guardian manifest alignment');
  const ranges=meta.sizes.map(size=>{
   if(!Number.isSafeInteger(size)||size<1||size>MAX_BYTES||offset+size>file.size)throw Error('Guardian payload size');
   const from=offset;offset+=size;return [from,offset];
  });
  return {meta:{...meta,index},ranges};
 });
 if(offset!==file.size)throw Error('Guardian package trailing bytes');
 return new GuardianStemReader({sourceHash,totalFrames:data.frames,decode,readSegment:async({index,signal})=>{
  if(signal?.aborted)throw signal.reason;
  const part=parts[index];if(!part)throw RangeError('Guardian index');
  const files=await Promise.all(part.ranges.map(([from,to])=>file.slice(from,to).arrayBuffer()));
  if(signal?.aborted)throw signal.reason;
  return {sourceHash,meta:part.meta,files};
 }});
}

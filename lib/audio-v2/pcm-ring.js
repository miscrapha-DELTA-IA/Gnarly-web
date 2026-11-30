// Absolute-frame bounded PCM ring. Single producer via acknowledged messages;
// the worklet owns all indices, so no SharedArrayBuffer/COOP/COEP is needed.
export const STREAM_HISTORY_SECONDS=.12;
export const STREAM_LOOKAHEAD_SECONDS=.12;
export const STREAM_CHUNK_SECONDS=.5;
export function streamFormat({sourceRate,channelCount,totalFrames,capacitySeconds=4,layout='pcm'}){
 if(!Number.isFinite(sourceRate)||sourceRate<8000||sourceRate>192000||
    !Number.isInteger(sourceRate)||!(layout==='pcm'&&[1,2].includes(channelCount)||layout==='stems'&&channelCount===8)||
    !Number.isSafeInteger(totalFrames)||totalFrames<1||totalFrames>sourceRate*86400||
    !Number.isFinite(capacitySeconds)||capacitySeconds<1||capacitySeconds>8)
  throw RangeError('stream format');
 const capacityFrames=Math.ceil(sourceRate*capacitySeconds);
 if(capacityFrames*channelCount*4>16*1024*1024)throw RangeError('stream memory budget');
 return {sourceRate,channelCount,totalFrames,capacityFrames,layout};
}
export class PCMRing{
 constructor(format,storage){
  const {sourceRate,channelCount,totalFrames,capacityFrames}=format;
  if(!Number.isInteger(capacityFrames)||capacityFrames<sourceRate||capacityFrames>sourceRate*8)throw RangeError('capacity');
  this.sourceRate=sourceRate;this.channelCount=channelCount;this.totalFrames=totalFrames;this.capacity=capacityFrames;
  this.channels=storage??Array.from({length:channelCount},()=>new Float32Array(capacityFrames));
  if(this.channels.length!==channelCount||this.channels.some(c=>!(c instanceof Float32Array)||c.length!==capacityFrames))
   throw RangeError('ring storage');
  this.history=Math.ceil(sourceRate*STREAM_HISTORY_SECONDS)+64;
  this.lookahead=Math.ceil(sourceRate*STREAM_LOOKAHEAD_SECONDS)+64;
  this.maxChunk=Math.floor(sourceRate*STREAM_CHUNK_SECONDS);
  this.reset(0);
 }
 reset(position){
  this.start=this.end=Math.max(0,Math.floor(position)-this.history);
 }
 get free(){return this.capacity-(this.end-this.start)}
 reclaim(position){this.start=Math.max(this.start,Math.min(this.end,Math.floor(position)-this.history))}
 append(start,channels,blend){
  const count=channels?.[0]?.length;
  if(start!==this.end||!Number.isSafeInteger(start)||!Number.isInteger(count)||count<1||
     count>this.maxChunk||count>this.free||start+count>this.totalFrames||
     channels.length!==this.channelCount||channels.some(c=>!(c instanceof Float32Array)||c.length!==count))
   throw RangeError('PCM append rejected: order, size or credit');
  if(blend!==undefined && (!(blend instanceof Uint8Array)||blend.length!==count||channels.length!==8))throw RangeError('Invalid stem blend');
  const offset=start%this.capacity,first=Math.min(count,this.capacity-offset);
  for(let ch=0;ch<this.channelCount;ch++){
   const input=channels[ch],ring=this.channels[ch];
   ring.set(input.subarray(0,first),offset);
   if(first<count)ring.set(input.subarray(first),0);
  }
  if(blend){
   this.blend??=new Uint8Array(this.capacity).fill(255);
   this.blend.set(blend.subarray(0,first),offset);
   if(first<count)this.blend.set(blend.subarray(first),0);
  }else if(this.blend){
   this.blend.fill(255,offset,offset+first);
   if(first<count)this.blend.fill(255,0,count-first);
  }
  this.end+=count;
 }
 ready(position,threshold){
  const at=Math.floor(position);
  return this.start<=Math.max(0,at-this.history)&&
   this.end>=Math.min(this.totalFrames,Math.ceil(position)+threshold);
 }
}

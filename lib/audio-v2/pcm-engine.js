import {PCM_LIMIT_BYTES} from './pcm-transport.js';
import {buildSincTable} from './sinc-resampler.js';
import {streamFormat,STREAM_CHUNK_SECONDS} from './pcm-ring.js';
// Experimental local/offline tape mode. No production transport mutation.
export class PCMEngineV2 {
 static async create(ctx){
  if(!ctx?.audioWorklet||typeof AudioWorkletNode!=='function')throw Error('AudioWorklet unavailable');
  await ctx.audioWorklet.addModule(new URL('./pcm-worklet.js',import.meta.url));
  const node=new AudioWorkletNode(ctx,'gnarly-pcm-v2',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});
  return new PCMEngineV2(ctx,node);
 }
 constructor(ctx,node){
  this.ctx=ctx;this.node=node;this.sequence=0;this.pending=new Map();this.closed=false;this.appendPending=null;
  this.snapshot={position:0,duration:0,rate:1,targetRate:1,mode:'tape',pitchSemitones:0,bassDB:0,reverb:0,playing:false,ended:false,streaming:false,buffering:false,streamEpoch:0};
  node.port.onmessage=({data:m})=>{
   if(this.closed)return;
   if(m.type!=='error')this.snapshot=m;
   const pending=this.pending.get(m.sequence);
   if(pending&&(m.type==='ack'||m.type==='error')){
    this.pending.delete(m.sequence);clearTimeout(pending.timer);
    if(m.type==='error')pending.reject(Error(m.message));else pending.resolve(m);
   }
  };
  node.onprocessorerror=()=>this.close(Error('AudioWorklet processor error'));
 }
 connect(destination=this.ctx.destination){if(this.closed)throw Error('closed');this.node.connect(destination)}
 command(type,fields={},transfer=[]){
  if(this.closed)return Promise.reject(Error('closed'));
  const sequence=++this.sequence;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(sequence);this.close(Error('PCM command timed out'));reject(Error('PCM command timed out'))},3000);
   this.pending.set(sequence,{resolve,reject,timer});
   try{this.node.port.postMessage({type,sequence,...fields},transfer)}
   catch(error){clearTimeout(timer);this.pending.delete(sequence);reject(error)}
  });
 }
 async loadAudioBuffer(buffer){
  if(!buffer||buffer.numberOfChannels<1||buffer.numberOfChannels>2||
    buffer.length*buffer.numberOfChannels*4>PCM_LIMIT_BYTES)throw RangeError('PCM memory budget');
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>new Float32Array(buffer.getChannelData(i)));
  const table=buildSincTable(buffer.sampleRate,this.ctx.sampleRate);
  return this.command('load',{channels,sourceRate:buffer.sampleRate,table},[...channels.map(c=>c.buffer),table.buffer]);
 }
 async beginStream(options){
  const f=streamFormat(options);
  const storage=Array.from({length:f.channelCount},()=>new Float32Array(f.capacityFrames));
  const table=buildSincTable(f.sourceRate,this.ctx.sampleRate);
  return this.command('stream',{options:{sourceRate:f.sourceRate,channelCount:f.channelCount,totalFrames:f.totalFrames,capacitySeconds:options.capacitySeconds??4,layout:f.layout},table,storage},[table.buffer,...storage.map(c=>c.buffer)]);
 }
 async appendPCM(epoch,startFrame,channels,blend){
  if(this.appendPending)throw Error('one PCM append in flight');
  const s=this.snapshot,count=channels?.[0]?.length;
  if(!s.streaming||epoch!==s.streamEpoch||startFrame!==s.nextFrame||
     !Number.isInteger(count)||count<1||count>Math.min(s.freeFrames,Math.floor(s.sourceRate*STREAM_CHUNK_SECONDS),s.totalFrames-startFrame)||
     !Array.isArray(channels)||channels.length!==s.channelCount||channels.some(c=>!(c instanceof Float32Array)||c.length!==count))
   throw RangeError('PCM append rejected: epoch, order, size or credit');
  // Copy only one bounded chunk; never detach the producer's own storage.
  const copies=channels.map(c=>new Float32Array(c));
  if(blend!==undefined && (!(blend instanceof Uint8Array)||blend.length!==count||!s.stems))throw RangeError('Guardian blend');
  const route=blend?.slice();
  const transfers=copies.map(c=>c.buffer);
  if(route)transfers.push(route.buffer);
  const pending=this.command('append',{epoch,startFrame,channels:copies,blend:route},transfers);
  this.appendPending=pending;
  try{return await pending}finally{if(this.appendPending===pending)this.appendPending=null}
 }
 beginStemStream(options){return this.beginStream({...options,channelCount:8,layout:'stems'})}
 setStemLevel(kind,value){return this.command('stem-level',{kind,value})}
 setControls(values){return this.command('controls',{values})}
 setSpeed(value){return this.command('rate',{value})}
 setPitchMode(mode,semitones=0){return this.command('pitch',{mode,semitones})}
 setPreservePitch(enabled){return this.setPitchMode(enabled?'stretch':'tape',0)}
 setEffects(bassDB,reverb){return this.command('effects',{bassDB,reverb})}
 seek(seconds){return this.command('seek',{seconds})}
 play(){return this.command('play')}
 pause(){return this.command('pause')}
 close(error=Error('PCM engine closed')){
  if(this.closed)return;this.closed=true;
  this.node.disconnect();this.node.port.onmessage=null;this.node.port.close();
  for(const {timer,reject} of this.pending.values()){clearTimeout(timer);reject(error)}
  this.pending.clear();
 }
}

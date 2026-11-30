import {PCMTransport} from './pcm-transport.js';
class GnarlyPCMProcessor extends AudioWorkletProcessor {
 constructor(){
  super();this.transport=new PCMTransport(sampleRate);this.blocks=0;this.sequence=0;
  this.port.onmessage=({data:m})=>{
   try{
    switch(m.type){
     case 'load':if(!m.table)throw Error('Missing precomputed sinc table');this.transport.load(m.channels,m.sourceRate,m.table);break;
     case 'stream':this.transport.beginStream(m.options,m.table,m.storage);break;
     case 'append':this.transport.appendPCM(m.epoch,m.startFrame,m.channels,m.blend);break;
     case 'controls':this.transport.setControls(m.values);break;
     case 'rate':this.transport.setRate(m.value);break;
     case 'pitch':this.transport.setPitchMode(m.mode,m.semitones);break;
     case 'stem-level':this.transport.setStemLevel(m.kind,m.value);break;
     case 'effects':this.transport.setEffects(m.bassDB,m.reverb);break;
     case 'adopt':{
      const t=this.transport,frame=m.seconds*t.sourceRate;
      if(t.playing||!Number.isFinite(frame)||!t.ring?.ready(frame,t.ring.lookahead))throw Error('Handoff outside buffered range');
      t.position=frame;t.stretch.reset();break;
     }
     case 'seek':this.transport.seek(m.seconds);break;
     case 'play':this.transport.play();break;
     case 'pause':this.transport.pause();break;
     default:throw Error('Unknown command');
    }
    this.sequence=m.sequence;this.report('ack');
   }catch(e){this.port.postMessage({type:'error',sequence:m.sequence,message:String(e.message||e)})}
  };
 }
 report(type){
  const t=this.transport,r=t.ring;
  this.port.postMessage({type,sequence:this.sequence,firstStemSample:t.firstStemSample,position:t.currentTime,duration:t.duration,rate:t.rate,targetRate:t.targetRate,mode:t.mode,pitchSemitones:t.pitchSemitones,bassDB:t.dsp.bassDB,reverb:t.dsp.reverb,playing:t.playing,ended:t.ended,stems:t.stems,guardianWet:t.ring?.blend?t.ring.blend[Math.floor(t.position)%r.capacity]>0:t.stems,stemLevels:Array.from(t.stemTarget),stemRMS:Array.from(t.stemMeter,x=>Math.sqrt(Math.max(0,x))),streaming:!!r,buffering:t.buffering,streamEpoch:t.streamEpoch,underruns:t.underruns,sourceRate:t.sourceRate,totalFrames:t.frames,channelCount:t.channels.length,bufferStartFrame:r?.start??0,nextFrame:r?.end??0,freeFrames:r?.free??0,capacityFrames:r?.capacity??0,bufferedAhead:r?Math.max(0,r.end-t.position)/t.sourceRate:0});
 }
 process(inputs,outputs){
  const out=outputs[0];if(!out?.length)return true;
  const wasPlaying=this.transport.playing,wasBuffering=this.transport.buffering;
  this.transport.render(out);
  if(wasPlaying&&!this.transport.playing)this.report('ended');
  else if(wasBuffering!==this.transport.buffering)this.report('buffering');
  else if(++this.blocks>=Math.ceil(sampleRate/out[0].length/10)){
   this.blocks=0;if(this.transport.playing)this.report('position');
  }
  return true;
 }
}
registerProcessor('gnarly-pcm-v2',GnarlyPCMProcessor);

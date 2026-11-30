import {PCMTransport} from './pcm-transport.js';
class GnarlyPCMProcessor extends AudioWorkletProcessor {
 constructor(){
  super();this.transport=new PCMTransport(sampleRate);this.blocks=0;this.sequence=0;
  this.port.onmessage=({data:m})=>{
   try{
    switch(m.type){
     case 'load':if(!m.table)throw Error('Missing precomputed sinc table');this.transport.load(m.channels,m.sourceRate,m.table);break;
     case 'rate':this.transport.setRate(m.value);break;
     case 'pitch':this.transport.setPitchMode(m.mode,m.semitones);break;
     case 'effects':this.transport.setEffects(m.bassDB,m.reverb);break;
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
  const t=this.transport;
  this.port.postMessage({type,sequence:this.sequence,position:t.currentTime,duration:t.duration,rate:t.rate,targetRate:t.targetRate,mode:t.mode,pitchSemitones:t.pitchSemitones,bassDB:t.dsp.bassDB,reverb:t.dsp.reverb,playing:t.playing,ended:t.ended});
 }
 process(inputs,outputs){
  const out=outputs[0];if(!out?.length)return true;
  const wasPlaying=this.transport.playing;
  this.transport.render(out);
  if(wasPlaying&&!this.transport.playing)this.report('ended');
  else if(++this.blocks>=Math.ceil(sampleRate/out[0].length/10)){
   this.blocks=0;if(this.transport.playing)this.report('position');
  }
  return true;
 }
}
registerProcessor('gnarly-pcm-v2',GnarlyPCMProcessor);

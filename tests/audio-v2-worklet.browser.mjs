import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const type=process.env.GNARLY_BROWSER==='webkit'?webkit:chromium;
const browser=await type.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.route('**/audio-v2-test-host',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><button id="start">start</button>'}));
 await page.goto('http://127.0.0.1:8765/audio-v2-test-host');
 await page.evaluate(()=>{
  document.querySelector('#start').onclick=()=>{
   window.result=(async()=>{
    const ctx=new AudioContext({sampleRate:48000});
    await ctx.resume();
    const {PCMEngineV2}=await import('/lib/audio-v2/pcm-engine.js');
    const engine=await PCMEngineV2.create(ctx);
    const meter=ctx.createAnalyser(),silent=ctx.createGain();
    silent.gain.value=0;engine.connect(meter);meter.connect(silent);silent.connect(ctx.destination);
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
     const sr=ctx.sampleRate,buffer=ctx.createBuffer(2,sr*8,sr);
     for(let ch=0;ch<2;ch++){const data=buffer.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]=.4*Math.sin(2*Math.PI*(ch?660:440)*i/sr)}
     await engine.loadAudioBuffer(buffer);await engine.play();await wait(250);
     const results=[];
     for(const rate of [.5,.8,1,1.25,2]){
      await engine.setSpeed(rate);await wait(200);
      const start=engine.snapshot.position;await wait(450);
      const end=engine.snapshot.position,pcm=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(pcm);
      let peak=0;for(const x of pcm){if(!Number.isFinite(x))throw Error('nonfinite');peak=Math.max(peak,Math.abs(x))}
      results.push({rate,actual:engine.snapshot.rate,advance:end-start,peak,duration:engine.snapshot.duration});
     }
     await engine.pause();await engine.seek(0);
     await engine.setPreservePitch(true);await engine.setSpeed(.8);await engine.play();
     meter.fftSize=4096;
     const stretch=[];
     for(const [rate,semitones] of [[.8,0],[1.25,0],[1.5,12],[1,-12]]){
      await engine.setSpeed(rate);await engine.setPitchMode('stretch',semitones);await wait(350);
      const start=engine.snapshot.position;await wait(400);
      const pcm=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(pcm);
      // The analyser downmixes 440 Hz + 660 Hz; compare energy at both
      // expected frequencies rather than treating stereo as a single tone.
      const amplitude=hz=>{let a=0,b=0;for(let i=0;i<pcm.length;i++){const x=2*Math.PI*hz*i/sr;a+=pcm[i]*Math.cos(x);b+=pcm[i]*Math.sin(x)}return Math.hypot(a,b)*2/pcm.length};
      const pitch=2**(semitones/12);
      stretch.push({rate,semitones,advance:engine.snapshot.position-start,mode:engine.snapshot.mode,
       pitch:engine.snapshot.pitchSemitones,a440:amplitude(440*pitch),a660:amplitude(660*pitch)});
     }
     await engine.pause();await engine.seek(0);
     await engine.setControls({speed:1,mode:'tape',bassDB:0,reverb:0});await engine.play();
     const latency=[];
     for(let k=0;k<16;k++){
      const speed=k%2?.8:1.5,bassDB=k%2?12:0,reverb=k%2?.5:0,started=performance.now();
      const ack=await engine.setControls({speed,mode:k%4===0?'stretch':'tape',bassDB,reverb});
      if(ack.targetRate!==speed||ack.bassDB!==bassDB||ack.reverb!==reverb)throw Error('partial control transaction');
      latency.push(performance.now()-started);await wait(35);
     }
     const controlBurst={maxAckMs:Math.max(...latency),medianAckMs:latency.sort((a,b)=>a-b)[8],position:engine.snapshot.position,underruns:engine.snapshot.underruns};
     await engine.pause();await engine.seek(0);
     const combined=[];
     for(const mode of ['tape','stretch']){
      await engine.setPitchMode(mode,mode==='stretch'?7:0);
      for(const rate of [.5,1.25,2]){
       await engine.seek(0);await engine.setSpeed(rate);await engine.play();
       const start=engine.snapshot.position;
       for(let k=0;k<12;k++){await engine.setEffects(k%2?12:0,k%2?.5:0);await wait(18)}
       await engine.setEffects(12,.5);await wait(300);
       const pcm=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(pcm);
       let peak=0;for(const x of pcm){if(!Number.isFinite(x))throw Error('nonfinite effects');peak=Math.max(peak,Math.abs(x))}
       combined.push({mode,rate,bassDB:engine.snapshot.bassDB,reverb:engine.snapshot.reverb,
        advance:engine.snapshot.position-start,peak,duration:engine.snapshot.duration});
       await engine.pause();
      }
     }
     const paused=await engine.pause();await wait(100);
     const frame=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(frame);
     const peakPaused=frame.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
     await engine.seek(3);const sought=engine.snapshot.position;
     await engine.play();await wait(250);const resumed=engine.snapshot.position;
     await engine.pause();await engine.setSpeed(1);await engine.setPitchMode('stretch',0);
     await engine.beginStream({sourceRate:sr,channelCount:2,totalFrames:sr*3,capacitySeconds:1});
     const push=async()=>{
      const s=engine.snapshot,count=Math.min(Math.floor(sr*.5),s.freeFrames,s.totalFrames-s.nextFrame);
      if(count<=0)return;
      const channels=Array.from({length:2},(_,ch)=>Float32Array.from({length:count},(_,i)=>.4*Math.sin(2*Math.PI*(ch?660:440)*(s.nextFrame+i)/sr)));
      return engine.appendPCM(s.streamEpoch,s.nextFrame,channels);
     };
     await engine.play();await wait(120);
     const initial={position:engine.snapshot.position,buffering:engine.snapshot.buffering,underruns:engine.snapshot.underruns};
     await push();await wait(850);
     const stalled={position:engine.snapshot.position,buffering:engine.snapshot.buffering,underruns:engine.snapshot.underruns};
     await wait(160);const frozen=engine.snapshot.position;
     await push();await wait(180);const recovered=engine.snapshot.position;
     const epoch=engine.snapshot.streamEpoch;await engine.seek(1.5);
     let staleRejected=false;try{await engine.appendPCM(epoch,engine.snapshot.nextFrame,[new Float32Array(10),new Float32Array(10)])}catch{staleRejected=true}
     const seekPosition=engine.snapshot.position;
     await push();await push();await wait(180);
     const stream={initial,stalled,frozen,recovered,seekPosition,staleRejected,afterSeek:engine.snapshot.position,capacityFrames:engine.snapshot.capacityFrames,duration:engine.snapshot.duration};
     await engine.pause();
     await engine.setSpeed(.8);await engine.setEffects(0,0);await engine.setPreservePitch(true);
     await engine.beginStemStream({sourceRate:sr,totalFrames:sr*4,capacitySeconds:2});
     const supply=async()=>{
      const s=engine.snapshot,count=Math.min(sr/2,s.freeFrames,s.totalFrames-s.nextFrame);
      if(count<=0)return;
      const channels=Array.from({length:8},(_,ch)=>Float32Array.from({length:count},(_,i)=>.12*Math.sin(2*Math.PI*[220,330,440,550][ch>>1]*(s.nextFrame+i)/sr)));
      await engine.appendPCM(s.streamEpoch,s.nextFrame,channels);
     };
     for(let i=0;i<4;i++)await supply();
     await engine.play();await wait(300);const initialMeters=engine.snapshot.stemRMS;
     await engine.setStemLevel('vocals',0);await wait(450);
     const mutedMeters=engine.snapshot.stemRMS,stemPosition=engine.snapshot.position;
     await engine.setStemLevel('bass',2);await wait(250);
     const stem={initialMeters,mutedMeters,stemPosition,afterGain:engine.snapshot.position,levels:engine.snapshot.stemLevels,underruns:engine.snapshot.underruns,capacity:engine.snapshot.capacityFrames,stems:engine.snapshot.stems};
     await engine.pause();
     return {results,stretch,combined,controlBurst,paused:paused.position,peakPaused,sought,resumed,stream,stem};
    }finally{engine.close();await ctx.close()}
   })();
  };
 });
 await page.click('#start');const data=await page.evaluate(()=>window.result);
 for(const r of data.results){
  assert.ok(Math.abs(r.rate-r.actual)<.001,JSON.stringify(r));
  assert.ok(r.advance>r.rate*.25&&r.advance<r.rate*.7,JSON.stringify(r));
  assert.ok(r.peak>.1&&r.peak<.842,JSON.stringify(r));assert.equal(r.duration,8);
 }
 for(const r of data.stretch){assert.equal(r.mode,'stretch');assert.equal(r.pitch,r.semitones);assert.ok(r.advance>r.rate*.2&&r.advance<r.rate*.7,JSON.stringify(r));assert.ok(r.a440>.015&&r.a660>.015,JSON.stringify(r));}
 for(const r of data.combined){assert.equal(r.bassDB,12);assert.equal(r.reverb,.5);assert.equal(r.duration,8);assert.ok(r.advance>r.rate*.15,JSON.stringify(r));assert.ok(r.peak>.005&&r.peak<.842,JSON.stringify(r));}
 assert.ok(data.peakPaused<.001,JSON.stringify(data));assert.equal(data.sought,3);assert.ok(data.resumed>3);
 assert.ok(data.controlBurst.position>.1&&data.controlBurst.underruns===0,JSON.stringify(data.controlBurst));
 console.log('RC2 atomic controls latency',JSON.stringify(data.controlBurst));
 const q=data.stream;
 assert.equal(q.initial.position,0);assert.equal(q.initial.buffering,true);assert.equal(q.initial.underruns,0);
 assert.equal(q.stalled.buffering,true);assert.equal(q.stalled.underruns,1);assert.ok(q.stalled.position>0&&q.stalled.position<.5);
 assert.equal(q.frozen,q.stalled.position);assert.ok(q.recovered>q.frozen);assert.equal(q.seekPosition,1.5);
 assert.ok(q.staleRejected);assert.ok(q.afterSeek>1.5);assert.equal(q.capacityFrames,48000);assert.equal(q.duration,3);
 const m=data.stem;
 assert.equal(m.stems,true);assert.ok(m.initialMeters.every(x=>x>.02),JSON.stringify(m));
 assert.ok(m.mutedMeters[0]<.004&&m.mutedMeters.slice(1).every(x=>x>.02),JSON.stringify(m));
 assert.equal(m.levels[2],2);assert.ok(m.afterGain>m.stemPosition);assert.equal(m.underruns,0);assert.equal(m.capacity,96000);
 console.log('GNARLY v0.6 real AudioWorklet, muted device output',JSON.stringify(data));
}finally{await browser.close()}

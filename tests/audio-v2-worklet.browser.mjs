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
     const paused=await engine.pause();await wait(100);
     const frame=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(frame);
     const peakPaused=frame.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
     await engine.seek(3);const sought=engine.snapshot.position;
     await engine.play();await wait(250);const resumed=engine.snapshot.position;
     return {results,stretch,paused:paused.position,peakPaused,sought,resumed};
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
 assert.ok(data.peakPaused<.001,JSON.stringify(data));assert.equal(data.sought,3);assert.ok(data.resumed>3);
 console.log('GNARLY v0.3 real AudioWorklet, muted device output',JSON.stringify(data));
}finally{await browser.close()}

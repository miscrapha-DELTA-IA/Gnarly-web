import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage();
await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
// Real offline Web Audio rendering; never send these stress signals to speakers.
const effectStress=await page.evaluate(async()=>{
 const {createAlgorithmicHall,masteringLevels,peakCeilingCurve,OUTPUT_HEADROOM_DB}=await import('./lib/audio-engine.js');
 const sr=48000,n=sr*3,results=[];
 for(const rate of [.5,.8,1,1.25,2]){
  const ctx=new OfflineAudioContext(1,n,sr),source=ctx.createBufferSource();
  const buffer=ctx.createBuffer(1,sr,sr),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=.92*Math.sin(2*Math.PI*60*i/sr)+.07*Math.sin(2*Math.PI*2200*i/sr);
  source.buffer=buffer;source.playbackRate.value=rate;
  const bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=120;
  const eq=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain(),hall=createAlgorithmicHall(ctx);
  const mix=ctx.createGain(),limit=ctx.createDynamicsCompressor(),ceiling=ctx.createWaveShaper(),master=ctx.createGain();
  const levels=masteringLevels({bass:12,reverb:.7});
  bass.gain.value=levels.bassDB;eq.gain.value=levels.eqCompensation;dry.gain.value=levels.dry;wet.gain.value=levels.wet;
  limit.threshold.value=-2;limit.knee.value=0;limit.ratio.value=16;limit.attack.value=.003;limit.release.value=.08;
  ceiling.curve=peakCeilingCurve();master.gain.value=levels.outputGain;
  source.connect(bass);bass.connect(eq);eq.connect(dry);dry.connect(mix);eq.connect(hall.input);hall.output.connect(wet);wet.connect(mix);
  mix.connect(limit);limit.connect(ceiling);ceiling.connect(master);master.connect(ctx.destination);
  source.start();
  // Stress rapid changes and transitions of both controls.
  for(let j=0;j<100;j++){
   const at=.1+j*.004,plan=masteringLevels({bass:j%2?12:0,reverb:j%2?.7:0});
   bass.gain.setTargetAtTime(plan.bassDB,at,.03);eq.gain.setTargetAtTime(plan.eqCompensation,at,.03);
   dry.gain.setTargetAtTime(plan.dry,at,.022);wet.gain.setTargetAtTime(plan.wet,at,.022);
  }
  const pcm=(await ctx.startRendering()).getChannelData(0);let peak=0,tail=0,finite=true;
  for(let i=0;i<pcm.length;i++){finite=finite&&Number.isFinite(pcm[i]);peak=Math.max(peak,Math.abs(pcm[i]));if(i>sr*2.8)tail=Math.max(tail,Math.abs(pcm[i]))}
  results.push({rate,peak,tail,finite,ceiling:Math.pow(10,OUTPUT_HEADROOM_DB/20)});
 }
 return results;
});
for(const result of effectStress){
 assert.ok(result.finite,'DSP stress must produce finite PCM');
 assert.ok(result.peak<=result.ceiling+.0001,'Combined effects exceeded sample ceiling: '+JSON.stringify(result));
 assert.ok(result.peak>.005,'DSP stress must not be silent');
 assert.ok(result.tail<.001,'Finite reverb tail must decay: '+JSON.stringify(result));
}
console.log('Bounded combined DSP offline stress',JSON.stringify(effectStress));


await page.close();
const rate=8000,seconds=4,samples=rate*seconds,wav=Buffer.alloc(44+samples*2);
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(samples*2,40);
for(let i=0;i<samples;i++){
 const gate=(i%rate)<rate/3?1:.22;
 const value=Math.sin(2*Math.PI*(120+(i%rate)*.005)*i/rate)*gate;
 wav.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(value*22000))),44+i*2);
}

// Live decoder and actual app slider path: no network or copyrighted fixture.
const effectsPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const effectsErrors=[];effectsPage.on('pageerror',err=>effectsErrors.push(err.message));
await effectsPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
const longWav=Buffer.concat([wav.subarray(0,44),...Array.from({length:8},()=>wav.subarray(44))]);
longWav.writeUInt32LE(longWav.length-8,4);longWav.writeUInt32LE(longWav.length-44,40);
await effectsPage.locator('#audio-import').setInputFiles({name:'GNARLY - DSP Stress.wav',mimeType:'audio/wav',buffer:longWav});
await effectsPage.waitForFunction(()=>{const a=document.querySelector('#player-audio');return !a.paused&&a.currentTime>0},{},{timeout:20000});
const effectSource=await effectsPage.locator('#player-audio').evaluate(a=>a.currentSrc);
await effectsPage.locator('[data-module-toggle="controls"]').click();
const effects=await effectsPage.evaluate(async()=>{
 const audio=document.querySelector('#player-audio');
 const slider=(key,value,final=false)=>{
  const el=document.querySelector('#module-controls-body [data-slider="'+key+'"]');
  if(!el)throw Error('Missing slider '+key);
  el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));
  if(final)el.dispatchEvent(new Event('change',{bubbles:true}));
 };
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),out=[];
 for(const rate of [.8,1.25,2,1]){
  for(let i=0;i<24;i++){
   slider('speed',.5+(i%12)/8);slider('bass',i%2?12:0);slider('reverb',i%2?.7:0);
   await wait(5);
  }
  slider('bass',12,true);slider('reverb',.7,true);slider('speed',rate,true);
  await wait(300);
  const before=audio.currentTime;
  await wait(650);
  out.push({rate,actualRate:audio.playbackRate,advance:audio.currentTime-before,paused:audio.paused,src:audio.currentSrc,duration:audio.duration,error:audio.error?.code||0});
 }
 slider('bass',0,true);slider('reverb',0,true);slider('speed',1,true);
 return out;
});
for(const result of effects){
 assert.equal(result.error,0);assert.equal(result.paused,false);
 assert.ok(Math.abs(result.actualRate-result.rate)<.01,'Final slider rate must commit: '+JSON.stringify(result));
 assert.ok(result.advance>.1,'Decoder must keep advancing during combined effects: '+JSON.stringify(result));
 assert.equal(result.src,effectSource,'Effects must not reload the original file');
 assert.ok(Math.abs(result.duration-32)<.1,'Effects must not alter media duration');
}
assert.deepEqual(effectsErrors,[]);await effectsPage.close();
console.log('Live combined effects decoder continuity',JSON.stringify(effects.map(({src,...r})=>r)));


}finally{await browser.close()}

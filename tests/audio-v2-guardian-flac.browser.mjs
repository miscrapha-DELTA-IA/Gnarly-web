import {chromium,webkit} from 'playwright';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const rate=44100,frames=rate*2,kinds=['vocals','drums','bass','other'];
const sourceHash=createHash('sha256').update('GNARLY synthetic FLAC fixture v0.8').digest('hex');
const files=kinds.map((_,i)=>{
 const result=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency='+[220,330,440,550][i]+':sample_rate=44100:duration=2','-ac','2','-c:a','flac','-sample_fmt','s32','-bits_per_raw_sample','24','-f','flac','pipe:1'],{maxBuffer:4*1024*1024});
 if(result.status!==0)throw Error(String(result.stderr||result.error));
 return result.stdout;
});
const sha=Object.fromEntries(kinds.map((k,i)=>[k,createHash('sha256').update(files[i]).digest('hex')]));
const manifest=Buffer.from(JSON.stringify({source:sourceHash,frames,segments:[{start:0,frames,scale:2,sha,sizes:files.map(b=>b.length)}]}));
const header=Buffer.alloc(16);header.write('GNSTEM01');header.writeBigUInt64LE(BigInt(manifest.length),8);
const file=Buffer.concat([header,manifest,...files]);
const type=process.env.GNARLY_BROWSER==='webkit'?webkit:chromium;
const browser=await type.launch({headless:true});
try{
 const page=await browser.newPage();
 await page.route('**/v2-flac-host',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><button id="start">start</button>'}));
 await page.route('**/v2-fixture.gstem',route=>route.fulfill({contentType:'application/octet-stream',body:file}));
 await page.goto('http://127.0.0.1:8765/v2-flac-host');
 await page.evaluate(hash=>{
  document.querySelector('#start').onclick=()=>window.result=(async()=>{
   const ctx=new AudioContext({sampleRate:48000});await ctx.resume();
   const {PCMEngineV2}=await import('/lib/audio-v2/pcm-engine.js');
   const {openGuardianStemReader}=await import('/lib/audio-v2/guardian-stem-reader.js');
   const {feedPCM}=await import('/lib/audio-v2/pcm-feeder.js');
   const e=await PCMEngineV2.create(ctx),controller=new AbortController();
   const mute=ctx.createGain();mute.gain.value=0;e.connect(mute);mute.connect(ctx.destination);
   let feed=null;
   try{
    const file=await (await fetch('/v2-fixture.gstem')).blob(),start=performance.now();
    const reader=await openGuardianStemReader(file,{sourceHash:hash});
    const channels=await reader.read({startFrame:0,frameCount:22050,sourceRate:44100,channelCount:8});
    const decodeMs=performance.now()-start;
    const rms=channels.map(c=>Math.sqrt(c.reduce((s,x)=>s+x*x,0)/c.length));
    await e.beginStemStream({sourceRate:44100,totalFrames:reader.totalFrames,capacitySeconds:2});
    feed=feedPCM(e,req=>reader.read(req),{signal:controller.signal});
    await e.setPreservePitch(true);await e.setSpeed(.8);await e.play();
    await new Promise(r=>setTimeout(r,550));
    const before=e.snapshot;
    await e.setStemLevel('vocals',0);
    const limit=performance.now()+1200;
    while(e.snapshot.stemRMS[0]>=.004 && performance.now()<limit)await new Promise(r=>setTimeout(r,20));
    const after=e.snapshot;
    return {rms,decodeMs,before:{position:before.position,meters:before.stemRMS},after:{position:after.position,meters:after.stemRMS,underruns:after.underruns,duration:after.duration}};
   }finally{controller.abort();e.close();if(feed)await feed.catch(()=>{});await ctx.close()}
  })();
 },sourceHash);
 await page.click('#start');const r=await page.evaluate(()=>window.result);
 assert.equal(r.rms.length,8);assert.ok(r.rms.every(x=>x>.05&&x<.3),JSON.stringify(r));
 assert.ok(r.before.position>.1&&r.before.meters.every(x=>x>.01),JSON.stringify(r));
 assert.ok(r.after.position>r.before.position&&r.after.meters[0]<.004&&r.after.meters.slice(1).every(x=>x>.01),JSON.stringify(r));
 assert.equal(r.after.duration,2);assert.equal(r.after.underruns,0);
 console.log('v0.8 genuine FLAC Guardian package acceptance',JSON.stringify(r));
 // Exercise the live adapter with real FLAC and a delayed authenticated-protocol response.
 const desc=Buffer.from(JSON.stringify({start:0,frames,scale:2,sha,sizes:files.map(f=>f.length)}));
 const length=Buffer.alloc(4);length.writeUInt32LE(desc.length);
 const packet=Buffer.concat([length,desc,...files]);
 let requests=0;
 await page.route('**/v1/stem-shares/live-fixture',async route=>{
  assert.equal(route.request().postDataJSON().sha,sourceHash);
  if(++requests===1)return route.fulfill({status:202,body:''});
  return route.fulfill({body:packet,headers:{'Content-Type':'application/octet-stream','Content-Length':String(packet.length)}});
 });
 const live=await page.evaluate(async frames=>{
  const {liveGuardianReader}=await import('/lib/audio-v2/live-guardian.js');
  const signal=new AbortController(),original={totalFrames:frames,channelCount:2,
   read:({frameCount})=>[new Float32Array(frameCount).fill(.1),new Float32Array(frameCount).fill(.1)]};
  const reader=liveGuardianReader({original,source:new Blob(['GNARLY synthetic FLAC fixture v0.8']),
   grant:{id:'live-fixture',token:'fixture'},signal:signal.signal,onStatus:()=>{},
   snapshot:()=>({position:0,playing:true,rate:1,streamEpoch:3})});
  try{
   const req={startFrame:0,frameCount:4096,epoch:3,signal:signal.signal};
   const dry=await reader.read(req);
   const until=performance.now()+8000;
   let wet;
   while(performance.now()<until){
    wet=await reader.read(req);
    if(wet.blend.includes(255))break;
    await new Promise(r=>setTimeout(r,50));
   }
   return {dry:dry.blend.every(v=>v===0)&&dry.channels[0][0]>.09,wet:wet.blend.includes(255),channels:wet.channels.length};
  }finally{signal.abort()}
 },frames);
 assert.deepEqual(live,{dry:true,wet:true,channels:8});assert.ok(requests>=2);
}finally{await browser.close()}

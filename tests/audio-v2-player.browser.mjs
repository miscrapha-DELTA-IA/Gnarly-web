import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const browser=await chromium.launch({headless:true,args:['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/?audio-v2=1',{waitUntil:'domcontentloaded'});
 const sr=8000,n=sr*16,wav=Buffer.alloc(44+n*2);
 wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
 wav.write('data',36);wav.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(3000*Math.sin(2*Math.PI*440*i/sr)),44+i*2);
 await page.locator('#audio-import').setInputFiles({name:'Audio v2 test.wav',mimeType:'audio/wav',buffer:wav});
 await page.waitForFunction(()=>{const a=document.querySelector('#player-audio');return !a.paused&&a.currentTime>0&&Number.isFinite(a.duration)},{},{timeout:20000});
 await page.locator('[data-module-toggle="controls"]').click();
 await page.locator('[data-audio-v2-open]').click();
 await page.locator('dialog.audio-v2-lab').waitFor();
 assert.equal(await page.locator('#player-audio').evaluate(a=>a.paused),true);
 await page.locator('[data-v2-start]').click();
 await page.waitForFunction(()=>document.querySelector('[data-v2-status]')?.textContent==='Engine 2.0 reproduzindo',{},{timeout:20000});
 assert.match(await page.locator('[data-v2-diagnostics]').innerText(),/PCM progressivo/);
 await page.evaluate(async()=>{
  const set=(name,value)=>{const el=document.querySelector('[data-v2-'+name+']');el.value=String(value);el.dispatchEvent(new Event('input'))};
  for(let i=0;i<30;i++){set('speed',i%2?.8:1.5);set('bass',i%2?0:12);set('reverb',i%2?0:.5);await new Promise(r=>setTimeout(r,12))}
  set('speed',1.5);set('bass',12);set('reverb',.5);
 });
 await page.waitForTimeout(500);
 assert.equal(await page.locator('#player-audio').evaluate(a=>a.paused),true);
 await page.locator('[data-v2-report]').click();
 const report=JSON.parse(await page.locator('[data-v2-report-text]').inputValue());
 assert.equal(report.rate,1.5);assert.equal(report.underruns,0);assert.equal(report.reason,null);
 console.log('RC2 rapid UI controls',JSON.stringify(report));
 await page.locator('[data-v2-main]').click();
 await page.locator('dialog.audio-v2-lab').waitFor({state:'hidden'});
 await page.locator('#play-button').click();
 await page.waitForFunction(()=>document.querySelector('[data-v2-status]')?.textContent==='Pausado');
 await page.locator('#seek-slider').evaluate(el=>{el.value=String(5/16*1000);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
 await page.locator('#module-controls-body [data-slider="speed"]').evaluate(el=>{el.value='1.25';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
 await page.waitForFunction(()=>document.querySelector('[data-v2-speed]')?.value==='1.25');
 assert.equal(await page.locator('#player-audio').evaluate(a=>a.paused),true);
 await page.locator('[data-audio-v2-open]').click();
 await page.waitForFunction(()=>document.querySelector('[data-v2-time]')?.textContent.startsWith('0:05'));
 await page.locator('[data-v2-return]').click();
 await page.waitForFunction(()=>{const a=document.querySelector('#player-audio');return !a.paused&&a.currentTime>=4.9},{},{timeout:15000});
 assert.equal(await page.locator('dialog.audio-v2-lab').count(),0);
 const classic=await page.locator('#player-audio').evaluate(a=>({position:a.currentTime,duration:a.duration,paused:a.paused}));
 assert.equal(classic.duration,16);assert.deepEqual(errors,[]);
 console.log('v0.9 main-controls progressive WAV handoff',JSON.stringify(classic));
 // Real synthetic package bound to the actual selected WAV bytes.
 const packagePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await packagePage.goto('http://127.0.0.1:8765/?audio-v2=1',{waitUntil:'domcontentloaded'});
 const original=Buffer.from(wav.subarray(0,44+sr*4*2));original.writeUInt32LE(original.length-8,4);original.writeUInt32LE(original.length-44,40);
 const kinds=['vocals','drums','bass','other'],hash=b=>createHash('sha256').update(b).digest('hex');
 const files=kinds.map((k,i)=>{
  const result=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency='+[220,330,440,550][i]+':sample_rate=44100:duration=4','-ac','2','-c:a','flac','-sample_fmt','s32','-bits_per_raw_sample','24','-f','flac','pipe:1'],{maxBuffer:4*1024*1024});
  if(result.status!==0)throw Error(String(result.stderr||result.error));return result.stdout;
 });
 const meta=Buffer.from(JSON.stringify({source:hash(original),frames:44100*4,segments:[{start:0,frames:44100*4,scale:1,sha:Object.fromEntries(kinds.map((k,i)=>[k,hash(files[i])])),sizes:files.map(f=>f.length)}]}));
 const header=Buffer.alloc(16);header.write('GNSTEM01');header.writeBigUInt64LE(BigInt(meta.length),8);
 const pkg=Buffer.concat([header,meta,...files]);
 await packagePage.locator('#audio-import').setInputFiles({name:'Guardian original.wav',mimeType:'audio/wav',buffer:original});
 await packagePage.waitForFunction(()=>Number.isFinite(document.querySelector('#player-audio').duration)&&document.querySelector('#player-audio').duration===4);
 await packagePage.locator('[data-module-toggle="controls"]').click();
 await packagePage.locator('[data-audio-v2-open]').click();
 await packagePage.locator('[data-v2-package]').setInputFiles({name:'fixture.gstem',mimeType:'application/octet-stream',buffer:pkg});
 await packagePage.locator('[data-v2-start]').click();
 await packagePage.waitForFunction(()=>document.querySelector('[data-v2-status]')?.textContent==='Engine 2.0 reproduzindo',{},{timeout:20000});
 await packagePage.waitForFunction(()=>Array.from(document.querySelectorAll('[data-stem-meter]')).every(m=>m.value>.01));
 await packagePage.locator('[data-v2-stem="vocals"]').evaluate(el=>{el.value='0';el.dispatchEvent(new Event('input'))});
 await packagePage.waitForFunction(()=>document.querySelector('[data-stem-meter="vocals"]').value<.004);
 assert.equal(await packagePage.locator('#player-audio').evaluate(a=>a.paused),true);
 console.log('v0.9 verified local Guardian package UI passed');
 await packagePage.locator('[data-v2-close]').click();
 const normal=await browser.newPage();await normal.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
 await normal.locator('[data-module-toggle="controls"]').click();
 assert.equal(await normal.locator('[data-audio-v2-open]').count(),0);
 const cacheHash=await normal.evaluate(async()=>{
  const m=await import('/lib/cloud-stem-cache.js');
  const hash=await m.stemSourceHash(new Blob(['synthetic source for cache']));
  const files=['vocals','drums','bass','other'].map(k=>new File(['RIFFxxxxWAVE'],k+'.wav',{type:'audio/wav'}));
  if(!await m.saveCloudStemCache(hash,{model:'BS-RoFormer',files}))throw Error('IndexedDB cache not persisted');
  return hash;
 });
 await normal.reload({waitUntil:'domcontentloaded'});
 const restored=await normal.evaluate(async hash=>{
  const m=await import('/lib/cloud-stem-cache.js'),r=await m.readCloudStemCache(hash);
  return r&&{model:r.model,names:r.files.map(f=>f.name),wrong:!!await m.readCloudStemCache('0'.repeat(64))};
 },cacheHash);
 assert.deepEqual(restored,{model:'BS-RoFormer',names:['vocals.wav','drums.wav','bass.wav','other.wav'],wrong:false});
 console.log('RC2 cloud stem cache persisted across reload without GPU');

}finally{await browser.close()}

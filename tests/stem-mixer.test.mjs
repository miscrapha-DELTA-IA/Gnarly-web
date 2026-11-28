import test from 'node:test';import assert from 'node:assert/strict';
import {mapStemFiles,classifyStemFilename,STEM_PRESETS,StemMixer,stemMeterEnvelope} from '../lib/stem-mixer.js';
test('classify 4-source neural Demucs track filenames',()=>{
 assert.equal(classifyStemFilename('Vocals.wav'),'vocal');assert.equal(classifyStemFilename('drums.m4a'),'drums');assert.equal(classifyStemFilename('bass.wav'),'bass');assert.equal(classifyStemFilename('other.wav'),'other');
});
test('mixer rejects incomplete, ambiguous uploads',()=>{
 const f=['vocals.wav','drums.wav','bass.wav','other.wav'].map(name=>({name}));assert.deepEqual(Object.keys(mapStemFiles(f)),['vocal','drums','bass','other']);
 assert.throws(()=>mapStemFiles(f.slice(0,3)),/4 arquivos/);assert.throws(()=>mapStemFiles([...f,{name:'vocals.mp3'}]),/repetido/);
});
test('true stem presets mute specific sources (never infer source separation)',()=>{
 assert.deepEqual(STEM_PRESETS.karaoke,{vocal:0,drums:1,bass:1,other:1});assert.deepEqual(STEM_PRESETS.acapella,{vocal:1,drums:0,bass:0,other:0});
});

test('small asynchronous media clock jitter never causes repetitive stem seeks',()=>{
 const clock={currentTime:20,playbackRate:.8,preservesPitch:false,paused:false,seeking:false};
 const engine={speed:.8};const mixer=new StemMixer(engine,clock);
 mixer.ready=true;
 const elements=[];
 for(let i=0;i<4;i++){
  let time=19.8,rate=.8,pitch=false,seeks=0,rateWrites=0;
  const el={readyState:3,paused:false,duration:180,
   get currentTime(){return time},set currentTime(v){time=v;seeks++},
   get playbackRate(){return rate},set playbackRate(v){rate=v;rateWrites++},
   get preservesPitch(){return pitch},set preservesPitch(v){pitch=v},
   get counts(){return {seeks,rateWrites}}};
  mixer.entries.set(String(i),{el});elements.push(el);
 }
 for(let i=0;i<30;i++)mixer.sync();
 for(const el of elements){
  assert.equal(el.counts.seeks,0,'timeupdate jitter must not cause microseeks');
  assert.equal(el.counts.rateWrites,0,'unchanged playbackRate must not be rewritten');
 }
 clock.currentTime=21;
 mixer.lastCorrectionAt=0;
 mixer.sync();
 for(const el of elements)assert.equal(el.counts.seeks,1,'sustained >650ms drift corrected once');
 clock.currentTime=22;
 mixer.sync();
 for(const el of elements)assert.equal(el.counts.seeks,1,'next timeupdate cannot immediately seek again');
 clock.paused=true;mixer.sync();
 for(const el of elements)assert.equal(el.counts.seeks,1,'paused stems cannot be resynchronized');
});


test('a cleared pending load cannot resurrect stems on another song',async()=>{
 let resume;const engine={resume:()=>new Promise(r=>{resume=r}),setOriginalGain(){}};
 const mixer=new StemMixer(engine,{paused:true});
 const loading=mixer.load(['vocals','drums','bass','other'].map(name=>({name:name+'.wav'})));
 mixer.clear();resume();assert.equal(await loading,false);assert.equal(mixer.ready,false);assert.equal(mixer.entries.size,0);
});
test('partial play rejection restores original audio rather than keeping a partial mix',async()=>{
 const levels=[];const clock={paused:false,currentTime:0};const mixer=new StemMixer({setOriginalGain:v=>levels.push(v)},clock);
 mixer.ready=true;const fileURL=URL.createObjectURL(new Blob(['audio']));
 for(const k of ['vocal','drums','bass','other'])mixer.entries.set(k,{el:{readyState:1,duration:4,play:()=>k==='bass'?Promise.reject(Error('decode')):Promise.resolve(),pause(){},removeAttribute(){},load(){}},source:{disconnect(){}},gain:{disconnect(){}},url:fileURL});
 assert.equal(await mixer.play(),false);assert.equal(mixer.ready,false);assert.equal(mixer.entries.size,0);assert.equal(levels.at(-1),1);
});

test('individual gain update does not change another source or recreate the graph',()=>{
 const writes=[];const mixer=new StemMixer({ctx:{currentTime:2}},{});mixer.entries.set('vocal',{gain:{gain:{setTargetAtTime:(...x)=>writes.push(x)}}});
 mixer.setLevel('vocal',.35);
 assert.deepEqual(writes,[[.35,2,.025]]);assert.equal(mixer.levels.vocal,.35);assert.equal(mixer.levels.drums,1);
});

test('stem activity measures four distinct post-fader signals, mutes immediately, resets on pause',()=>{
 const clock={paused:false,seeking:false};
 const mixer=new StemMixer({ctx:{state:'running'}},clock);mixer.ready=true;
 for(const [kind,amp] of [['vocal',.3],['drums',.08],['bass',.02],['other',0]]){
  mixer.entries.set(kind,{el:{paused:false,readyState:4},samples:new Float32Array(512),
   analyser:{getFloatTimeDomainData(buf){for(let i=0;i<buf.length;i++)buf[i]=amp*Math.sin(i*.23)}}});
 }
 const a={...mixer.sampleActivity(50)};
 assert.ok(a.vocal>a.drums&&a.drums>a.bass&&a.bass>a.other);assert.equal(a.other,0);
 mixer.levels.vocal=0;
 assert.equal(mixer.sampleActivity(100).vocal,0);assert.ok(mixer.activity.drums>0);
 clock.paused=true;assert.deepEqual(Object.values(mixer.sampleActivity(150)),[0,0,0,0]);
 const silence=new Float32Array(512);assert.ok(stemMeterEnvelope(silence,.8,50)<.8);
 assert.ok(stemMeterEnvelope(silence,.8,50)>0);
});

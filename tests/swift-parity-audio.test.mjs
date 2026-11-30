import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WebAudioEngine,playbackDSPPlan,masteringLevels,
 BASS_FREQUENCY_HZ,OUTPUT_HEADROOM_DB,REVERB_MAX_WET,HALL_TAPS,HALL_MAX_GAIN,peakCeilingCurve} from '../lib/audio-engine.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.0001,
 `Expected ${actual} to be near ${expected}`);
const iPhone={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X)',
 platform:'iPhone',maxTouchPoints:5};
class FakeParam{
 constructor(value=0){this.value=value;this.ramps=[];this.holds=0}
 cancelAndHoldAtTime(){this.holds++}
 setTargetAtTime(value,time,constant){this.value=value;this.ramps.push({value,time,constant})}
}
class FakeNode{
 constructor(){
  this.connected=[];this.gain=new FakeParam(1);this.frequency=new FakeParam();
  this.Q=new FakeParam();this.threshold=new FakeParam();this.knee=new FakeParam();
  this.ratio=new FakeParam();this.attack=new FakeParam();this.release=new FakeParam();
  this.delayTime=new FakeParam();
 }
 connect(node){this.connected.push(node);return node}
 disconnect(node){if(!node){this.connected=[];return}this.connected=this.connected.filter(x=>x!==node)}
 getByteFrequencyData(array){array.fill(0)}
}
class FakeAudioContext{
 static instances=[];
 constructor(){this.state='running';this.sampleRate=24000;this.currentTime=0;
  this.destination=new FakeNode();this.sources=0;
  FakeAudioContext.instances.push(this);
 }
 createMediaElementSource(){this.sources++;return new FakeNode()}
 createGain(){return new FakeNode()}
 createConvolver(){throw new Error('Algorithmic reverb must never allocate ConvolverNode')}
 createDelay(){return new FakeNode()}
 createBiquadFilter(){return new FakeNode()}
 createDynamicsCompressor(){return new FakeNode()}
 createWaveShaper(){return new FakeNode()}
 createAnalyser(){const n=new FakeNode();n.frequencyBinCount=512;return n}
 createBuffer(channels,frames){
  const data=Array.from({length:channels},()=>new Float32Array(frames));
  return {getChannelData:(channel)=>data[channel]};
 }
 async resume(){this.state='running'}
}

test('Swift-equivalent speed and pitch intent: tape bypass or preserve-pitch time stretch',()=>{
 assert.deepEqual(playbackDSPPlan(.8,false),{
  speed:.8,preservePitch:false,tapeRate:.8,stretchRate:1
 });
 assert.deepEqual(playbackDSPPlan(.8,true),{
  speed:.8,preservePitch:true,tapeRate:1,stretchRate:.8
 });
 assert.equal(playbackDSPPlan(999,false).speed,2);
 assert.equal(playbackDSPPlan(-2,true).speed,.5);
});

test('120 Hz low shelf, reverb limited to 50% and compensated mastering headroom',()=>{
 assert.equal(BASS_FREQUENCY_HZ,120);
 assert.equal(OUTPUT_HEADROOM_DB,-1.5);
 assert.equal(REVERB_MAX_WET,.5);
 const levels=masteringLevels({bass:12,reverb:.7});
 near(levels.bassDB,12);
 near(levels.wet,.5);
 near(levels.dry,.5);
 near(levels.eqCompensation,Math.pow(10,-12/20));
 near(levels.outputGain,Math.pow(10,-1.5/20));
 near(masteringLevels({bass:0,reverb:0}).wet,0);
});

test('Safari rate/pitch writes once while load-time default stays neutral',()=>{
 const audio={muted:false,playbackRate:1,defaultPlaybackRate:1,preservesPitch:true};
 const engine=new WebAudioEngine(audio,{device:iPhone});
 engine.setSpeed(.8,false);
 near(audio.playbackRate,.8);assert.equal(audio.preservesPitch,false);
 assert.equal(audio.defaultPlaybackRate,1);
 engine.setSpeed(1.35,true,{persistDefault:false});
 assert.equal(audio.defaultPlaybackRate,1,'drag never changes the native load-time rate');
 engine.setSpeed(1.35,true);
 assert.equal(audio.defaultPlaybackRate,1,'creative rate must not persist as decoder default');
 engine.setSpeed(.8,true);
 near(audio.playbackRate,.8);assert.equal(audio.preservesPitch,true);
 assert.equal(engine.ctx,null,'native iOS playback must not claim the media source');
});

test('active desktop DSP changes the decoder once, never the default playback rate twice',()=>{
 const writes={pitch:0,legacy:0,rate:0,defaultRate:0};
 const internal={pitch:true,legacy:true,rate:1,defaultRate:1};
 const audio={paused:false,muted:false};
 for(const [key,counter,slot] of [
  ['preservesPitch','pitch','pitch'],['webkitPreservesPitch','legacy','legacy'],
  ['playbackRate','rate','rate'],['defaultPlaybackRate','defaultRate','defaultRate']
 ]){
  Object.defineProperty(audio,key,{configurable:true,
   get(){return internal[slot]},
   set(value){writes[counter]++;internal[slot]=value}});
 }
 const engine=new WebAudioEngine(audio,{device:{userAgent:'Desktop',platform:'Win32'}});
 engine.setSpeed(.8,false);
 assert.deepEqual(writes,{pitch:1,legacy:0,rate:1,defaultRate:0});
 engine.setSpeed(.8,false);
 assert.deepEqual(writes,{pitch:1,legacy:0,rate:1,defaultRate:0},
  'applying the identical preset twice does not reconfigure the decoder');
 engine.setSpeed(1.25,false);
 assert.equal(writes.rate,2);assert.equal(writes.defaultRate,0);
 internal.defaultRate=1.25; // Simulate an old stale browser default.
 audio.paused=true;engine.setSpeed(1,false);
 assert.equal(writes.defaultRate,1,'neutralize stale default only while paused');
 assert.equal(internal.defaultRate,1);
 assert.equal(internal.rate,1);
});

test('only one stable DSP graph and one original media source, no rebuild during presets',async()=>{
 const previous=globalThis.window;
 globalThis.window={AudioContext:FakeAudioContext};
 FakeAudioContext.instances=[];
 try{
  const audio={muted:false,playbackRate:1,defaultPlaybackRate:1,preservesPitch:true};
  const engine=new WebAudioEngine(audio,{device:{userAgent:'Desktop',platform:'Win32'}});
  await engine.resume();
  const graph=engine.ctx;
  assert.ok(graph);assert.equal(graph.sources,1);
  assert.equal(engine.bassNode.type,'lowshelf');
  assert.equal(engine.bassNode.frequency.value,120);
  assert.equal(engine.limiter.ratio.value,16);
  assert.equal(engine.limiter.attack.value,.003);
  assert.equal(engine.limiter.release.value,.08);
  assert.ok(engine.eqOutput.connected.includes(engine.hallSend));
  assert.deepEqual(engine.hallSend.connected,[engine.hall.input]);
  near(engine.hallSend.gain.value,0);
  assert.equal(engine.hall.voices.length,HALL_TAPS.length);
  assert.ok(HALL_MAX_GAIN<1,'finite reflection tap gain remains bounded');
  assert.deepEqual([...engine.ceiling.curve],[-1,0,1]);
  assert.ok(engine.limiter.connected.includes(engine.ceiling));
  assert.ok(engine.ceiling.connected.includes(engine.masterGain));
  for(const voice of engine.hall.voices){assert.deepEqual(voice.delay.connected,[voice.tap]);assert.deepEqual(voice.tap.connected,[engine.hall.output]);}
  const ramps=engine.bassNode.gain.ramps.length;engine.setBass(0);assert.equal(engine.bassNode.gain.ramps.length,ramps,'unchanged targets must not enqueue ramps');
  const hall=engine.hall;
  engine.setBass(12);
  engine.setReverb(.4);
  near(engine.bassNode.gain.value,12);
  near(engine.eqOutput.gain.value,Math.pow(10,-12/20));
  near(engine.masterGain.gain.value,Math.pow(10,-1.5/20));
  near(engine.wet.gain.value,.4/.7*.5);
  near(engine.dry.gain.value,1-.4/.7*.5);
  assert.equal(engine.eqOutput.connected.filter(x=>x===engine.hallSend).length,1);
  for(let i=0;i<30;i++){
   engine.setSpeed(.5+i/30,true);engine.setBass(i/3);engine.setReverb(.1+i/60);
  }
  await engine.resume();
  assert.equal(engine.ctx,graph);
  assert.equal(graph.sources,1);
  assert.equal(engine.eqOutput.connected.filter(x=>x===engine.hallSend).length,1);
  assert.equal(engine.hall,hall,'wet changes never rebuild the algorithmic hall');
  engine.setReverb(0);
  assert.ok(engine.eqOutput.connected.includes(engine.hallSend));
  near(engine.hallSend.gain.value,0);near(engine.wet.gain.value,0);
 }finally{globalThis.window=previous}
});

test('explicit Pause gates the entire persistent DSP/reverb bus without graph rebuild',async()=>{
 const previous=globalThis.window;
 globalThis.window={AudioContext:FakeAudioContext};
 try{
  const audio={muted:false,playbackRate:1,defaultPlaybackRate:1,preservesPitch:true,paused:false};
  const engine=new WebAudioEngine(audio,{device:{userAgent:'Desktop',platform:'Win32'}});
  await engine.resume();
  const ctx=engine.ctx,source=engine.mediaSource;
  const destination=engine.transportGain;
  assert.ok(destination,'a dedicated transport gate must exist');
  assert.ok(engine.masterGain.connected.includes(destination));
  assert.ok(destination.connected.includes(engine.analyser));
  engine.setBass(12);engine.setReverb(.7);
  engine.setTransportPaused(true);
  near(destination.gain.value,0);
  assert.equal(engine.transportPaused,true);
  engine.setBass(8);engine.setReverb(.4);
  near(destination.gain.value,0,'Bass/Reverb must never reopen paused audio');
  engine.setTransportPaused(false);
  near(destination.gain.value,1);
  assert.equal(engine.ctx,ctx);
  assert.equal(engine.mediaSource,source);
  assert.equal(ctx.sources,1);
 }finally{globalThis.window=previous}
});

test('user Pause stops sequencer and gates audio before native transport can replay',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const pause=app.slice(app.indexOf('function pause(){'),app.indexOf('let nextDiscovery=null'));
 assert.match(pause,/engine\.setTransportPaused\(true\);audio\.pause\(\);stems\.pause\(\);pads\.stopLoop\(\)/);
 assert.match(app,/audio\.addEventListener\('pause',\(\)=>\{lyricTransportSync\.stop\(\);engine\.setTransportPaused\(true\)/);
 assert.match(app,/audio\.addEventListener\('playing',\(\)=>\{[^\n]*engine\.setTransportPaused\(false\)/);
 assert.match(app,/if\(state\.userPaused\)\{audio\.pause\(\);return\}/);
});

test('iPhone preserves native playback until effects are requested; once captured it is one way',async()=>{
 const previous=globalThis.window;
 globalThis.window={AudioContext:FakeAudioContext};
 try{
  const element={muted:false,playbackRate:1,preservesPitch:true};
  const engine=new WebAudioEngine(element,{device:iPhone});
  await engine.resume();assert.equal(engine.ctx,null);
  await engine.resume({requireGraph:true});
  assert.ok(engine.ctx);assert.equal(engine.ctx.sources,0);
  assert.equal(engine.mediaSource,null);
  await engine.enableStudioEffects();
  assert.equal(engine.ctx.sources,1);assert.equal(engine.nativeTransport,false);
  await engine.enableStudioEffects();assert.equal(engine.ctx.sources,1);
  assert.equal(engine.setBackgroundPriority(true),false);
 }finally{globalThis.window=previous}
});

test('live speed drag updates are debounced; a release immediately commits the desired speed',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/function scheduleSpeedMix\(\)/);
 assert.match(app,/speedMixTimer=setTimeout\(\(\)=>\{[\s\S]*?\},220\)/);
 assert.match(app,/function commitSpeedMix\(\{persistDefault=true\}=\{\}\)/);
 assert.match(app,/if\(id==='speed'\)\{state\.speed=v;scheduleSpeedMix\(\)/);
 assert.match(app,/if\(e\.target\?\.dataset\?\.slider==='speed'\)commitSpeedMix\(\)/);
 assert.doesNotMatch(app,/if\(id==='speed'\)\{state\.speed=v;engine\.setSpeed\(v,state\.pitch\)/);
});

test('a previously saved Slowed + Reverb mix attaches Studio before first audio.play',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const play=app.slice(app.indexOf('async function play(){'),app.indexOf('function pause(){'));
 const preattach=play.indexOf("if(engine.nativeTransport&&audioEffectsRequested())void autoEnableStudioEffects();");
 const start=play.indexOf('const start=audio.play(),unlock=resumePlayerAudio();');
 assert.ok(preattach>=0&&start>preattach,
  'create the only Studio audio route before native playback begins');
 assert.doesNotMatch(play.slice(preattach,start),/await autoEnableStudioEffects\(/);
});

test('interrupted context recovery is serialized and never rebuilds the source',async()=>{
 const previous=globalThis.window;globalThis.window={AudioContext:FakeAudioContext};
 try{
  const engine=new WebAudioEngine({paused:false},{device:{platform:'Win32'}});
  await engine.resume();const ctx=engine.ctx;ctx.state='interrupted';let calls=0,finish;
  ctx.resume=()=>{calls++;return new Promise(resolve=>{finish=()=>{ctx.state='running';resolve()}})};
  const one=engine.resume(),two=engine.resume();assert.equal(calls,1);finish();await Promise.all([one,two]);
  assert.equal(ctx.sources,1);assert.equal(engine.resumePending,null);
  engine.setOriginalGain(5);near(engine.sourceGain.gain.value,1);
  engine.setOriginalGain(-2);near(engine.sourceGain.gain.value,0);
 }finally{globalThis.window=previous}
});

test('repeated loud PCM trips a latched fail-stop, without restarting output automatically',async()=>{
 const previous=globalThis.window;globalThis.window={AudioContext:FakeAudioContext};
 try{
  const engine=new WebAudioEngine({paused:false},{device:{platform:'Win32'}});
  await engine.resume();engine.setReverb(.5);
  engine.analyser.getFloatTimeDomainData=frame=>{for(let i=0;i<frame.length;i++)frame[i]=.6*Math.sin(i*.71)};
  for(const t of [200,400,600])assert.equal(engine.inspectOutput(t),null);
  assert.equal(engine.inspectOutput(800),'repeated-loud-buffer');
  near(engine.transportGain.gain.value,0);engine.setTransportPaused(false);
  near(engine.transportGain.gain.value,0);assert.ok(engine.transportPaused);
  engine.acknowledgeOutputFault();engine.setTransportPaused(false);near(engine.transportGain.gain.value,1);
 }finally{globalThis.window=previous}
});

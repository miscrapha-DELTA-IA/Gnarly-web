import test from 'node:test';
import assert from 'node:assert/strict';
import {SegmentPlayer} from '../lib/guardian-progressive.js';

function graph() {
 const starts=[],ramps=[];
 const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(){},
  setValueAtTime(){},linearRampToValueAtTime(value,time){ramps.push([value,time]);}});
 const ctx={state:'running',currentTime:1,createGain:()=>({gain:param(),connect(){},disconnect(){}}),
  createBufferSource:()=>({connect(){},disconnect(){},stop(){},playbackRate:{},start:(...args)=>starts.push(args)})};
 ctx.createAnalyser=()=>ctx.createGain();
 ctx.createWaveShaper=()=>ctx.createGain();
 const engine={ctx,input:ctx.createGain(),mediaSource:{},sourceGain:ctx.createGain()};
 const clock=Object.assign(new EventTarget(),{currentTime:2,paused:false,readyState:4,playbackRate:1});
 const player=new SegmentPlayer(engine,clock,{vocal:0,bass:1,drums:.5,other:1});
 return {starts,ramps,clock,ctx,player};
}
test('four sources share one scheduled instant, offset and pre-booked fallback',()=>{
 const {player,starts,ramps,clock,ctx}=graph();
 try{
  player.buffers.set(0,{start:0,frames:396900,scale:2,buffers:[{},{},{},{}]});
  player.tick();
  assert.equal(starts.length,4);
  starts.forEach(x=>assert.deepEqual(x,starts[0]));
  assert.deepEqual(ramps.slice(-1)[0],[1,8]);
  player.buffers.set(1,{start:396900,frames:396900,scale:1,buffers:[{},{},{},{}]});
  ctx.currentTime=7;clock.currentTime=8;player.tick();
  assert.deepEqual(starts[4],[8,0,9]);
  clock.dispatchEvent(new Event('seeking'));
  assert.equal(player.groups.length,0);
 }finally{player.dispose();}
});
test('pitch-preserving non-unit speed keeps the original clock and media path',()=>{
 const {player,clock,starts}=graph();
 try{
  player.buffers.set(0,{start:0,frames:396900,scale:1,buffers:[{},{},{},{}]});
  clock.playbackRate=.8;clock.preservesPitch=true;player.tick();
  assert.equal(starts.length,0);
 }finally{player.dispose();}
});

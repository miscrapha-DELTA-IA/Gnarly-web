import test from 'node:test';
import assert from 'node:assert/strict';
import {connectGuardian} from '../lib/guardian-progressive.js';

test('a partial Guardian reply is reopened before fetching verified stems', async () => {
  const stop=new AbortController(), hash='1'.repeat(64);
  let request={}, reads=0, delivered=0;
  const dir={async getFileHandle(name) {
    return {
      async getFile() {
        if(name.endsWith('.flac')) return new Blob(['flac']);
        if(name==='guardian.json') return new Blob([JSON.stringify({protocol:1,time:Date.now()/1000})]);
        if(name==='request.json') return new Blob([JSON.stringify(request)]);
        if(name==='reply.json' && ++reads===1) return new Blob(['{"id":']);
        return new Blob([JSON.stringify({...request,state:'processing',frames:9,segments:[{index:0,slot:0}]})]);
      },
      async createWritable() {
        return {async write(data){request=JSON.parse(data)},async close(){}};
      }
    };
  }};
  const player={index:0,buffers:new Map(),clock:{paused:false},async add(){
    delivered++;stop.abort();
  }};
  await connectGuardian({dir,player,source:new Blob(['test']),sourceHash:hash,
    signal:stop.signal,onStatus(){}});
  assert.equal(reads,2);assert.equal(delivered,1);
});

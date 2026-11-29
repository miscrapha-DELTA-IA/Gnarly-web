import {test} from 'node:test';
import assert from 'node:assert/strict';
import {invitation,splitPacket} from '../lib/guardian-remote.js';

test('invitation has a 160-bit session ID and 256-bit temporary capability',()=>{
 const id='a'.repeat(27),token='b'.repeat(43);
 assert.deepEqual(invitation('#guardian='+id+'.'+token),{id,token});
 assert.equal(invitation('#guardian='+id+'.'+token+'&next=https://example.com'),null);
});
test('rejects truncated or shifted remote segments before decoding',()=>{
 const descriptor={start:0,frames:1,scale:1,sizes:[1,1,1,1]};
 const meta=new TextEncoder().encode(JSON.stringify(descriptor));
 const data=new Uint8Array(4+meta.length+4);
 new DataView(data.buffer).setUint32(0,meta.length,true);
 data.set(meta,4);
 assert.equal(splitPacket(data.buffer,0).files.length,4);
 assert.throws(()=>splitPacket(data.buffer,1),/desalinhado/);
 assert.throws(()=>splitPacket(data.buffer.slice(0,-1),0),/incompleta/);
});

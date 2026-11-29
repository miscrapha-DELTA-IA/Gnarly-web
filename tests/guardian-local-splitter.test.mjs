import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateLocalManifest,guardianFolderStatus,separateWithLocalGuardian} from '../lib/guardian-local-splitter.js';

const hash='a'.repeat(64);
function manifest(){
 return {schema:'gnarly.stems.local.v1',source_sha256:hash,model:'htdemucs',duration_seconds:2,
 stems:Object.fromEntries(['vocals','drums','bass','other'].map(k=>[k,{file:k+'.wav',bytes:352844,sha256:hash,channels:2,sample_width:2,sample_rate:44100,frames:88200}]))};
}
test('accepts only four aligned stems of the exact recording',()=>{
 assert.equal(validateLocalManifest(manifest(),hash,2).model,'htdemucs');
 assert.throws(()=>validateLocalManifest(manifest(),'b'.repeat(64),2),/gravação/);
 const m=manifest();m.stems.bass.frames--;
 assert.throws(()=>validateLocalManifest(m,hash,2),/desalinhados/);
 const n=manifest();n.stems.other.file='../other.wav';
 assert.throws(()=>validateLocalManifest(n,hash,2),/inválidos/);
 const p=manifest();p.stems.vocals.bytes=100*1024*1024;
 assert.throws(()=>validateLocalManifest(p,hash,2),/inválidos/);
});
test('requires current private worker heartbeat and known model',async()=>{
 const root={getFileHandle:async()=>({getFile:async()=>new Blob([JSON.stringify({protocol:1,time:100,model:'htdemucs'})])})};
 assert.equal((await guardianFolderStatus(root,100000)).model,'htdemucs');
 await assert.rejects(guardianFolderStatus(root,120000),/disponível/);
});
test('does not create any job when aborted or duration out of bounds',async()=>{
 const ac=new AbortController();ac.abort();
 const root={getFileHandle(){throw Error('unexpected IO')}};
 await assert.rejects(separateWithLocalGuardian({root,blob:new Blob(['x']),seconds:2,signal:ac.signal}),{name:'AbortError'});
 await assert.rejects(separateWithLocalGuardian({root,blob:new Blob(['x']),seconds:301}),/5 minutos/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stemSourceHash,readCloudStemCache,saveCloudStemCache} from '../lib/cloud-stem-cache.js';
test('completed cloud stems survive mixer disposal in the session, keyed by exact source bytes',async()=>{
 const a=await stemSourceHash(new Blob(['recording A'])),b=await stemSourceHash(new Blob(['recording B']));
 const files=['vocals','drums','bass','other'].map(k=>new File(['RIFFxxxxWAVE'],k+'.wav',{type:'audio/wav'}));
 const result={model:'BS-RoFormer',files};
 await saveCloudStemCache(a,result);
 assert.equal((await readCloudStemCache(a)).model,'BS-RoFormer');
 assert.equal((await readCloudStemCache(a)).files.length,4);
 assert.equal(await readCloudStemCache(b),null);
 await saveCloudStemCache(b,{model:'unknown',files});
 assert.ok(await readCloudStemCache(a));
 await saveCloudStemCache(b,{model:'HTDemucs',files:files.slice(0,3)});
 assert.equal(await readCloudStemCache(b),null);
 await saveCloudStemCache(b,{model:'HTDemucs',files});
 assert.equal(await readCloudStemCache(a),null);
 assert.equal((await readCloudStemCache(b)).model,'HTDemucs');
});

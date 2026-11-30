// One complete cloud separation per origin; independent of GPU quota.
import {mapStemFiles} from './stem-mixer.js';
const LIMIT=256*1024*1024, DB='gnarly-cloud-stem-cache-v1', STORE='complete';
let recent=null, opening=null;
const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
export async function stemSourceHash(blob){
 const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
function valid(record,hash){
 if(!record||record.hash!==hash||!validHash(hash)||!['BS-RoFormer','HTDemucs'].includes(record.model)||!Array.isArray(record.files)||record.files.length!==4)return false;
 try{mapStemFiles(record.files);return record.files.every(f=>f instanceof Blob&&f.size>0)&&record.files.reduce((n,f)=>n+f.size,0)<=LIMIT}catch{return false}
}
function database(){
 if(!globalThis.indexedDB)return Promise.resolve(null);
 if(!opening)opening=new Promise(resolve=>{
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onsuccess=()=>resolve(req.result);
  req.onerror=req.onblocked=()=>resolve(null);
 });
 return opening;
}
export async function readCloudStemCache(hash){
 if(!validHash(hash))return null;
 if(valid(recent,hash))return recent;
 try{
  const db=await database();if(!db)return null;
  const record=await new Promise((resolve,reject)=>{
   const req=db.transaction(STORE,'readonly').objectStore(STORE).get('last');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  if(!valid(record,hash))return null;recent=record;return record;
 }catch{return null}
}
export async function saveCloudStemCache(hash,result){
 const record={hash,model:result?.model,files:result?.files};
 if(!valid(record,hash))return false;
 recent=record;
 try{
  const db=await database();if(!db)return false;
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(record,'last');
   tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
  });
  return true;
 }catch{return false}
}

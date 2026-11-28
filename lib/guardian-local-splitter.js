/** Private folder bridge to the opt-in Windows Guardian Stem Engine Lab.
 * No HTTP service, cloud uploads, extraction requests or external model fallback. */
const MAX_SOURCE=35*1024*1024, MAX_STEM=65*1024*1024;
const KINDS=['vocals','drums','bass','other'];
const MODELS=new Set(['htdemucs','spleeter:4stems']);
const check=signal=>signal?.throwIfAborted();
const sleep=(ms,signal)=>new Promise((resolve,reject)=>{
 if(signal?.aborted)return reject(signal.reason);
 const done=()=>{signal?.removeEventListener('abort',abort);resolve()};
 const timer=setTimeout(done,ms);
 const abort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(signal.reason)};
 signal?.addEventListener('abort',abort,{once:true});
});
export async function hashFile(file){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
}
async function file(dir,name){return (await dir.getFileHandle(name)).getFile()}
async function json(dir,name){
 const f=await file(dir,name);
 if(f.size>65536)throw Error('Manifesto Guardian excedeu o limite.');
 return JSON.parse(await f.text());
}
async function write(dir,name,content){
 const out=await (await dir.getFileHandle(name,{create:true})).createWritable();
 try{await out.write(content);await out.close()}catch(e){await out.abort().catch(()=>{});throw e}
}
export function validateLocalManifest(m,hash,seconds){
 if(m?.schema!=='gnarly.stems.local.v1'||m.source_sha256!==hash||!MODELS.has(m.model)||
 !Number.isFinite(m.duration_seconds)||m.duration_seconds<=0||Math.abs(m.duration_seconds-seconds)>1||
 Object.keys(m.stems||{}).length!==4)throw Error('Manifesto não corresponde à gravação.');
 let frames;
 for(const k of KINDS){
  const s=m.stems[k];
  if(!s||s.file!==k+'.wav'||!Number.isSafeInteger(s.bytes)||s.bytes<=44||s.bytes>MAX_STEM||
   !/^[a-f0-9]{64}$/.test(s.sha256)||s.channels!==2||s.sample_width!==2||s.sample_rate!==44100||
   !Number.isSafeInteger(s.frames)||s.frames<=0||Math.abs(s.frames/44100-m.duration_seconds)>.001||
   (frames!==undefined&&s.frames!==frames))throw Error('Stems Guardian inválidos ou desalinhados.');
  frames=s.frames;
 }
 return m;
}
export async function guardianFolderStatus(root,now=Date.now()){
 const m=await json(root,'guardian-stems.json');
 if(m.protocol!==1||!MODELS.has(m.model)||!Number.isFinite(m.time)||Math.abs(now/1000-m.time)>15)
  throw Error('Guardian local não está disponível. Confira o worker no PC.');
 return m;
}
export async function separateWithLocalGuardian({root,blob,seconds,signal,onStatus=()=>{},wait=sleep,now=()=>Date.now(),timeoutMs=22*60*1000}){
 check(signal);
 if(!blob||blob.size<=0||blob.size>MAX_SOURCE||!Number.isFinite(seconds)||seconds<=0||seconds>300)
  throw Error('Guardian aceita áudio local de até 35 MB e 5 minutos.');
 await guardianFolderStatus(root,now());
 const hash=await hashFile(blob);check(signal);
 const id=crypto.randomUUID().replaceAll('-','');
 const jobs=await root.getDirectoryHandle('jobs',{create:true});
 const job=await jobs.getDirectoryHandle(id,{create:true});
 try{
  onStatus('Copiando áudio ao Guardian local…');
  await write(job,'source.bin',blob);check(signal);
  await write(job,'request.json',JSON.stringify({protocol:1,id,sha256:hash,bytes:blob.size,created:now()/1000}));
  const started=now();let last='';
  while(now()-started<timeoutMs){
   check(signal);
   let reply;
   try{reply=await json(job,'reply.json')}catch(e){if(e.name!=='NotFoundError')throw e}
   if(reply){
    if(reply.protocol!==1||reply.id!==id)throw Error('Resposta Guardian não corresponde à solicitação.');
    if(reply.state==='failed'||reply.state==='cancelled')throw Error('O Guardian não concluiu a separação.');
    if(reply.state==='ready'){
     if(reply.sha256!==hash)throw Error('Identidade da gravação divergente.');
     const result=await job.getDirectoryHandle('result');
     const m=validateLocalManifest(await json(result,'manifest.json'),hash,seconds);
     const files=[];
     for(const k of KINDS){
      check(signal);
      onStatus('Verificando '+k+'…');
      const f=await file(result,k+'.wav');
      if(f.size!==m.stems[k].bytes||await hashFile(f)!==m.stems[k].sha256)throw Error('Integridade de '+k+' divergente.');
      files.push(f);
     }
     check(signal);
     return {files,model:m.model};
    }
   }
   const status=reply?.state==='processing'?'Separando no PC · áudio original preservado.':'Aguardando o Guardian local…';
   if(status!==last){onStatus(status);last=status}
   await wait(1000,signal);
  }
  throw Error('Tempo limite do Guardian local.');
 }catch(e){
  await write(job,'cancel.json',JSON.stringify({protocol:1,id})).catch(()=>{});
  throw e;
 }
}

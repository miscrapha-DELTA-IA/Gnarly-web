const KINDS = ['vocals','drums','bass','other'];
export async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
}

async function read(dir, name) {
  return (await dir.getFileHandle(name)).getFile();
}

async function readSnapshot(dir,name,method,observe) {
  for(let attempt=0;;attempt++){
    try{
      const file=await read(dir,name);
      return method==='json'?JSON.parse(await file.text()):await file[method]();
    }
    catch(error){
      observe?.("file_retry",{name,attempt:attempt+1});
      if(attempt>=4 && method==='json' && error instanceof SyntaxError)
        throw new DOMException('Manifesto Guardian incompleto.','NotReadableError');
      if(attempt>=4||['NotAllowedError','SecurityError','TypeMismatchError'].includes(error.name))throw error;
      await new Promise(resolve=>setTimeout(resolve,25*(attempt+1)));
    }
  }
}

async function write(dir, name, data) {
  for(let attempt=0;;attempt++){
    let writer;
    try{
      writer=await (await dir.getFileHandle(name,{create:true})).createWritable();
      await writer.write(data);await writer.close();return;
    }catch(error){
      if(writer)await writer.abort().catch(()=>{});
      if(attempt>=4||['NotAllowedError','SecurityError','QuotaExceededError'].includes(error.name))throw error;
      await new Promise(resolve=>setTimeout(resolve,40*(attempt+1)));
    }
  }
}

export async function connectGuardian(options){
 if(!navigator.locks)return runGuardian(options);
 return navigator.locks.request('gnarly-local-guardian',{ifAvailable:true},lock=>{
  if(!lock)throw Error('Guardian em uso em outra aba.');
  return runGuardian(options);
 });
}
async function runGuardian({dir,source,player,signal,onStatus,nextHint=()=>null,sourceHash}) {
  const json=name=>readSnapshot(dir,name,'json');
  const heartbeat=async()=>{
    let stamp;
    try{stamp=await json('guardian.json');}catch{}
    if(stamp?.protocol!==1 || !Number.isFinite(stamp.time) || Math.abs(Date.now()/1000-stamp.time)>10)
      throw Error('Guardian indisponível. Selecione a pasta Guardian Stems do PC.');
    return stamp;
  };
  const capability=await heartbeat();
  // The Web Lock excludes another live tab on this origin. A reload can
  // inherit its own lease even if pagehide could not finish the final write.
  let previousId;
  try{previousId=sessionStorage.getItem('gnarly.guardian.lastRequest')}catch{}
  const deadline=Date.now()+19000;
  for(;;){
    signal.throwIfAborted();
    let lease;
    try{lease=await json('request.json')}catch(error){if(error.name!=='NotFoundError')throw error}
    if(!lease?.id||Date.now()/1000-lease.time>=18||(navigator.locks&&lease.id===previousId))break;
    if(Date.now()>=deadline)throw Error('Guardian em uso por outro player.');
    onStatus('Aguardando o Guardian liberar a solicitação anterior…');
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  signal.throwIfAborted();
  const id=crypto.randomUUID().replaceAll('-','');
  try{sessionStorage.setItem('gnarly.guardian.lastRequest',id)}catch{}
  const hash=sourceHash??await sha256(await source.arrayBuffer());
  const listener=globalThis.gnarlyGuardianTrace;
  const observe=typeof listener==='function'?(event,detail={})=>listener({event,id,hash,mono:performance.now(),...detail}):undefined;
  observe?.('request');
  if(capability.delivery===2 && player.timing){
    return runImmutable({dir,source,id,hash,player,signal,onStatus,observe,heartbeat,nextHint});
  }
  let completed=false;
  const request=(index)=>({id,hash,next:completed&&player.ready?nextHint():null,bytes:source.size,index,...player.timing,playing:!player.clock.paused,time:Date.now()/1000});
  let lastWrite=0, lastIndex=-1, supplied=false, acknowledged=false;
  let lastStatus='',lastCheck=0;
  const status=text=>{if(text!==lastStatus){lastStatus=text;onStatus(text);}};
  const started=performance.now();
  try {
    while(!signal.aborted) {
      const now=Date.now(), index=player.index;
      if(now-lastCheck>2000){await heartbeat();lastCheck=now;}
      if(index!==lastIndex || now-lastWrite>2000){
        if(acknowledged && (await json('request.json')).id!==id)throw Error('O Guardian está em uso em outra aba.');
        signal.throwIfAborted();
        await write(dir,'request.json',JSON.stringify(request(index)));
        lastWrite=now;lastIndex=index;
      }
      let reply;
      try{reply=await json('reply.json');}catch(e){if(e.name!=='NotFoundError')throw e;}
      signal.throwIfAborted();
      if(reply?.id===id && reply.hash===hash) {
        acknowledged=true;completed=reply.state==='complete';
        if(reply.state==='failed')throw Error('Falha recuperável no Guardian. Tente preparar novamente.');
        if(reply.state==='need_source' && !supplied){
          status('Copiando a gravação para o Guardian local…');
          await write(dir,'source.bin',source);
          supplied=true;
        }
        for(const meta of reply.segments){
          if(meta.index<index || meta.index>index+2 || player.buffers.has(meta.index))continue;
          if(meta.slot!==meta.index%3)throw Error('Índice de trecho inválido.');
          observe?.('flac_read_start',{index:meta.index});
          const data=await Promise.all(KINDS.map(k=>readSnapshot(dir,meta.slot+'-'+k+'.flac','arrayBuffer')));
          if((await json('request.json')).id!==id)throw Error('Faixa substituída.');
          observe?.('flac_read',{index:meta.index});
          await player.add(meta,data,signal,reply.frames,observe);
        }
        const messages={searching:'Procurando stems existentes…',waiting:'Aguardando recursos do sistema…',
          first:'Processando o primeiro trecho…',need_source:'Preparando a gravação local…'};
        status(player.clock.playbackRate!==1 && player.clock.preservesPitch?'Áudio original · preservação de tom ativa.':
          player.ready?(reply.state==='complete'?'Stems concluídos.':'Stems disponíveis · processando em segundo plano.')
          :(messages[reply.state]||'Bufferizando o trecho atual…'));
      }else if(!acknowledged && performance.now()-started>10000)throw Error('O Guardian não respondeu.');
      await new Promise(resolve=>setTimeout(resolve,160));
    }
  }finally{
    try{if((await json('request.json')).id===id)await write(dir,'request.json','{}');}catch{}
  }
}

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const retryable=e=>['NotFoundError','NotReadableError','InvalidStateError'].includes(e.name);

// A single decoder consumes the newest manifest. Neither decoding nor source upload
// participates in the manifest polling loop.
async function runImmutable({dir,source,id,hash,player,signal,onStatus,observe,heartbeat,nextHint}){
 const lifetime=new AbortController(), active=lifetime.signal;
 const cancel=()=>lifetime.abort(signal.reason);
 signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
 let latest=null,inFlight=null,owned=false,supplied=false,revision=0,lastStatus='',knownModel;
 const held=new Map();
 const json=name=>readSnapshot(dir,name,'json',observe);
 const status=text=>{if(text!==lastStatus){lastStatus=text;onStatus(text)}};
 function guard(meta,epoch){
  return !active.aborted && player.timing.epoch===epoch &&
    latest?.segments.some(m=>m.generation===meta.generation && m.index===meta.index);
 }
 async function control(){
  let lastWrite=-Infinity,lastBeat=performance.now(),lastIndex=-1,lastRevision=-1;
  while(!active.aborted){
   const now=performance.now(),index=player.index;
   if(now-lastBeat>2000){await heartbeat();lastBeat=now}
   if(index!==lastIndex || now-lastWrite>=1500 || revision!==lastRevision){
    if(owned && (await json('request.json')).id!==id)throw Error('Guardian em uso por outro player.');
    active.throwIfAborted();
    const ack=[...held].filter(([i])=>player.buffers.has(i)).map(([,g])=>g);
    const rev=revision;
    await write(dir,'request.json',JSON.stringify({id,hash,delivery:2,index,ack,bytes:source.size,
      ...player.timing,playing:!player.clock.paused,time:Date.now()/1000,
      next:latest?.state==='complete'&&player.ready?nextHint():null}));
    owned=true;lastIndex=index;lastWrite=now;lastRevision=rev;
   }
   if(latest?.state==='need_source'&&!supplied){await write(dir,'source.bin',source);supplied=true}
   await sleep(80);
  }
 }
 async function discover(){
  const start=performance.now();let previous=new Map();
  while(!active.aborted){
   let reply;
   try{reply=await json('reply.json')}catch(e){if(!retryable(e))throw e}
   if(reply?.id===id && reply.hash===hash){
    if(reply.delivery!==2 || !/^[a-f0-9]{64}$/.test(reply.model) || !Array.isArray(reply.segments) || reply.segments.length>3)
      throw Error('Manifesto Guardian inválido.');
    if(knownModel && reply.model!==knownModel)throw Error('Modelo Guardian divergente.');
    knownModel=reply.model;
    const current=new Map();
    for(const meta of reply.segments){
     if(!Number.isInteger(meta.index)||meta.index<0||meta.index>=67||current.has(meta.index)||
        meta.sourceHash!==hash||meta.model!==knownModel||meta.state!=='ready'||
        !/^[a-f0-9]{32}$/.test(meta.generation)||!Array.isArray(meta.sizes)||meta.sizes.length!==4||
        meta.sizes.some(n=>!Number.isInteger(n)||n<1||n>4*1024*1024))throw Error('Publicação Guardian inválida.');
     current.set(meta.index,meta.generation);
     if(previous.get(meta.index)!==meta.generation){
      observe?.('manifest_detected',{index:meta.index,generation:meta.generation});
      if(held.has(meta.index)&&held.get(meta.index)!==meta.generation){
       held.delete(meta.index);player.buffers.delete(meta.index);
      }
     }
    }
    latest=reply;previous=current;
    if(inFlight&&!guard(inFlight.meta,inFlight.epoch))inFlight.controller.abort();
    if(reply.state==='failed')throw Error('Falha recuperável no Guardian.');
    status(player.ready?'Stems disponíveis.':reply.state==='waiting'?'Aguardando recursos do sistema…':'Preparando stems locais…');
   }else if(!latest && performance.now()-start>15000)throw Error('O Guardian não respondeu.');
   await sleep(65);
  }
 }
 async function deliver(){
  while(!active.aborted){
   const epoch=player.timing.epoch,index=player.index;
   const meta=latest?.segments.filter(m=>m.index>=index&&m.index<=index+2&&!player.buffers.has(m.index)).sort((a,b)=>a.index-b.index)[0];
   if(!meta){await sleep(25);continue}
   const controller=new AbortController();
   inFlight={controller,meta,epoch};
   try{
    const before=performance.now();observe?.('flac_read_start',{index:meta.index});
    const files=await Promise.all(KINDS.map(async(kind,k)=>{
     const name='g2-'+meta.generation+'-'+meta.index+'-'+kind+'.flac',begin=performance.now();
     const bytes=await readSnapshot(dir,name,'arrayBuffer',observe);
     if(bytes.byteLength!==meta.sizes[k])throw Error('Tamanho FLAC divergente.');
     observe?.('file_read',{index:meta.index,kind,ms:performance.now()-begin});return bytes;
    }));
    if(!guard(meta,epoch))continue;
    observe?.('flac_read',{index:meta.index});
    await player.add(meta,files,controller.signal,latest.frames,observe,()=>guard(meta,epoch));
    if(guard(meta,epoch)&&player.buffers.has(meta.index)){
     held.set(meta.index,meta.generation);
     for(const i of held.keys())if(!player.buffers.has(i))held.delete(i);
     player.deliverySeconds=(performance.now()-before)/1000;revision++;
    }
   }catch(e){
    if(!controller.signal.aborted && !retryable(e))throw e;
    await sleep(65);
   }finally{inFlight=null}
  }
 }
 async function maintainControl(){
  while(!active.aborted){
   try{return await control()}
   catch(e){if(!retryable(e))throw e;await sleep(100)}
  }
 }
 const tasks=[maintainControl(),discover(),deliver()];
 try{await Promise.race(tasks)}
 finally{
  lifetime.abort();inFlight?.controller.abort();await Promise.allSettled(tasks);
  signal.removeEventListener('abort',cancel);
  try{if(owned&&(await json('request.json')).id===id)await write(dir,'request.json','{}')}catch{}
 }
}

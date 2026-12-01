const KINDS = ['vocals','drums','bass','other'];
export async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
}

async function read(dir, name) {
  return (await dir.getFileHandle(name)).getFile();
}

async function readSnapshot(dir,name,method) {
  for(let attempt=0;;attempt++){
    try{
      const file=await read(dir,name);
      return method==='json'?JSON.parse(await file.text()):await file[method]();
    }
    catch(error){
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
  };
  await heartbeat();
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

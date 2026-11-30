const KINDS = ['vocals','drums','bass','other'];
const RATE = 44100;
const STRIDE = 9;
const FADE = .024;

export async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
}

export async function openStemPackage(file,recording) {
  const header=new Uint8Array(await file.slice(0,16).arrayBuffer());
  if(header.length!==16 || new TextDecoder().decode(header.subarray(0,8))!=='GNSTEM01')
    throw Error('Formato de pacote Guardian inválido.');
  const length=Number(new DataView(header.buffer).getBigUint64(8,true));
  if(!Number.isSafeInteger(length)||length<1||length>131072)throw Error('Manifesto inválido.');
  const data=JSON.parse(await file.slice(16,16+length).text());
  if(data.source!==await sha256(await recording.arrayBuffer()))throw Error('O pacote pertence a outra gravação.');
  if(!Number.isInteger(data.frames)||data.frames<1||data.frames>600*RATE||
     data.segments?.length!==Math.ceil(data.frames/(RATE*STRIDE)))throw Error('Duração inválida.');
  let offset=16+length;
  const parts=data.segments.map((meta,index)=>{
    const start=index*RATE*STRIDE;
    if(meta.start!==start || meta.frames!==Math.min(RATE*STRIDE,data.frames-start) ||
       !Array.isArray(meta.sizes)||meta.sizes.length!==4)throw Error('Trechos fora de sequência.');
    const files=meta.sizes.map(n=>{
      if(!Number.isSafeInteger(n)||n<1||n>4*1024*1024)throw Error('Tamanho de trecho inválido.');
      const slice=file.slice(offset,offset+n);offset+=n;return slice;
    });
    return {meta:{...meta,index},files};
  });
  if(offset!==file.size)throw Error('Pacote incompleto.');
  return parts;
}

export async function playPackage(parts,player,signal,onStatus) {
  while(!signal.aborted){
    const index=player.index;
    for(const part of parts.slice(index,index+3)){
      if(!player.buffers.has(part.meta.index)){
        const bytes=await Promise.all(part.files.map(f=>f.arrayBuffer()));
        await player.add(part.meta,bytes,signal);
      }
    }
    onStatus(player.clock.playbackRate!==1 && player.clock.preservesPitch?'Áudio original · preservação de tom ativa.':
      player.ready?'Pacote Guardian disponível.':'Bufferizando o trecho atual…');
    await new Promise(resolve=>setTimeout(resolve,180));
  }
}

async function read(dir, name) {
  return (await dir.getFileHandle(name)).getFile();
}

async function readSnapshot(dir,name,method) {
  for(let attempt=0;;attempt++){
    try{return await (await read(dir,name))[method]();}
    catch(error){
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

export class SegmentPlayer {
  constructor(engine, clock, levels) {
    this.engine=engine;
    this.clock=clock;
    this.levels=levels;
    this.buffers=new Map();
    this.groups=[];
    this.events=['pause','waiting','seeking','ratechange','ended','emptied'];
    this.reset=()=>this.stop();
    this.events.forEach(name=>clock.addEventListener(name,this.reset));
    this.bus=engine.ctx.createGain();
    this.bus.gain.value=0;
    this.protection=engine.ctx.createWaveShaper();
    // Identity below 0.94, then a smooth knee to a bounded stereo output.
    this.protection.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1, a=Math.abs(x);
      return Math.sign(x)*(a<=.94?a:.94+.05*Math.tanh((a-.94)/.05));
    });
    this.bus.connect(this.protection);
    this.protection.connect(engine.input);
    this.meters=new Map();
    this.gains=KINDS.map(kind=>{
      const gain=engine.ctx.createGain();
      gain.gain.value=levels[kind==='vocals'?'vocal':kind];
      gain.connect(this.bus);
      const analyser=engine.ctx.createAnalyser();
      analyser.fftSize=512;
      gain.connect(analyser);
      this.meters.set(kind==='vocals'?'vocal':kind,{analyser,samples:new Float32Array(512)});
      return gain;
    });
    this.timer=setInterval(()=>this.tick(),75);
  }

  get index() { return Math.max(0,Math.floor(this.clock.currentTime/STRIDE)||0); }
  get ready() { return this.buffers.has(this.index); }
  setLevel(kind, level) {
    const i=KINDS.indexOf(kind==='vocal'?'vocals':kind);
    if(i>=0)this.gains[i].gain.setTargetAtTime(level,this.engine.ctx.currentTime,.012);
  }

  async add(meta,files,signal) {
    if(this.buffers.has(meta.index))return;
    if(meta.start!==meta.index*RATE*STRIDE || !Number.isInteger(meta.frames) ||
       meta.frames<1 || meta.frames>STRIDE*RATE || !Number.isFinite(meta.scale) || meta.scale<1)
      throw Error('Trecho inválido.');
    const buffers=await Promise.all(files.map(async(data,i)=>{
      if(await sha256(data)!==meta.sha[KINDS[i]])throw Error('Integridade do trecho divergente.');
      const buffer=await this.engine.ctx.decodeAudioData(data);
      if(buffer.numberOfChannels!==2 || Math.abs(buffer.duration-meta.frames/RATE)>2/buffer.sampleRate)
        throw Error('Trecho desalinhado.');
      return buffer;
    }));
    signal.throwIfAborted();
    if(meta.index<this.index || meta.index>this.index+2)return;
    this.buffers.set(meta.index,{...meta,buffers});
    this.tick();
  }

  envelope(when, end, entering) {
    // Complementary linear ramps. Book the return to the original in the audio
    // clock even if the JS thread sleeps or the following segment never arrives.
    const stem=this.bus.gain, original=this.engine.sourceGain.gain;
    for(const [param,from,to] of [[stem,0,1],[original,1,0]]) {
      param.cancelScheduledValues(when);
      param.setValueAtTime(entering?from:to,when);
      if(entering)param.linearRampToValueAtTime(to,Math.min(when+FADE,end));
      param.setValueAtTime(to,Math.max(when,end-FADE));
      param.linearRampToValueAtTime(from,end);
    }
  }

  tick() {
    const c=this.clock, ctx=this.engine.ctx, rate=c.playbackRate;
    const index=this.index;
    for(const i of this.buffers.keys())if(i<index-1 || i>index+2)this.buffers.delete(i);
    if(c.paused || c.seeking || c.ended || c.readyState<3 || ctx.state!=='running' ||
       (rate!==1 && c.preservesPitch) || !this.engine.mediaSource) {
      if(this.groups.length)this.stop();
      return;
    }
    const now=ctx.currentTime;
    while(this.groups.length && this.groups[0].end<=now)this.groups.shift();
    const current=this.groups[0];
    if(current && now>=current.when && Math.abs(current.offset+(now-current.when)*rate-c.currentTime)>.10){
      this.stop();
      return;
    }
    const last=this.groups.at(-1);
    const next=last?last.index+1:index;
    const part=this.buffers.get(next);
    if(!part || (last && last.end-now>1.5))return;
    const when=last?last.end:now+.012;
    const offset=last?0:Math.max(0,c.currentTime+(when-now)*rate-part.start/RATE);
    const duration=part.frames/RATE-offset;
    if(duration/rate<2*FADE)return;
    const end=when+duration/rate;
    const sources=part.buffers.map((buffer,i)=>{
      const source=ctx.createBufferSource(), gain=ctx.createGain();
      gain.gain.value=part.scale;
      source.buffer=buffer; source.playbackRate.value=rate;
      source.connect(gain); gain.connect(this.gains[i]);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(when,offset,duration);
      return source;
    });
    this.envelope(last?Math.max(now,last.end-FADE):when,end,!last);
    this.groups.push({index:next,when,end,offset:part.start/RATE+offset,sources});
  }

  stop() {
    for(const group of this.groups)for(const source of group.sources)try{source.stop();}catch{}
    this.groups=[];
    const now=this.engine.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setValueAtTime(0,now);
    this.engine.sourceGain.gain.cancelScheduledValues(now);
    this.engine.sourceGain.gain.setValueAtTime(1,now);
  }

  dispose() {
    clearInterval(this.timer);
    this.events.forEach(name=>this.clock.removeEventListener(name,this.reset));
    this.stop();
    for(const {analyser} of this.meters.values())analyser.disconnect();
    this.meters.clear();
    this.bus.disconnect();
    this.protection.disconnect();
    this.gains.forEach(gain=>gain.disconnect());
    this.buffers.clear();
  }
}

export async function connectGuardian({dir,source,player,signal,onStatus,nextHint=()=>null}) {
  const json=async name=>JSON.parse(await readSnapshot(dir,name,'text'));
  const heartbeat=async()=>{
    let stamp;
    try{stamp=await json('guardian.json');}catch{}
    if(stamp?.protocol!==1 || Math.abs(Date.now()/1000-stamp.time)>10)
      throw Error('Guardian indisponível. Selecione a pasta Guardian Stems do PC.');
  };
  await heartbeat();
  signal.throwIfAborted();
  const id=crypto.randomUUID().replaceAll('-','');
  const hash=await sha256(await source.arrayBuffer());
  let completed=false;
  const request=(index)=>({id,hash,next:completed&&player.ready?nextHint():null,bytes:source.size,index,playing:!player.clock.paused,time:Date.now()/1000});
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
          const data=await Promise.all(KINDS.map(k=>readSnapshot(dir,meta.slot+'-'+k+'.flac','arrayBuffer')));
          if((await json('request.json')).id!==id)throw Error('Faixa substituída.');
          await player.add(meta,data,signal);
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

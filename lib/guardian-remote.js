import {sha256} from './guardian-progressive.js';

const viewers=new WeakMap();
const ENDPOINT='https://nightcorelab.onrender.com/v1/stem-shares/';
export function invitation(fragment){
 const match=/^#guardian=([A-Za-z0-9_-]{27})\.([A-Za-z0-9_-]{43})$/.exec(fragment);
 return match?{id:match[1],token:match[2]}:null;
}

export function splitPacket(data,index){
 if(data.byteLength<4||data.byteLength>12*1024*1024)throw Error('Transferência inválida.');
 const length=new DataView(data).getUint32(0,true);
 if(length<1||length>8192||length+4>data.byteLength)throw Error('Manifesto remoto inválido.');
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,length)));
 if(meta.start!==index*396900||meta.sizes?.length!==4)throw Error('Trecho remoto desalinhado.');
 let at=4+length;
 const files=meta.sizes.map(size=>{
  if(!Number.isInteger(size)||size<1||size>4*1024*1024)throw Error('Fonte remota inválida.');
  const start=at;at+=size;return data.slice(start,at);
 });
 if(at!==data.byteLength)throw Error('Transferência incompleta.');
 return {meta:{...meta,index},files};
}

export async function streamRemote(grant,blob,player,signal,update,sourceHash){
 if(!viewers.has(grant))viewers.set(grant,crypto.randomUUID().replaceAll('-',''));
 const viewer=viewers.get(grant);
 const hash=sourceHash??await sha256(await blob.arrayBuffer());
 let retries=0,lastStatus='',deliveryMs=0;
 let requestedIndex=null,requestedAt=0;
 const deadline=Date.now()+600000;
 const status=s=>{if(s!==lastStatus){lastStatus=s;update(s);}};
 while(!signal.aborted){
  if(Date.now()>=deadline)throw Error('Convite expirado. Solicite outro no Guardian.');
  const now=player.index;
  const lookahead=deliveryMs*player.clock.playbackRate>3500?2:1;
  const candidates=Array.from({length:lookahead+1},(_,i)=>now+i);
  const index=candidates.find(i=>i*9<player.clock.duration&&!player.buffers.has(i));
  if(index===undefined){
   status('Stems remotos disponíveis.');
   await new Promise(r=>setTimeout(r,250));continue;
  }
  if(requestedIndex!==index){requestedAt=performance.now();requestedIndex=index;}
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(cancel,18000);
  try{
   signal.throwIfAborted();
   const res=await fetch(ENDPOINT+grant.id,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({token:grant.token,sha:hash,index,viewer}),signal:controller.signal});
   if(res.status===429||res.status>=500)throw new TypeError('Guardian temporariamente indisponível.');
   if(res.ok)retries=0;
   if(res.status===404)throw Error('Convite expirado ou serviço remoto indisponível.');
   if(res.status===403)throw Error('Convite já vinculado a outro player. Solicite um novo convite no PC.');
   if(res.status===409)throw Error('O convite pertence a outra gravação.');
   if(res.status===202){status(player.ready?'Preparando o próximo trecho no PC…':'Aguardando o trecho no Guardian remoto…');}
   else{
    if(!res.ok)throw Error('Falha na transferência do Guardian.');
    const bytes=Number(res.headers.get('content-length'));
    if(!(bytes>4&&bytes<=12*1024*1024))throw Error('Tamanho de transferência inválido.');
    const packet=splitPacket(await res.arrayBuffer(),index);
    await player.add(packet.meta,packet.files,signal);
    const elapsed=performance.now()-requestedAt;
    deliveryMs=deliveryMs ? .65*deliveryMs+.35*elapsed : elapsed;
    requestedIndex=null;retries=0;continue;
   }
  }catch(e){
   if(signal.aborted)break;
   if(e.name!=='AbortError'&&e.name!=='TypeError')throw e;
   retries++;
   status('Reconectando ao Guardian remoto…');
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel);}
  const delay=Math.min(8000,1000*2**Math.min(retries,3));
  await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve();};
   const timer=setTimeout(done,delay);
   signal.addEventListener('abort',done,{once:true});
   if(signal.aborted)done();
  });
 }
}

// Seekable RIFF/WAVE reader. Reads header chunks and bounded sample slices,
// never decodes the whole recording into a second PCM array.
const tag=(v,i)=>String.fromCharCode(v.getUint8(i),v.getUint8(i+1),v.getUint8(i+2),v.getUint8(i+3));
const invalid=()=>Error('WAV inválido ou formato PCM não suportado.');
async function view(blob,start,length){
 const b=await blob.slice(start,start+length).arrayBuffer();
 if(b.byteLength!==length)throw invalid();
 return new DataView(b);
}
export async function openWavPCM(blob){
 if(!(blob instanceof Blob)||blob.size<12)return null;
 const head=await view(blob,0,12);
 if(tag(head,0)!=='RIFF'||tag(head,8)!=='WAVE')return null;
 const end=head.getUint32(4,true)+8;
 if(end>blob.size||end<12)throw invalid();
 let format=null,data=null,offset=12;
 for(let i=0;offset+8<=end&&i<4096;i++){
  const h=await view(blob,offset,8),kind=tag(h,0),size=h.getUint32(4,true),start=offset+8;
  if(start+size>end)throw invalid();
  if(kind==='fmt '){
   if(format||size<16)throw invalid();
   const f=await view(blob,start,16);
   const code=f.getUint16(0,true),channelCount=f.getUint16(2,true),sourceRate=f.getUint32(4,true),align=f.getUint16(12,true),bits=f.getUint16(14,true);
   if(![1,2].includes(channelCount)||sourceRate<8000||sourceRate>192000||
      !((code===1&&[16,24,32].includes(bits))||(code===3&&bits===32))||
      align!==channelCount*bits/8||f.getUint32(8,true)!==sourceRate*align)throw invalid();
   format={code,channelCount,sourceRate,align,bits};
  }else if(kind==='data'){
   if(data)throw invalid();data={start,size};
  }
  offset=start+size+(size&1);
  if(format&&data)break;
 }
 if(!format||!data||!data.size||data.size%format.align)throw invalid();
 const {code,channelCount,sourceRate,align,bits}=format,totalFrames=data.size/align;
 if(totalFrames>sourceRate*86400)throw invalid();
 return {sourceRate,channelCount,totalFrames,duration:totalFrames/sourceRate,async read({startFrame,frameCount,sourceRate:sr,channelCount:ch,signal}){
  signal?.throwIfAborted();
  if(sr!==sourceRate||ch!==channelCount||!Number.isSafeInteger(startFrame)||startFrame<0||
     !Number.isInteger(frameCount)||frameCount<1||frameCount>Math.floor(sourceRate/2)||startFrame+frameCount>totalFrames)throw invalid();
  const bytes=await view(blob,data.start+startFrame*align,frameCount*align);
  signal?.throwIfAborted();
  const out=Array.from({length:channelCount},()=>new Float32Array(frameCount));
  for(let i=0;i<frameCount;i++)for(let c=0;c<channelCount;c++){
   const p=i*align+c*bits/8;let x;
   if(code===3)x=bytes.getFloat32(p,true);
   else if(bits===16)x=bytes.getInt16(p,true)/32768;
   else if(bits===24){let v=bytes.getUint8(p)|(bytes.getUint8(p+1)<<8)|(bytes.getUint8(p+2)<<16);if(v&0x800000)v-=0x1000000;x=v/8388608}
   else x=bytes.getInt32(p,true)/2147483648;
   out[c][i]=Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
  }
  return out;
 }};
}

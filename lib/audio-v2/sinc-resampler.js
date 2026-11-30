// Windowed-sinc polyphase varispeed. Tables are built on the host, not in
// the audio render callback. Rates are interpolated across cutoff banks;
// fractional source positions are interpolated across phase rows.
export const SINC_TAPS=48, SINC_PHASES=128, SINC_BANKS=13;
export const SINC_TABLE_SIZE=SINC_TAPS*(SINC_PHASES+1)*SINC_BANKS;
export function buildSincTable(sourceRate,outputRate){
 if(!Number.isFinite(sourceRate)||sourceRate<8000||sourceRate>192000||
    !Number.isFinite(outputRate)||outputRate<8000||outputRate>192000)throw RangeError('sample rate');
 const table=new Float32Array(SINC_TABLE_SIZE),ratio=sourceRate/outputRate;
 for(let bank=0;bank<SINC_BANKS;bank++){
  const rate=.5+1.5*bank/(SINC_BANKS-1);
  // Conservative transition band; downsampling must reject frequencies
  // above the output Nyquist when speed or source sample rate increases.
  const cutoff=.94/Math.max(1,ratio*rate);
  for(let phase=0;phase<=SINC_PHASES;phase++){
   const fraction=phase/SINC_PHASES,offset=(bank*(SINC_PHASES+1)+phase)*SINC_TAPS;
   let sum=0;
   for(let k=0;k<SINC_TAPS;k++){
    const x=k-(SINC_TAPS/2-1)-fraction,angle=Math.PI*x/(SINC_TAPS/2);
    const window=Math.abs(x)<SINC_TAPS/2?.42+.5*Math.cos(angle)+.08*Math.cos(2*angle):0;
    const y=Math.PI*x*cutoff;
    const coefficient=cutoff*(Math.abs(y)<1e-12?1:Math.sin(y)/y)*window;
    table[offset+k]=coefficient;sum+=coefficient;
   }
   for(let k=0;k<SINC_TAPS;k++)table[offset+k]/=sum;
  }
 }
 return table;
}

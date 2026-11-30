/** Hardware-style control surface. No media elements, requests or audio graph. */
import {STEM_KINDS,STEM_LABELS} from '../lib/stem-mixer.js';
const directions={vocal:'north',drums:'west',bass:'south',other:'east'};
const icons={vocal:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',drums:'<ellipse cx="12" cy="8" rx="9" ry="4"/><path d="M3 8v10a9 4 0 0 0 18 0V8M8 12v9m8-9v9M12 8l8-7"/>',bass:'<path d="M5 7c0-6 12-7 12 1 0 6-5 10-13 14"/><circle cx="21" cy="6" r="1"/><circle cx="21" cy="12" r="1"/>',other:'<path d="M2 12h3l4-8 5 16 4-8h4"/>'};
const svg=body=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
export const clampStemLevel=value=>Math.max(0,Math.min(1,Number(value)||0));
export function radialStemLevel(direction,rect,x,y){
 const horizontal=direction==='east'||direction==='west';
 const fraction=horizontal?(x-rect.left)/Math.max(1,rect.width):(y-rect.top)/Math.max(1,rect.height);
 return Math.round(clampStemLevel(direction==='north'||direction==='west'?1-fraction:fraction)*100)/100;
}
export function normalizeStemColor(value){return /^#[0-9a-f]{6}$/i.test(value||'')?value:''}
export function stemThemeBody(accent){const color=normalizeStemColor(accent);if(!color)return '#c5a99d';return '#'+[1,3,5].map((i,j)=>Math.round(parseInt(color.slice(i,i+2),16)*.34+[197,169,157][j]*.66).toString(16).padStart(2,'0')).join('')}
export function stemPlayerMarkup(){
 const bars=STEM_KINDS.map(k=>'<div class="stem-icon stem-'+directions[k]+'" aria-hidden="true">'+svg(icons[k])+'</div><div class="stem-rail stem-'+directions[k]+'" data-stem-rail="'+k+'" role="slider" tabindex="0" aria-label="Volume de '+STEM_LABELS[k]+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-orientation="'+(['vocal','bass'].includes(k)?'vertical':'horizontal')+'" aria-disabled="true"><span class="stem-led-bed" aria-hidden="true">'+Array.from({length:5},()=>'<i></i>').join('')+'</span></div>').join('');
 return '<div class="stem-hardware"><div class="stem-disc" aria-hidden="true"></div>'+bars+'<button type="button" id="stem-center-play" class="stem-center" aria-label="Reproduzir"><svg class="icon" aria-hidden="true"><use href="#i-play"/></svg></button><details class="stem-customize"><summary aria-label="Personalizar Stem Player" title="Personalizar">'+svg('<path d="m14 6 5-4 3 3-4 5-8 8-4-4zM9 15c-3-1-6 1-6 4 0 1-1 2-2 3 4 0 9-1 9-5"/>')+'</summary><div><label>Carcaça <input type="color" id="stem-body-color" value="#cc947f"></label><label>Barras <input type="color" id="stem-led-color" value="#ff897b"></label><button type="button" id="stem-theme-reset">Seguir tema</button></div></details></div><p id="stem-player-status" role="status" aria-live="polite"></p>';
}
export function createStemPlayer(root,{getState,onLevel,onPlay,onColor,onTheme,sampleActivity=()=>({})}){
 root.innerHTML=stemPlayerMarkup();
 const rails=[...root.querySelectorAll('[data-stem-rail]')],center=root.querySelector('#stem-center-play'),status=root.querySelector('#stem-player-status');
 let currentPointer=null,meterTimer=null;
 const leds=rails.map(rail=>[...rail.querySelectorAll('i')]);
 const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const setVar=(el,key,value)=>{const text=String(value);if(el.style.getPropertyValue(key)!==text)el.style.setProperty(key,text)};
 const canMeter=()=>{const s=getState();return s.ready&&s.playing&&!s.official&&(!s.busy||s.progressive)&&!document.hidden&&!root.closest('[hidden]')&&!reduced?.matches};
 function paintActivity(values={}){
  for(let j=0;j<rails.length;j++){
   const rail=rails[j],signal=Math.round(clampStemLevel(values[rail.dataset.stemRail])*40)/40;
   setVar(rail,'--signal',signal);
   leds[j].forEach((led,i)=>setVar(led,'--pulse',Math.round(clampStemLevel(signal*5-i)*20)/20));
  }
 }
 function stopMeter(){if(meterTimer!==null)clearTimeout(meterTimer);meterTimer=null;root.removeAttribute('data-meter-active');paintActivity()}
 function tickMeter(){meterTimer=null;if(!canMeter()){stopMeter();return}root.setAttribute('data-meter-active','true');paintActivity(sampleActivity());meterTimer=setTimeout(tickMeter,50)}
 function updateMeter(){if(!canMeter()){if(meterTimer!==null||root.hasAttribute('data-meter-active'))stopMeter();return}if(meterTimer===null)tickMeter()}
 document.addEventListener('visibilitychange',updateMeter);
 reduced?.addEventListener?.('change',updateMeter);
 const enabled=()=>{const s=getState();return (s.ready||s.busy)&&!s.official};
 function sync(){
  const s=getState(),ready=(s.ready||s.busy)&&!s.official;
  for(const rail of rails){
   const level=ready?clampStemLevel(s.levels[rail.dataset.stemRail]):0;
   const available=String(!ready),value=String(Math.round(level*100));
   if(rail.getAttribute('aria-disabled')!==available)rail.setAttribute('aria-disabled',available);
   if(rail.tabIndex!==(ready?0:-1))rail.tabIndex=ready?0:-1;
   if(rail.getAttribute('aria-valuenow')!==value)rail.setAttribute('aria-valuenow',value);
   leds[rails.indexOf(rail)].forEach((led,i)=>{const lit=clampStemLevel(level*5-i);if(led.style.getPropertyValue('--lit')!==String(lit))led.style.setProperty('--lit',String(lit));});
  }
  const playing=s.playing||s.preparing;
  center.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
  center.setAttribute('aria-label',s.preparing?'Cancelar preparação':s.playing?'Pausar':'Reproduzir');
  center.setAttribute('aria-busy',String(!!s.preparing));
  const message=s.official?'Stems exigem áudio nativo.':s.status?s.status:s.ready?'': 'Áudio original · stems indisponíveis.';
  if(status.textContent!==message)status.textContent=message;
  updateMeter();
 }
 const change=(rail,e)=>{if(!enabled())return;onLevel(rail.dataset.stemRail,radialStemLevel(directions[rail.dataset.stemRail],rail.getBoundingClientRect(),e.clientX,e.clientY));sync()};
 for(const rail of rails){
  rail.addEventListener('pointerdown',e=>{
   if(!enabled()||currentPointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;
   e.preventDefault();rail.focus({preventScroll:true});currentPointer=e.pointerId;try{rail.setPointerCapture(e.pointerId)}catch{currentPointer=null}change(rail,e);
  });
  rail.addEventListener('pointermove',e=>{if(currentPointer===e.pointerId&&rail.hasPointerCapture(e.pointerId))change(rail,e)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(name,e=>{if(currentPointer===e.pointerId)currentPointer=null});
  rail.addEventListener('keydown',e=>{
   if(!enabled()||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();const level=clampStemLevel(getState().levels[rail.dataset.stemRail]);
   onLevel(rail.dataset.stemRail,e.key==='Home'?0:e.key==='End'?1:clampStemLevel(level+(['ArrowUp','ArrowRight'].includes(e.key)?.05:-.05)));sync();
  });
 }
 center.addEventListener('click',onPlay);
 const customize=root.querySelector('.stem-customize');
 customize.addEventListener('keydown',e=>{if(e.key==='Escape'&&customize.open){e.preventDefault();customize.open=false;customize.querySelector('summary').focus()}});
 for(const [id,key] of [['stem-body-color','body'],['stem-led-color','led']])root.querySelector('#'+id).addEventListener('input',e=>onColor(key,e.target.value));
 root.querySelector('#stem-theme-reset').addEventListener('click',onTheme);
 return {sync,colors(body,led){
  for(const [key,value] of [['body',body],['led',led]]){
   const color=normalizeStemColor(value);
   if(color){root.style.setProperty('--stem-'+key,color);root.querySelector('#stem-'+key+'-color').value=color}
   else root.style.removeProperty('--stem-'+key);
  }
 }};
}

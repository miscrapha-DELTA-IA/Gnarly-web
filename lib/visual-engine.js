import {resolveVisual,GNARLY_MODES,CREATIVE_LOOKS,CREATIVE_PALETTES,EXPERIENCE_MATERIALS,NATIVE_COLOR_STOPS,CREATIVE_COLOR_THEMES,MATERIAL_THEMES} from './visual-selection.js';
import {gnarly2Director,compositionStrength} from './gnarly2-director.js';
import {classicFragment,creativeFragment,marbleLiteFragment} from './metal-shader-port.js';
import {textureFragment} from './texture-shader.js';
import {finishedShader,improveCreativeEdges} from './visual-finish.js';
import {paintFallbackFrame} from './fallback-renderer.js';
import {visualWorkload,visualPixelBudget,visualFramePeriod,marblePacing} from './visual-runtime-budget.js';
/** GNARLY WEB GPU material port.
 * Palette values below are taken from Stage 72 MarbleTheme in TurbulentMarbleView.swift.
 * Distortion is an authored WebGL2 approximation; the original is Metal and not byte-identical.
 * Render directly at device pixel resolution, never a scaled 25–40% CPU bitmap.
 */
export const PALETTES = Object.freeze({
 'ACID':['#001f08','#1ad91a','#d9ff40'],
 'CYBER NIGHT':['#1a0538','#00e6ff','#ff1acc'],
 'CRIMSON':['#080000','#bf0814','#ff730d'],
 'ULTRAVIOLET':['#08051a','#7566f0','#b8bde0'],
 'SOLAR':['#0f121c','#a640ff','#ffcc33'],
 'ORCHID':['#050008','#822e87','#bdb3cc'],
 'SAPPHIRE':['#030517','#1f40d6','#a3b3f2'],
 'ATOMIC':['#030808','#0d9494','#eb3d24'],
 'LAGOON':['#000812','#0d6ba8','#ffc226'],
 'VOLT':['#000000','#e0c705','#b3b5bf'],
 'PRISM':['#05030d','#614da8','#fa851a'],
 'MAGMA':['#03051a','#0d2b85','#ff730f'],
 'NOIR':['#000000','#d90a0f','#bdbdc4'],
 'ULTRAPINK':['#12000d','#ff1494','#fa99d9'],
 'ULTRAORANGE':['#000000','#fa4514','#b8c7e6'],
 'PUREWHITE':['#000000','#858a94','#bdbfc9'],
 'ULTRABLACK':['#000000','#121217','#474a57'],
 'GNARLY':['#05051f','#3385de','#bae8ff'],
 'XEROX SERPENTINE':['#0d0d0e','#f2f0e6','#f7ee18'],
 'PRISM CARMINE':['#38000c','#ff0d38','#79e5f2'],
 'SUBATOMIC BUBBLE':['#0a2246','#f5b82e','#3895d3'],
 'JACQUARD SIGNAL':['#0f0814','#b5944b','#521296'],
 'ISOMETRIC CHASM':['#020208','#0a19d6','#ffffff'],
 'LENTICULAR WILD':['#0a0909','#cf9b48','#f4eedf'],
 'GNARLY STRATA':['#141820','#0a19d6','#d1a960'],
 'GNARLY COMPILER':['#030609','#68ecea','#f5b82e'],
 'GNARLY ORGANISM':['#080608','#ff6ba5','#62c3d0'],
 'GNARLY 2':['#060d17','#3b88bb','#ff65a9'],
 // Seven exact five-stop Native VisualMaterialCatalog combinations; three
 // representative stops are used as a portable theme palette. The original
 // five authored stops remain unmodified in NATIVE_COLOR_STOPS.
 ...Object.fromEntries(Object.entries(NATIVE_COLOR_STOPS).map(([name,stops])=>[
  name,name==='AGATE ZEBRA COLORS'?[stops[1],stops[2],stops[3]]:
   [stops[0],stops[2],stops[3]]
 ])),
 // Six additional CreativeUniverse authored palettes previously trapped
 // inside the selected experience, now available with any surface/movement.
 ...Object.fromEntries(CREATIVE_COLOR_THEMES.map((name,index)=>[name,CREATIVE_PALETTES[index+7]]))
});
const vertex=`#version 300 es
precision highp float;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
function hex(c){const n=Number.parseInt(c.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
function hsv(h,s,v){h=(h%1+1)%1;let i=Math.floor(h*6),f=h*6-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6]}
/** Map five-stop material luminance to a selected theme's three chromatic
 * stops. Maintains authored relief while avoiding forced colors on Crimson.
 */
export function themedMaterialStops(authored,colors){
 const stops=(authored||[]).map(hex);
 if(stops.length!==5)return [...colors,colors[1],colors[2]].flat();
 const lum=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
 const values=stops.map(lum),lowest=Math.min(...values),highest=Math.max(...values);
 return stops.flatMap((c,i)=>{
  const position=Math.max(0,Math.min(1,(values[i]-lowest)/Math.max(.01,highest-lowest)));
  const low=position<.52?colors[0]:colors[1],high=position<.52?colors[1]:colors[2];
  const amount=position<.52?position/.52:(position-.52)/.48;
  return low.map((v,k)=>v*(1-amount)+high[k]*amount);
 });
}
export function themeKind(name){if(name==='XEROX SERPENTINE')return 2;if(name==='PRISM CARMINE'||name==='PRISM')return 3;if(/JACQUARD|LENTICULAR|ORGANISM|STRATA/.test(name))return 4;return 1}
export function gnarlyProgress(time,duration){return duration>0?Math.min(1,Math.max(0,time/duration)):0}
export class FluidVisual{
 constructor(canvas,{deferInit=false}={}){
  this.canvas=canvas;this.theme='ACID';this.experience='original';this.mode='FLUIDO';
  this.energy=0;this.spectrum={bass:0,mid:0,treble:0,beat:0,energy:0};
  this.songTime=0;this.songDuration=0;this.artworkHue=.58;this.accentTheme='ACID';
  this.gnarlyAccentEnabled=false;this.gnarly2ColorLock=false;
  this.gnarly2ExperienceLock=false;this.gnarly2MaterialLock=false;
  this.gnarly2Material='PRISM CARMINE';this.materialLayer=null;
  this.start=performance.now();this.last=0;this.nextFrameAt=0;
  this.running=false;this.paused=false;this.playbackActive=false;
  this.audioPriorityUntil=0;this.audioPressureCount=0;
  this.lastAudioPressureAt=-Infinity;
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.gl=null;this.ctx=null;this.rendererReady=false;
  this.renderScale=1;this.activePixelRatio=1;this.pixelBudget=0;
  this.marbleGovernor={tier:0,slow:0,healthy:0,lastChange:-Infinity};
  this.slowWindows=0;this.stableWindows=0;this.windowFrames=0;this.windowSlow=0;
  this.lastQualityChange=-1e9;this.fallbackFrame=null;this.glLost=false;
  this.frameHandle=null;this.loopEpoch=0;this.visualInteractionUntil=0;
  this.frameTimes=new Float32Array(120);this.frameTimeCount=0;
  this.frameTimeCursor=0;this.lastCpuFrameMs=0;this.renderedFrames=0;
  // No WebGL contexts, shader compilation or multi-MP buffer allocations
  // are needed on the synchronous app startup path. A static cover needs
  // no GPU at all. Initialize only when a procedural background must paint.
  this.resize=()=>{
   const canvas=this.canvas;
   if(!this.gl&&!this.ctx)return;
   const box=canvas.getBoundingClientRect();
   if(box.width<=0||box.height<=0)return;
   const cssWidth=box.width,cssHeight=box.height;
   if(this.gl){
    const nativeDpr=Math.min(3,Math.max(1,window.devicePixelRatio||1));
    const desktop=matchMedia('(min-width:900px) and (pointer:fine)').matches;
    const pixelBudget=visualPixelBudget({
     desktop,playing:this.playbackActive,workload:this.workload(),
     deviceMemory:navigator.deviceMemory||8,saveData:!!navigator.connection?.saveData,
     marble:this.isOriginalMarble()
    });
    const maxSide=this.maxBufferSide||8192;
    const ratio=Math.max(.1,Math.min(nativeDpr,
     Math.sqrt(pixelBudget/Math.max(1,cssWidth*cssHeight)),
     maxSide/cssWidth,maxSide/cssHeight))*this.renderScale*(this.isOriginalMarble()?[1,.78,.60][this.marbleGovernor.tier]:1);
    const width=Math.max(2,Math.round(cssWidth*ratio)),height=Math.max(2,Math.round(cssHeight*ratio));
    if(canvas.width!==width||canvas.height!==height){
     canvas.width=width;canvas.height=height;this.gl.viewport(0,0,width,height);
    }
    this.activePixelRatio=ratio;this.pixelBudget=pixelBudget;
   }else{
    const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));
    const budget=this.isOriginalMarble()?Math.round(240000*[1,.65,.40][this.marbleGovernor.tier]):650000;
    const ratio=Math.min(dpr,Math.sqrt(budget/Math.max(1,cssWidth*cssHeight)))*this.renderScale;
    const width=Math.max(2,Math.round(cssWidth*ratio)),height=Math.max(2,Math.round(cssHeight*ratio));
    if(canvas.width!==width||canvas.height!==height){
     canvas.width=width;canvas.height=height;this.fallbackFrame=null;
    }
    this.activePixelRatio=ratio;this.pixelBudget=budget;
   }
  };
  this.draw=this.draw.bind(this);
  this.observer=new ResizeObserver(this.resize);
  this.observer.observe(canvas);
  if(!deferInit)this.initializeRenderer();
 }
 initializeRenderer(){
  if(this.rendererReady)return;
  this.rendererReady=true;
  try{this.initGL()}catch(e){
   console.warn('GNARLY WebGL2 unavailable; Canvas fallback',e);
   this.gl=null;
   this.ctx=this.canvas.getContext('2d',{alpha:false});
   if(!this.ctx){
    const replacement=this.canvas.cloneNode(false);
    this.canvas.replaceWith(replacement);
    this.canvas=replacement;
    this.ctx=replacement.getContext('2d',{alpha:false});
    this.observer?.disconnect();
    this.observer?.observe(replacement);
   }
  }
  if(!this.gl&&!this.ctx){
   this.rendererReady=false;
   throw Error('Nenhuma API gráfica disponível');
  }
  const canvas=this.canvas;
  canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();this.glLost=true;this.gl=null;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
   try{this.initGL();this.glLost=false;this.resize()}
   catch(e){this.glLost=true;console.warn('GNARLY graphics context not restored',e)}
  });
  this.resize();
 }
 workload(){
  return visualWorkload({
   theme:this.theme,experience:this.experience,reaction:this.mode,
   materialLayer:this.materialLayer
  });
 }
 isOriginalMarble(){return this.experience==='original'&&this.workload()==='classic'}
 refreshSceneBudget(){
  if(this.rendererReady&&!this.paused)this.resize();
 }

 initGL(){
 const gl=this.canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'default'});
 if(!gl)throw Error('WebGL2 unavailable');
 const compile=(kind,code)=>{const sh=gl.createShader(kind);gl.shaderSource(sh,code);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
 const vert=compile(gl.VERTEX_SHADER,vertex);
 const programFor=fragment=>{const program=gl.createProgram();gl.attachShader(program,vert);gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));return program};
 // Do not compile an UNUSED classic shader first when the selected
 // background is a heavy creative/texture material. Each GLSL program is
 // compiled once when its actual first frame needs it.
 this.classicProgram=null;this.creativeProgram=null;this.textureProgram=null;this.marbleProgram=null;
 this.gl=gl;this.maxBufferSide=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||8192;this.uniformSets=new Map();
 this.programFor=programFor;
 const names=['resolution','time','energy','low','mid','high','beat','progress','seed','dark','body','glow','material','controls','textureA','textureB','textureC','distortion','pulse','pulseWarp','pulseGlow','quality','look','family','stops[0]'];
 this.registerUniforms=program=>{
  const uniforms={};for(const n of names)uniforms[n.replace('[0]','')]=gl.getUniformLocation(program,'u_'+n);
  this.uniformSets.set(program,uniforms);
 };
 gl.bindVertexArray(gl.createVertexArray());
}
 setTheme(name){if(PALETTES[name]&&this.theme!==name){this.theme=name;this.refreshSceneBudget()}}
 setAccentTheme(name){if(PALETTES[name]&&!GNARLY_MODES.includes(name))this.accentTheme=name}
 setGnarlyAccentEnabled(enabled){this.gnarlyAccentEnabled=!!enabled}
 setGnarly2Locks({colors=false,experience=false,material=false,materialTheme='PRISM CARMINE'}={}){this.gnarly2ColorLock=!!colors;this.gnarly2ExperienceLock=!!experience;this.gnarly2MaterialLock=!!material;this.gnarly2Material=materialTheme}
 setMaterialLayer(name){const value=MATERIAL_THEMES.includes(name)?name:null;
  if(this.materialLayer!==value){this.materialLayer=value;this.refreshSceneBudget()}
 }
 setExperience(id){if(this.experience!==id){this.experience=id;this.refreshSceneBudget()}}
 setReaction(name){this.mode=name}
 setEnergy(n){this.energy=Math.max(0,Math.min(1,n||0));this.spectrum.energy=this.energy}
 setSpectrum(levels){this.spectrum=levels||this.spectrum;this.energy=this.spectrum.energy||0}
 setSong(time,duration,hue){this.songTime=time||0;this.songDuration=duration||0;if(Number.isFinite(hue))this.artworkHue=hue}
 setPaused(v){
  const paused=!!v;if(paused===this.paused)return;
  this.paused=paused;
  // Static HD cover and custom-photo modes must stop scheduling GPU frames,
  // not merely early-return within an always-running 144Hz rAF loop.
  if(paused)this.stopLoop();else this.startLoop();
 }
 /** Audio-first governor. Reduce shader cadence after actual media starvation
  * or a measured forward clock discontinuity. Preserve physical resolution,
  * theme, palette, material, and song tempo; never modify the media element.
  * Multiple incidents extend the recovery window without reinitializing GL.
  */
 prioritizeAudio(reason='buffering',now=performance.now()){
  if(!Number.isFinite(now))return;
  if(now-this.lastAudioPressureAt>45000)this.audioPressureCount=0;
  if(now-this.lastAudioPressureAt>1200||reason==='forward_jump'){
   this.audioPressureCount=Math.min(5,this.audioPressureCount+1);
   this.lastAudioPressureAt=now;
  }
  this.audioPriorityUntil=Math.max(this.audioPriorityUntil,now+
   (this.audioPressureCount>=3?24000:12000));
 }
 prioritizeInteraction(now=performance.now()){
  // Interaction responsiveness should not override the safe cadence of costly dual-pass backgrounds.
  if(Number.isFinite(now)){this.visualInteractionUntil=Math.max(this.visualInteractionUntil,now+2400);this.nextFrameAt=0;}
 }
 targetFramePeriod(now){
  return visualFramePeriod({
   reduced:this.reduced,playing:this.playbackActive,
   workload:this.workload(),
   interacting:now<this.visualInteractionUntil,
   audioPriority:now<this.audioPriorityUntil,
   severeAudioPressure:this.audioPressureCount>=3,
   marble:this.isOriginalMarble(),marbleTier:this.marbleGovernor?.tier||0
  });
 }
 setPlaybackActive(v){
  const active=!!v;
  if(active===this.playbackActive)return;
  this.playbackActive=active;
  // Resize only when playback state changes; heavy scenes remain bounded.
  this.nextFrameAt=0;this.last=0;
  if(this.rendererReady&&!this.paused)this.resize();
 }
 ensureProgram(kind){
  if(kind==='marble-lite'){
   if(!this.marbleProgram){this.marbleProgram=this.programFor(finishedShader(marbleLiteFragment));this.registerUniforms(this.marbleProgram)}
   return this.marbleProgram;
  }
  if(kind==='texture'){
   if(!this.textureProgram){
    this.textureProgram=this.programFor(finishedShader(textureFragment));
    this.registerUniforms(this.textureProgram);
   }
   return this.textureProgram;
  }
  if(kind==='creative'){
   if(!this.creativeProgram){
    this.creativeProgram=this.programFor(finishedShader(improveCreativeEdges(creativeFragment)));
    this.registerUniforms(this.creativeProgram);
   }
   return this.creativeProgram;
  }
  if(!this.classicProgram){
   this.classicProgram=this.programFor(finishedShader(classicFragment));
   this.registerUniforms(this.classicProgram);
  }
  return this.classicProgram;
 }
 // Adjust physical resolution only on sustained load, never for one late frame.
 // WebGL programs and GPU materials remain alive across viewport resizes.
 noteFramePacing(delta,now){
  if(!Number.isFinite(delta)||delta<=0)return;
  if(this.isOriginalMarble()&&this.marbleGovernor){
   const prev=this.marbleGovernor.tier;
   this.marbleGovernor=marblePacing(this.marbleGovernor,delta,this.targetFramePeriod(now),now);
   if(prev!==this.marbleGovernor.tier)this.resize();
  }
  if(!this.gl||delta>250)return;
  this.frameTimes[this.frameTimeCursor]=delta;
  this.frameTimeCursor=(this.frameTimeCursor+1)%this.frameTimes.length;
  this.frameTimeCount=Math.min(this.frameTimeCount+1,this.frameTimes.length);
  // Original marble uses its fast, separate hysteresis; avoid two independent resizes.
  if(this.isOriginalMarble())return;
  this.windowFrames++;
  if(delta>Math.max(38,this.targetFramePeriod(now)*1.65))this.windowSlow++;
  if(this.windowFrames<36)return;
  const struggling=this.windowSlow/this.windowFrames>.32;
  const healthy=this.windowSlow/this.windowFrames<.055;
  this.windowFrames=0;this.windowSlow=0;
  this.slowWindows=struggling?this.slowWindows+1:0;
  this.stableWindows=healthy?this.stableWindows+1:0;
  if(now-this.lastQualityChange<(this.slowWindows>=2?2800:10000))return;
  if(this.slowWindows>=2&&this.renderScale>.66){
   this.renderScale=Math.max(.65,Math.round((this.renderScale-.16)*100)/100);
   this.slowWindows=0;this.stableWindows=0;this.lastQualityChange=now;this.resize();
  }else if(this.stableWindows>=5&&this.renderScale<1){
   this.renderScale=Math.min(1,Math.round((this.renderScale+.08)*100)/100);
   this.slowWindows=0;this.stableWindows=0;this.lastQualityChange=now;this.resize();
  }
 }
 startLoop(){
  if(this.running||this.paused)return;
  this.running=true;this.last=0;this.nextFrameAt=0;
  const epoch=++this.loopEpoch;
  this.frameHandle=requestAnimationFrame(now=>this.draw(now,epoch));
 }
 stopLoop(){
  this.running=false;++this.loopEpoch;
  if(this.frameHandle!==null)cancelAnimationFrame(this.frameHandle);
  this.frameHandle=null;this.last=0;this.nextFrameAt=0;
 }
 diagnostics(){
  // rAF frame cadence and JavaScript render cost; not asynchronous GPU time.
  const samples=Array.from(this.frameTimes.subarray(0,this.frameTimeCount)).sort((a,b)=>a-b);
  const quantile=p=>samples.length?Math.round(samples[Math.floor((samples.length-1)*p)]*10)/10:null;
  return {renderer:!this.rendererReady?'deferred':this.glLost?'webgl-lost':this.gl?'webgl2':'canvas2d',
   workload:this.workload(),paused:this.paused,
   pixelBudget:this.pixelBudget,
   targetFps:Math.round(1000/this.targetFramePeriod(performance.now())),
   frameP50Ms:quantile(.5),frameP95Ms:quantile(.95),
   lastCpuFrameMs:Math.round(this.lastCpuFrameMs*10)/10,
   sampledFrames:this.frameTimeCount,renderedFrames:this.renderedFrames,
   renderScale:this.renderScale,marbleTier:this.marbleGovernor?.tier||0,canvasPixels:this.canvas.width*this.canvas.height,
   audioPriorityActive:this.playbackActive&&performance.now()<this.audioPriorityUntil};
 }
 colors(){if(!GNARLY_MODES.includes(this.theme))return (PALETTES[this.theme]||PALETTES.ACID).map(hex);
  const at=gnarlyProgress(this.songTime,this.songDuration),s=Math.min(1,Math.max(0,(at-.2)/.08)),blend=s*s*(3-2*s);
  const album=[hsv(this.artworkHue,.72,.09),hsv(this.artworkHue-.032,.83,.68),hsv(this.artworkHue+.032,.67,.98)];
  const palettes=[['#FFFFFF','#050507','#F28C28'],['#000000','#00D2E6','#FF1A1A'],['#0B0D11','#E87A1E','#D91414'],['#121214','#8E7CFF','#FFB340'],['#008B94','#F5A623','#EE4035'],['#050714','#6699CC','#F5F9FF'],['#040406','#FF0088','#00E5FF']];
  const interval=this.songTime/14,ix=Math.floor(interval)%palettes.length,t=interval-Math.floor(interval),smooth=t*t*(3-2*t);
  const curr=palettes[ix].map(hex),next=palettes[(ix+1)%palettes.length].map(hex);
  const cycle=curr.map((c,i)=>c.map((v,j)=>v*(1-smooth)+next[i][j]*smooth));
  const accented=(PALETTES[this.accentTheme]||PALETTES.ACID).map(hex);
  // Keep GNARLY's album-first identity and procedural cycling, but a selected
  // reference palette must alter the GPU shader too, not just the chrome.
  return album.map((c,i)=>c.map((v,j)=>{
   const base=v*(1-blend)+cycle[i][j]*blend;
   const tint=this.gnarlyAccentEnabled?.28:0;
   return base*(1-tint)+accented[i][j]*tint;
  }));
 }
 paletteForScene(scene,colors,{force=false}={}){
  const look=scene.look??0;if(!look)return colors;
  const authored=CREATIVE_PALETTES[look]?.map(hex)||colors;
  if(force)return authored.map((rgb,i)=>rgb.map((v,k)=>v*.28+colors[i][k]*.72));
  if(look>=7&&look<=12)return colors;
  if(look>=13){
   const progress=gnarlyProgress(this.songTime,this.songDuration);
   const t=Math.max(0,Math.min(1,(progress-.2)/.08)),mix=t*t*(3-2*t),h=this.artworkHue;
   const cover=[hsv(h,.65,.06),hsv(h+.025,.82,.78),hsv(h-.025,.47,.94)];
   const accent=(PALETTES[this.accentTheme]||PALETTES.ACID).map(hex);
   const tint=this.gnarlyAccentEnabled?.48:0;
   return authored.map((c,i)=>c.map((v,k)=>(v*mix+cover[i][k]*(1-mix))*(1-tint)+accent[i][k]*tint));
  }
  // Original material-palette fidelity untouched. Secondary experience will
  // use the same selected chromatic family without resetting the author palette.
  return authored;
 }
 gnarly2SceneColors(recipe,stageIndex,progress){
  const colors=(PALETTES[recipe.paletteTheme]||PALETTES.ACID).map(hex);
  // Later GNARLY 2 stages keep evolving freely; manual palette selection
  // stays perceptible throughout without freezing all colors permanently.
  if(stageIndex!==0||this.gnarly2ColorLock){
   if(this.gnarlyAccentEnabled&&!this.gnarly2ColorLock){
    const anchor=(PALETTES[this.accentTheme]||PALETTES.ACID).map(hex);
    return colors.map((rgb,i)=>rgb.map((v,k)=>v*.64+anchor[i][k]*.36));
   }
   return colors;
  }
  const h=this.artworkHue;
  const album=[hsv(h,.70,.10),hsv(h-.03,.78,.66),hsv(h+.03,.58,.94)];
  const t=Math.min(.38,Math.max(0,progress)*.38);
  return album.map((c,i)=>c.map((v,k)=>v*(1-t)+colors[i][k]*t));
 }
 drawGLScene(scene,palette,elapsed,levels,opacity=1){
  const g=this.gl,look=scene.look??0,texture=scene.texture??0;
  const lite=!!this.running&&this.isOriginalMarble()&&!look&&!texture&&scene.experience==='original';
  const program=this.ensureProgram(texture?'texture':look?'creative':lite?'marble-lite':'classic');
  const u=this.uniformSets.get(program);
  if(opacity>=.999)g.disable(g.BLEND);
  else{g.enable(g.BLEND);g.blendColor(0,0,0,opacity);g.blendFunc(g.CONSTANT_ALPHA,g.ONE_MINUS_CONSTANT_ALPHA)}
  g.useProgram(program);g.uniform2f(u.resolution,this.canvas.width,this.canvas.height);
  g.uniform1f(u.time,elapsed);
  g.uniform1f(u.energy,levels.energy);g.uniform1f(u.low,levels.low);
  g.uniform1f(u.mid,levels.mid);g.uniform1f(u.high,levels.high);g.uniform1f(u.beat,levels.beat);
  g.uniform1f(u.progress,levels.progress);
  g.uniform1f(u.seed,look*129.71+7.0);
  g.uniform3fv(u.dark,palette[0]);g.uniform3fv(u.body,palette[1]);g.uniform3fv(u.glow,palette[2]);
  g.uniform1f(u.quality,1.0);
  if(texture)g.uniform1f(u.family,texture);
  else if(look)g.uniform1f(u.look,look);
  else{
   const preset=EXPERIENCE_MATERIALS[scene.experience]||EXPERIENCE_MATERIALS.original;
   const type=preset.type==='procedural'?1:preset.type==='textured'?2:0;
   g.uniform1f(u.material,type);
   g.uniform4fv(u.controls,preset.controls||[0,0,0,0]);
   g.uniform4fv(u.textureA,preset.textureA||[0,0,0,0]);
   g.uniform4fv(u.textureB,preset.textureB||[0,0,0,0]);
   g.uniform4fv(u.textureC,[preset.shaderKind||0,...(preset.textureC||[0,0,0])]);
   g.uniform1f(u.distortion,(preset.distortion||0)+levels.low*.16);
   g.uniform1f(u.pulse,levels.beat*(preset.pulse??.4));
   g.uniform1f(u.pulseWarp,preset.pulseWarp??.18);
   g.uniform1f(u.pulseGlow,preset.pulseGlow??.1);
   g.uniform3fv(u.stops,themedMaterialStops(preset.palette,palette));
  }
  g.drawArrays(g.TRIANGLES,0,3);
 }
 draw(now,epoch=this.loopEpoch){
  if(!this.running||epoch!==this.loopEpoch)return;
  this.frameHandle=requestAnimationFrame(ts=>this.draw(ts,epoch));
  if(document.hidden||this.paused||this.glLost){this.last=0;this.nextFrameAt=0;return;}
  if(this.rendererReady===false){
   try{this.initializeRenderer()}catch(e){
    console.warn('GNARLY visual renderer unavailable',e);
    this.stopLoop();
   }
   return; // Shader preparation never blocks the same initial render tick.
  }
  // 60Hz, 90Hz, 120Hz and 144Hz screens share a 60fps target. A frame
  // deadline is used instead of skipping every other 90Hz requestAnimationFrame.
  const period=this.targetFramePeriod(now);
  if(!this.nextFrameAt)this.nextFrameAt=now;
  if(now+.8<this.nextFrameAt)return;
  const frameDelta=this.last?now-this.last:period;
  this.last=now;
  // Skip missed deadlines instead of issuing catch-up frames after a long stall.
  this.nextFrameAt=now-this.nextFrameAt>=period?now+period:this.nextFrameAt+period;
  this.noteFramePacing(frameDelta,now);
  const before=performance.now();
  this.renderFrame((now-this.start)/1000);
  this.lastCpuFrameMs=performance.now()-before;this.renderedFrames++;
 }
 // Manual deterministic frame for export/preview; live scheduling stays above.
 renderFrame(elapsed){
  // Manual export/preview/test frames must still work BEFORE the idle visual
  // boot. Ordinary app startup remains deferred until a live shader is used.
  if(this.rendererReady===false){
   try{this.initializeRenderer()}catch(e){
    console.warn('GNARLY manual visual frame unavailable',e);return;
   }
  }
  const independentMaterial=this.materialLayer&&!GNARLY_MODES.includes(this.theme);
  const choice=resolveVisual(independentMaterial?this.materialLayer:this.theme,this.experience,this.mode),s=this.spectrum;
  const active=this.mode!=='DESLIGADO',gain=this.mode==='REATIVO'?1.0:0.53;
  const low=active?Math.min(1,s.bass*gain):0,mid=active?Math.min(1,s.mid*gain):0,high=active?Math.min(1,s.treble*gain):0;
  const beat=active?Math.min(1,s.beat*gain):0;
  const progress=gnarlyProgress(this.songTime,this.songDuration);
  const colors=this.colors();
  const look=choice.look??0,texture=choice.texture??0;
  let palette=this.paletteForScene(choice,colors,{force:!!independentMaterial});
  if(this.gl){
   const levels={low,mid,high,beat,energy:active?this.energy*gain:0,
    progress:this.songDuration>0?progress:Math.min(1,this.songTime/180)};
   if(this.theme==='GNARLY 2'){
    const choreography=gnarly2Director({time:this.songTime,duration:this.songDuration,
     artworkHue:this.artworkHue,anchorTheme:this.accentTheme,experience:this.experience,
     lockColors:this.gnarly2ColorLock,lockExperience:this.gnarly2ExperienceLock,
     lockMaterial:this.gnarly2MaterialLock,anchorMaterial:this.gnarly2Material});
    const current=choreography.current,next=choreography.next;
    const baseColors=this.gnarly2SceneColors(current,choreography.index,choreography.phaseProgress);
    const primary=this.paletteForScene(current.visual,baseColors,{force:true});
    this.drawGLScene(current.visual,primary,elapsed,levels);
    if(choreography.transition>.001 && !this.reduced && this.renderScale>=.67){
     const nextColors=this.gnarly2SceneColors(next,choreography.index+1,0);
     this.drawGLScene(next.visual,this.paletteForScene(next.visual,nextColors,{force:true}),
      elapsed,levels,choreography.transition);
    }else{
     const alpha=compositionStrength(current.visual,{reducedMotion:this.reduced,renderScale:this.renderScale});
     if(alpha>0)this.drawGLScene(current.visual.secondary,
      this.paletteForScene(current.visual.secondary,baseColors,{force:true}),elapsed,levels,alpha);
    }
   }else{
    this.drawGLScene(choice,palette,elapsed,levels);
    const alpha=compositionStrength(choice,{reducedMotion:this.reduced,renderScale:this.renderScale});
    if(alpha>0)this.drawGLScene(choice.secondary,
      this.paletteForScene(choice.secondary,colors,{force:true}),elapsed,levels,alpha);
   }
   this.gl.disable(this.gl.BLEND);return;
  }
  if(this.theme==='GNARLY 2'){
   const dance=gnarly2Director({time:this.songTime,duration:this.songDuration,
    artworkHue:this.artworkHue,anchorTheme:this.accentTheme,experience:this.experience,
    lockColors:this.gnarly2ColorLock,lockExperience:this.gnarly2ExperienceLock,
     lockMaterial:this.gnarly2MaterialLock,anchorMaterial:this.gnarly2Material});
   palette=this.gnarly2SceneColors(dance.current,dance.index,dance.phaseProgress);
  }
  // Preserve the same authored colors/allocated resolution at much lower CPU cost.
  const c=this.ctx,w=this.canvas.width,h=this.canvas.height;
  const img=this.fallbackFrame&&this.fallbackFrame.width===w&&this.fallbackFrame.height===h?
   this.fallbackFrame:(this.fallbackFrame=c.createImageData(w,h));
  paintFallbackFrame(img.data,w,h,palette,elapsed);
  c.putImageData(img,0,0)
 }
}

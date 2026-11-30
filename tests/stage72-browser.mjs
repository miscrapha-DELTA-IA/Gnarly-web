import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const errs=[],warnings=[];page.on('pageerror',x=>errs.push(x.message));page.on('console',x=>{if(x.type()==='warning'||x.type()==='error')warnings.push(x.text())});
await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await page.waitForSelector('#omnibox-toggle');
// Capture the production boot network BEFORE any test helpers import extra
// source modules for synthetic typography/GPU checks below.
const startup=await page.evaluate(()=>{
 const origin=location.origin;
 const resources=performance.getEntriesByType('resource').filter(x=>{
  try{return new URL(x.name).origin===origin}catch{return false}
 });
 const paths=resources.map(x=>new URL(x.name).pathname);
 const navigation=performance.getEntriesByType('navigation')[0];
 return {css:paths.filter(x=>x.endsWith('.css')),js:paths.filter(x=>x.endsWith('.js')),
  interactiveMs:Math.round(navigation?.domInteractive||0),
  domReadyMs:Math.round(navigation?.domContentLoadedEventEnd||0),
  loadMs:Math.round(navigation?.loadEventEnd||0)};
});
assert.deepEqual(startup.css,['/gnarly-ui.css'],
 'GNARLY must start with one consolidated stylesheet instead of nine blockers');
assert.ok(startup.js.includes('/app.js'),'Production entrypoint must be loaded');
assert.ok(startup.js.length<=2&&startup.js.every(x=>
 x==='/app.js'||/^\/chunks\/chunk-[A-Z0-9]+\.js$/.test(x)),
 'Only minified core and one shared chunk may load before interactions: '+JSON.stringify(startup));
console.log('GNARLY cold-page startup topology',JSON.stringify(startup));

// Real offline Web Audio rendering; never send these stress signals to speakers.
const effectStress=await page.evaluate(async()=>{
 const {createAlgorithmicHall,masteringLevels,peakCeilingCurve,OUTPUT_HEADROOM_DB}=await import('./lib/audio-engine.js');
 const sr=48000,n=sr*3,results=[];
 for(const rate of [.5,.8,1,1.25,2]){
  const ctx=new OfflineAudioContext(1,n,sr),source=ctx.createBufferSource();
  const buffer=ctx.createBuffer(1,sr,sr),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=.92*Math.sin(2*Math.PI*60*i/sr)+.07*Math.sin(2*Math.PI*2200*i/sr);
  source.buffer=buffer;source.playbackRate.value=rate;
  const bass=ctx.createBiquadFilter();bass.type='lowshelf';bass.frequency.value=120;
  const eq=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain(),hall=createAlgorithmicHall(ctx);
  const mix=ctx.createGain(),limit=ctx.createDynamicsCompressor(),ceiling=ctx.createWaveShaper(),master=ctx.createGain();
  const levels=masteringLevels({bass:12,reverb:.7});
  bass.gain.value=levels.bassDB;eq.gain.value=levels.eqCompensation;dry.gain.value=levels.dry;wet.gain.value=levels.wet;
  limit.threshold.value=-2;limit.knee.value=0;limit.ratio.value=16;limit.attack.value=.003;limit.release.value=.08;
  ceiling.curve=peakCeilingCurve();master.gain.value=levels.outputGain;
  source.connect(bass);bass.connect(eq);eq.connect(dry);dry.connect(mix);eq.connect(hall.input);hall.output.connect(wet);wet.connect(mix);
  mix.connect(limit);limit.connect(ceiling);ceiling.connect(master);master.connect(ctx.destination);
  source.start();
  // Stress rapid changes and transitions of both controls.
  for(let j=0;j<100;j++){
   const at=.1+j*.004,plan=masteringLevels({bass:j%2?12:0,reverb:j%2?.7:0});
   bass.gain.setTargetAtTime(plan.bassDB,at,.03);eq.gain.setTargetAtTime(plan.eqCompensation,at,.03);
   dry.gain.setTargetAtTime(plan.dry,at,.022);wet.gain.setTargetAtTime(plan.wet,at,.022);
  }
  const pcm=(await ctx.startRendering()).getChannelData(0);let peak=0,tail=0,finite=true;
  for(let i=0;i<pcm.length;i++){finite=finite&&Number.isFinite(pcm[i]);peak=Math.max(peak,Math.abs(pcm[i]));if(i>sr*2.8)tail=Math.max(tail,Math.abs(pcm[i]))}
  results.push({rate,peak,tail,finite,ceiling:Math.pow(10,OUTPUT_HEADROOM_DB/20)});
 }
 return results;
});
for(const result of effectStress){
 assert.ok(result.finite,'DSP stress must produce finite PCM');
 assert.ok(result.peak<=result.ceiling+.0001,'Combined effects exceeded sample ceiling: '+JSON.stringify(result));
 assert.ok(result.peak>.005,'DSP stress must not be silent');
 assert.ok(result.tail<.001,'Finite reverb tail must decay: '+JSON.stringify(result));
}
console.log('Bounded combined DSP offline stress',JSON.stringify(effectStress));

// The compact lyrics HUD must never translate the player when a new line
// renders. iOS lyric typography must wrap, not ellipsize/clamp the stanza.
const compactKaraoke=await page.evaluate(async()=>{
 const hud=document.querySelector('#floating-lyrics');
 const line=document.querySelector('#floating-line');
 const slot=document.querySelector('#compact-karaoke-slot');
 const player=document.querySelector('#player-section');
 const {fitCompactLyricContent}=await import('./lib/compact-karaoke-layout.js');
 const y=()=>player.getBoundingClientRect().top;
 const initial=y(),reserved=slot.getBoundingClientRect().height;
 hud.hidden=false;
 line.textContent='We are the real rockstars';
 fitCompactLyricContent(hud,line);
 const short=y();
 line.textContent='I want your body, I want your eyes, I want you to hold me all night long, until the sunrise and the colours are changing';
 const fit=fitCompactLyricContent(hud,line);
 const medium=y(),lineRect=line.getBoundingClientRect();
 const readable=line.scrollHeight<=line.clientHeight+2;
 line.textContent='This is an extremely long multi-line karaoke stanza with countless different words which should never vanish merely because the line extends beyond the natural karaoke view. '.repeat(9);
 const extreme=fitCompactLyricContent(hud,line);
 const long=y(),computed=getComputedStyle(line);
 const scrollRange=line.scrollHeight-line.clientHeight;
 line.scrollTop=scrollRange;
 const canReadEnd=scrollRange>0&&line.scrollTop>0;
 // Measure the visible stanza BEFORE hiding the synthetic no-song HUD.
 const metrics={chars:line.textContent.length,scrollHeight:line.scrollHeight,
  clientHeight:line.clientHeight,rectHeight:line.getBoundingClientRect().height,
  computedFont:computed.fontSize,computedDisplay:computed.display,
  scrollWidth:line.scrollWidth,clientWidth:line.clientWidth,
  lineSample:line.innerText.slice(0,55),hudDisplay:getComputedStyle(hud).display,
  hudHidden:hud.hidden,hiddenAttribute:hud.hasAttribute('hidden')};
 hud.hidden=true;
 const cleared=y();
 return {initial,short,medium,long,cleared,reserved,fit,extreme,readable,
  canReadEnd,lineHeight:lineRect.height,scrollRange,
  ...metrics,whiteSpace:computed.whiteSpace,textOverflow:computed.textOverflow,
  overflowY:computed.overflowY};
});
for(const key of ['short','medium','long','cleared']){
 assert.ok(Math.abs(compactKaraoke[key]-compactKaraoke.initial)<=1.5,
  'Compact lyric '+key+' must not move the player: '+JSON.stringify(compactKaraoke));
}
assert.ok(compactKaraoke.reserved>=90,'Lyric slot reserves a stable height');
assert.ok(compactKaraoke.readable,'Ordinary full stanza must fit without clipping: '+JSON.stringify(compactKaraoke));
assert.equal(compactKaraoke.whiteSpace,'normal');
assert.equal(compactKaraoke.textOverflow,'clip');
assert.equal(compactKaraoke.overflowY,'auto');
assert.ok(compactKaraoke.extreme.scrollable&&compactKaraoke.canReadEnd,
 'Very long lyrics must be independently scrollable instead of lost: '+JSON.stringify(compactKaraoke));

assert.equal(await page.locator('#fullscreen-button').count(),1);
assert.equal(await page.locator('#karaoke-stage-fullscreen').count(),1);
assert.equal(await page.locator('#fullscreen-button').isVisible(),false,'Phone does not need desktop fullscreen shortcut');
assert.equal(await page.locator('#performance-button').isVisible(),false,'DJ remains in More and the module drawer');
assert.equal(await page.locator('#support-button').getAttribute('href'),'https://apoia.se/gnarlyapp');
const headerMetrics=await page.evaluate(()=>{
 const top=document.querySelector('#topbar').getBoundingClientRect(),brand=document.querySelector('#brand-line').getBoundingClientRect();
 const eye=document.querySelector('#search-toggle'),cs=getComputedStyle(eye);
 return {gap:brand.top-top.bottom,touchAction:cs.touchAction,userSelect:cs.webkitUserSelect||cs.userSelect};
});
assert.ok(headerMetrics.gap>=14,'Brand needs breathing space below eye row: '+JSON.stringify(headerMetrics));
assert.equal(headerMetrics.touchAction,'none','Eye must own gestures without Safari scrolling/text selection');
assert.equal(headerMetrics.userSelect,'none','Long-touch native text selection must be disabled');
assert.equal(await page.locator('#app-shell').getAttribute('data-device-layout'),'phone');

async function assertAppearanceControlFits(label){
 const [seek,button,player]=await Promise.all([
  page.locator('#seek-slider').boundingBox(),
  page.locator('#player-surface-button').boundingBox(),
  page.locator('#player-section').boundingBox()
 ]);
 assert.ok(seek&&button&&player,`${label}: progress control should be visible`);
 assert.ok(button.y>=seek.y+seek.height-1,`${label}: button overlaps the seek slider`);
 assert.ok(button.x>=player.x+4,`${label}: button escapes player on the left`);
 assert.ok(button.x+button.width<=player.x+player.width-4,`${label}: button escapes player on the right`);
 assert.ok(button.y+button.height<=player.y+player.height-4,`${label}: button escapes player at the bottom`);
 assert.ok(button.height<=36,`${label}: button is oversized at ${button.height}px`);
 assert.ok(button.width<=165,`${label}: button is too wide at ${button.width}px`);
}
await assertAppearanceControlFits('compact 390px');
assert.equal(await page.locator('.player .preset-chip').count(),0);
assert.equal(await page.locator('.omnibox-shell').count(),1);
assert.equal(await page.locator('.omnibox-caption').count(),0,'Old wide Omnibox is gone');
const loupe=await page.locator('#omnibox-toggle').boundingBox();
const supportHeart=await page.locator('#support-button').boundingBox();
assert.ok(loupe&&supportHeart&&loupe.width<=43&&
 loupe.x+loupe.width<=supportHeart.x+2&&
 Math.abs(loupe.y+loupe.height/2-supportHeart.y-supportHeart.height/2)<4,
 'Search must be a small icon immediately to the left of the support heart');
// The search loupe adds another action next to the support heart. Neither
// the heart's circle nor its focusable box may overflow the GNARLY brand row,
// even on a 320px iPhone after CSS media queries and JS device detection.
const headerFits=async(width)=>{
 await page.setViewportSize({width,height:844});
 await page.waitForTimeout(45);
 return page.evaluate(()=>{
  const rect=id=>{
   const el=document.querySelector(id),r=el.getBoundingClientRect();
   return {x:r.x,y:r.y,left:r.left,right:r.right,width:r.width,
    top:r.top,bottom:r.bottom,height:r.height,visible:getComputedStyle(el).display!=='none'};
  };
  const brand=rect('#brand-line'),heart=rect('#support-button'),
   loupe=rect('#omnibox-toggle'),actions=rect('.quick-actions'),
   more=rect('#more-button'),logo=rect('.brand-identity');
  return {viewport:innerWidth,brand,heart,loupe,actions,more,logo,
   pageWidth:document.documentElement.scrollWidth};
 });
};
for(const width of [320,360,375,390,430,768]){
 const fit=await headerFits(width);
 const dump=JSON.stringify(fit);
 assert.ok(fit.heart.visible,`Heart should remain visible at ${width}: ${dump}`);
 assert.ok(fit.heart.right<=fit.brand.right-2,
  `Heart escapes GNARLY right border at ${width}: ${dump}`);
 assert.ok(fit.heart.left>=fit.brand.left,
  `Heart escapes GNARLY left border at ${width}: ${dump}`);
 assert.ok(fit.loupe.right<=fit.heart.left+2,
  `Heart and magnifier overlap at ${width}: ${dump}`);
 assert.ok(fit.actions.right<=fit.brand.right+1,
  `Brand actions escape the header at ${width}: ${dump}`);
 assert.ok(fit.logo.right<=fit.loupe.left+1,
  `Logo collides with the search and heart buttons at ${width}: ${dump}`);
 assert.ok(fit.pageWidth<=width+1,
  `Horizontal overflow after adding magnifier at ${width}: ${dump}`);
}
await page.setViewportSize({width:390,height:844});
assert.equal(await page.locator('#player-section').count(),1);
await page.waitForTimeout(900);
const nativeGPU=await page.evaluate(()=>{
 const canvas=document.querySelector('#fluid-canvas');
 const gl=canvas.getContext('webgl2');
 if(!gl)return {available:false,freshCanvas:!!document.createElement('canvas').getContext('webgl2')};
 const program=gl.getParameter(gl.CURRENT_PROGRAM);
 return {available:!!gl,compiled:!!program,error:gl.getError()};
});
assert.ok(nativeGPU.available&&nativeGPU.compiled,'Metal shader port must compile in WebGL2, never silently use Canvas fallback: '+JSON.stringify(nativeGPU)+'; warnings: '+warnings.slice(0,5).join(' | '));

const firstTime=await page.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const p=gl.getParameter(gl.CURRENT_PROGRAM);
 return gl.getUniform(p,gl.getUniformLocation(p,'u_time'));
});
await page.waitForTimeout(220);
const secondTime=await page.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const p=gl.getParameter(gl.CURRENT_PROGRAM);
 return {time:gl.getUniform(p,gl.getUniformLocation(p,'u_time')),error:gl.getError()};
});
assert.ok(secondTime.time>firstTime+.08,'Native high-res material must move smoothly WITHOUT any track playing');
assert.equal(secondTime.error,0,'Pixel finishing cannot introduce WebGL errors');

async function openCreativeLayer(button){
 if(await page.locator('#bottom-sheet').isVisible())await page.locator('#close-sheet').click();
 await page.locator(button).click({button:'right'});
}
// Real tap regression: after the final material palette, the next shortcut
// click must progress through every GNARLY mode and wrap back to ACID.
// Right-click/manual selection remains a GNARLY reference recolor, not an exit.
await page.locator('#theme-button').click({button:'right'});
await page.locator('[data-theme="LENTICULAR WILD"]').click();
if(await page.locator('#bottom-sheet').isVisible())await page.locator('#close-sheet').click();
const expectQuickTheme=async name=>{
 await page.locator('#theme-button').click();
 await page.waitForFunction(expected=>
  document.querySelector('.build-badge')?.textContent==='WEB · '+expected,
 name,{timeout:6000});
};
await expectQuickTheme('GNARLY');
await page.locator('#theme-button').click({button:'right'});
await page.locator('[data-theme="ULTRAVIOLET"]').click();
assert.equal(await page.locator('.build-badge').textContent(),'WEB · GNARLY',
 'Choosing a color manually inside GNARLY must not exit its authored shader');
if(await page.locator('#bottom-sheet').isVisible())await page.locator('#close-sheet').click();
for(const theme of ['GNARLY 2','GNARLY STRATA','GNARLY COMPILER',
 'GNARLY ORGANISM','ACID','CYBER NIGHT'])await expectQuickTheme(theme);
// Restore baseline before the material/experience GPU acceptance below.
await page.locator('#theme-button').click({button:'right'});
await page.locator('[data-theme="PRISM CARMINE"]').click();
await page.waitForFunction(({name,want})=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 if(!gl)return false;const p=gl.getParameter(gl.CURRENT_PROGRAM);
 if(!p)return false;const loc=gl.getUniformLocation(p,name);
 return !!loc&&Math.abs(gl.getUniform(p,loc)-want)<0.01;
},{name:'u_look',want:2},{timeout:15000});
const prism=await page.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const program=gl.getParameter(gl.CURRENT_PROGRAM);
 const loc=gl.getUniformLocation(program,'u_look');
 return {look:loc?gl.getUniform(program,loc):null,error:gl.getError(),
  uniforms:Array.from({length:gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(program,i)?.name),
  theme:document.querySelector('.build-badge')?.textContent,
  selected:document.querySelector('.visual-choice.active[data-theme]')?.dataset.theme};
});
assert.equal(prism.look,2,'Prism must render native diamond lattice instead of generic Cyber Night: '+JSON.stringify(prism));
assert.equal(prism.error,0);
await openCreativeLayer('#theme-button');
await page.locator('[data-theme="ACID"]').click();
await openCreativeLayer('#experience-button');
await page.locator('[data-experience="gnarly-exp-vector-drift-2000"]').click();
await page.waitForFunction(({name,want})=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 if(!gl)return false;const p=gl.getParameter(gl.CURRENT_PROGRAM);
 if(!p)return false;const loc=gl.getUniformLocation(p,name);
 return !!loc&&Math.abs(gl.getUniform(p,loc)-want)<0.01;
},{name:'u_look',want:10},{timeout:15000});
const vector=await page.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const program=gl.getParameter(gl.CURRENT_PROGRAM);
 return gl.getUniform(program,gl.getUniformLocation(program,'u_look'));
});
assert.equal(vector,10,'Vector Drift must use the native cylindrical tunnel shader');
await page.locator('[data-experience="chrome-night"]').click();
await page.waitForFunction(({name,want})=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 if(!gl)return false;const p=gl.getParameter(gl.CURRENT_PROGRAM);
 if(!p)return false;const loc=gl.getUniformLocation(p,name);
 return !!loc&&Math.abs(gl.getUniform(p,loc)-want)<0.01;
},{name:'u_material',want:1},{timeout:15000});
const chrome=await page.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const program=gl.getParameter(gl.CURRENT_PROGRAM);
 return {kind:gl.getUniform(program,gl.getUniformLocation(program,'u_material')),material:gl.getUniform(program,gl.getUniformLocation(program,'u_textureC'))};
});
assert.equal(chrome.kind,1,'Chrome Night uses a separate procedural Metal material, not CreativeUniverse');
assert.equal(chrome.material[0],2);

/* Visual identity regression: one theme, four material geometries.
 * Read the actual GPU output, not just UI labels or fragment source text.
 */
await openCreativeLayer('#theme-button');
await page.locator('[data-theme="CRIMSON"]').click();
await openCreativeLayer('#experience-button');
const materials=[
 ['gnarly-texture-organic-web',1],
 ['gnarly-texture-fractured-cells',2],
 ['gnarly-texture-plasma-lava',3],
 ['gnarly-texture-topographic-moire',4]
];
const signatures=[],palettes=[];
for(const [id,family] of materials){
 await page.locator('[data-experience="'+id+'"]').click();
 await page.waitForFunction(want=>{
  const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
  if(!gl)return false;const p=gl.getParameter(gl.CURRENT_PROGRAM);
  if(!p)return false;const loc=gl.getUniformLocation(p,'u_family');
  return !!loc&&Math.abs(gl.getUniform(p,loc)-want)<.01;
 },family,{timeout:15000});
 const sample=await page.evaluate(()=>{
  const canvas=document.querySelector('#fluid-canvas'),gl=canvas.getContext('webgl2');
  const p=gl.getParameter(gl.CURRENT_PROGRAM);
  const palette=['dark','body','glow'].map(name=>Array.from(gl.getUniform(p,gl.getUniformLocation(p,'u_'+name))).map(x=>Math.round(x*1000)/1000));
  gl.drawArrays(gl.TRIANGLES,0,3);
  const width=Math.min(128,canvas.width),height=Math.min(128,canvas.height);
  const rgba=new Uint8Array(width*height*4);
  gl.readPixels(Math.floor((canvas.width-width)/2),Math.floor((canvas.height-height)/2),width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  let hash=2166136261,black=0,bright=0;
  for(let i=0;i<rgba.length;i+=4){
   const v=rgba[i]+rgba[i+1]+rgba[i+2];
   black+=v<75?1:0;bright+=v>180?1:0;
   hash=Math.imul(hash^v,16777619)>>>0;
  }
  return {palette,hash,black,bright,error:gl.getError()};
 });
 assert.equal(sample.error,0,id+' GPU draw must have no error');
 signatures.push(sample.hash);
 palettes.push(JSON.stringify(sample.palette));
}
assert.equal(new Set(signatures).size,4,'Four textures must produce four different actual GPU pixel patterns: '+signatures.join(','));
assert.equal(new Set(palettes).size,1,'Changing experience must preserve Crimson palette colors');

// Aa is a separate selector; changing lyric typography may not change the visual state.
const currentTheme=await page.locator('.build-badge').innerText();
await openCreativeLayer('#lyric-style-button');
assert.equal(await page.locator('#sheet-title').innerText(),'Aa · Estilo de legenda');
assert.equal(await page.locator('button[data-lyric-style="art-magazine-cutout"]').isVisible(),true);
assert.equal(await page.locator('button[data-lyric-style="font-inter"]').isVisible(),false);
await page.locator('[data-font-group="all"]').click();
await page.locator('button[data-lyric-style="editorial"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-lyric-style'),'editorial');
assert.equal(await page.locator('.build-badge').innerText(),currentTheme);
assert.equal(await page.locator('button[data-lyric-style="editorial"]').getAttribute('aria-pressed'),'true');
// Stage Aa catalogue: 40 styles, instant application, search and manual scope.
assert.equal(await page.locator('#sheet-content [data-lyric-style]').count(),80);
await page.locator('[data-font-group="art"]').click();
await page.locator('button[data-lyric-style="art-magazine-cutout"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-lyric-style'),'art-magazine-cutout');
assert.match(await page.locator('#lyric-live-specimen').innerHTML(),/gnarly-word/);
await page.locator('[data-font-group="studio"]').click();
await page.locator('button[data-lyric-style="studio-velvet-noir"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-lyric-art'),'studio-velvet-noir');
await page.locator('[data-font-group="poster"]').click();
assert.equal(await page.locator('[data-lyric-style="font-inter"]').isVisible(),false);
await page.locator('#lyric-font-search').fill('bebas');
await page.locator('[data-lyric-style="font-bebas-neue"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-lyric-style'),'font-bebas-neue');
assert.equal(await page.locator('button[data-lyric-style="font-bebas-neue"]').getAttribute('aria-pressed'),'true');
assert.match(await page.locator('#app-shell').evaluate(el=>el.style.getPropertyValue('--gnarly-lyric-font')),/Bebas Neue/);
await page.locator('[data-lyric-scope="global"]').click();
assert.equal(await page.locator('[data-lyric-scope="global"]').getAttribute('aria-pressed'),'true');
await page.locator('[data-lyric-next]').click();
assert.equal(await page.locator('.build-badge').innerText(),currentTheme);
await page.locator('#close-sheet').click();
assert.equal(await page.locator('#reaction-button').count(),0);
assert.equal(await page.locator('.progress-foot #player-surface-button').count(),1);
await page.locator('#play-button').click();
assert.equal(await page.locator('#sheet-title').innerText(),'Busca');
await page.locator('#close-sheet').click();
assert.equal(await page.locator('#create-button, #edit-button').count(),0);
assert.equal(await page.locator('.module-drawer').count(),3);
const omniboxBottom=await page.locator('#omnibox-shell').evaluate(el=>el.getBoundingClientRect().bottom);
const musicTop=await page.locator('#module-controls').evaluate(el=>el.getBoundingClientRect().top);
assert.ok(musicTop>omniboxBottom,'Music drawer follows the brand row and player, with the search magnifier above');
await page.locator('#more-button').click();
await page.locator('[data-command="go-controls"]').click();
assert.equal(await page.locator('#bottom-sheet').isVisible(),false);
assert.equal(await page.locator('#module-controls-body').isVisible(),true);
// Reproduces the actual bug: expanded Music then search must appear above the
// entire drawer, without scrolling the page to hunt for Omnibox.
await page.locator('#omnibox-toggle').click();
assert.equal(await page.locator('#bottom-sheet').isVisible(),true);
assert.equal(await page.locator('#sheet-title').innerText(),'Busca');
assert.equal(await page.locator('#module-dock').evaluate(el=>el.inert),true);
const searchHierarchy=await page.evaluate(()=>{
 const sheet=document.querySelector('#bottom-sheet');
 const input=document.querySelector('#search-term');
 const box=sheet.getBoundingClientRect();
 const rect=input.getBoundingClientRect();
 const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
 return {position:getComputedStyle(sheet).position,top:box.top,bottom:box.bottom,
  height:innerHeight,hit:hit===input||input.contains(hit),
  bodyOverflow:getComputedStyle(document.body).overflowY};
});
assert.equal(searchHierarchy.position,'fixed');
assert.equal(searchHierarchy.bodyOverflow,'hidden');
assert.ok(searchHierarchy.top>=-2&&searchHierarchy.bottom<=searchHierarchy.height+2,
 'Search panel must fit in the viewport over Music: '+JSON.stringify(searchHierarchy));
assert.equal(searchHierarchy.hit,true,'Expanded Music cannot intercept the search field');
await page.locator('#close-sheet').click();
assert.equal(await page.locator('#module-dock').evaluate(el=>el.inert),false);
assert.equal(await page.locator('#module-controls-body').isVisible(),true,
 'Closing Search should preserve the Music module, no re-render or lost controls');
assert.ok(await page.locator('#module-controls-body [data-preset="NIGHTCORE"]').count()>0);
await page.locator('#module-controls-body [data-preset="NIGHTCORE"]').click();
await page.locator('#module-controls-body [data-command="go-stems"]').click();
assert.ok(await page.locator('#module-controls-body [data-command="open-stem-player"]').count()>0);
await page.locator('#module-controls-body [data-command="go-speed-pitch"]').click();
assert.ok(await page.locator('#module-controls-body #speed').count()>0);
await page.locator('#module-controls-body [data-reaction="REATIVO"]').click();
assert.equal(await page.locator('#module-controls-body [data-reaction="REATIVO"]').getAttribute('aria-pressed'),'true');
await page.locator('[data-module-toggle="controls"]').click();
assert.equal(await page.locator('#module-controls-body').isVisible(),false);
await page.locator('#module-performance [data-module-toggle="performance"]').click();
assert.equal(await page.locator('#module-performance-body').isVisible(),true);
assert.equal(await page.locator('#module-performance-body [data-dj-pad]').count(),16);
await page.locator('#module-performance [data-module-toggle="performance"]').click();
assert.equal(await page.locator('#module-performance-body').isVisible(),false);
await page.locator('#search-toggle').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-icons-collapsed'),'true');
assert.equal(await page.locator('#theme-button').isVisible(),false);
await page.locator('#search-toggle').evaluate(el=>{
 const init={bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',button:0,clientX:25};
 el.dispatchEvent(new PointerEvent('pointerdown',{...init,clientY:18}));
 el.dispatchEvent(new PointerEvent('pointermove',{...init,clientY:69}));
 el.dispatchEvent(new PointerEvent('pointerup',{...init,clientY:75}));
});
assert.equal(await page.locator('#sheet-title').innerText(),'Exibição');
assert.equal(await page.locator('#app-shell').getAttribute('data-player-size'),'compact');
assert.equal(await page.locator('#app-shell').getAttribute('data-player-material'),'clear');
const initialWidth=await page.locator('#player-section').evaluate(el=>el.getBoundingClientRect().width);
await page.locator('[data-player-size="minimal"]').click();
await page.waitForTimeout(450);
const minimalWidth=await page.locator('#player-section').evaluate(el=>el.getBoundingClientRect().width);
assert.ok(minimalWidth<initialWidth,`Minimal must be narrower than compact: ${minimalWidth} vs ${initialWidth}`);
await assertAppearanceControlFits('minimal 390px');
await page.locator('button[data-player-size="compact"]').click();
await page.locator('[data-command="close-display"]').click();
await page.locator('#search-toggle').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-icons-collapsed'),'false');
await page.locator('#player-surface-button').click();
assert.equal(await page.locator('#player-surface-menu').isVisible(),true);
await page.locator('[data-player-surface="frosted"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-player-surface-mode'),'frosted');
assert.equal(await page.locator('#player-surface-label').innerText(),'FOSCO');
await page.locator('#player-surface-button').click();
await page.locator('[data-player-surface="sharp"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-player-surface-mode'),'sharp');
await page.locator('#player-surface-button').click();
await page.locator('[data-player-surface="moving"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-player-surface-mode'),'moving');
assert.equal(await page.locator('#player-surface-artwork-repeat').count(),1);
await page.locator('#player-surface-button').click();
await page.keyboard.press('Escape');
assert.equal(await page.locator('#player-surface-menu').isVisible(),false);
await page.locator('#player-surface-button').click();
await page.locator('[data-player-surface="turbulent"]').click();
assert.equal(await page.locator('#app-shell').getAttribute('data-player-surface-mode'),'turbulent');
await page.locator('#search-toggle').evaluate(el=>{
 const init={bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',button:0,clientX:25};
 el.dispatchEvent(new PointerEvent('pointerdown',{...init,clientY:18}));
 el.dispatchEvent(new PointerEvent('pointermove',{...init,clientY:69}));
 el.dispatchEvent(new PointerEvent('pointerup',{...init,clientY:75}));
});
await page.locator('button[data-player-size="compact"]').click();
await page.locator('[data-layout="listening"]').click();
assert.equal(await page.locator('#brand-line').isVisible(),false);
await page.locator('[data-layout="all"]').click();
assert.equal(await page.locator('#brand-line').isVisible(),true);
assert.equal(await page.locator('#app-shell').getAttribute('data-player-material'),'clear');
await page.locator('[data-command="close-display"]').click();
await page.locator('#background-button').click();
assert.ok(await page.locator('[data-command="adjust-photo"]').count()>0);
await page.locator('#close-sheet').click();
await page.setViewportSize({width:320,height:640});
await assertAppearanceControlFits('compact 320px');
await page.setViewportSize({width:430,height:844});
await assertAppearanceControlFits('compact 430px');
await page.setViewportSize({width:390,height:844});
await page.locator('#more-button').click();
await page.locator('[data-command="go-install"]').click();
assert.equal(await page.locator('#sheet-title').innerText(),'Instalar GNARLY');
assert.ok(await page.locator('.install-app-panel').isVisible());
assert.match(await page.locator('.install-app-panel').innerText(),/GNARLY como aplicativo/);
await page.locator('#close-sheet').click();
await page.locator('#share-button').click();
assert.equal(await page.locator('#bottom-sheet').isVisible(),false);
assert.equal(await page.locator('#module-export-body').isVisible(),true);
assert.ok(await page.locator('#module-export-body [data-export-format="image"]').count()>0);
await page.locator('[data-module-toggle="export"]').click();
assert.equal(await page.locator('#module-export-body').isVisible(),false);
await page.screenshot({path:'stage72-ui-mobile.png',fullPage:true});
assert.deepEqual(errs,[]);
console.log('Stage72 mobile UI and panels validated; screenshot saved.');

// Desktop should paint the entire browser viewport at physically appropriate
// resolution, not a centered iPhone-sized canvas stretched to a PC window.
const desktop=await browser.newPage({viewport:{width:1440,height:900},isMobile:false,hasTouch:false,deviceScaleFactor:2});
const desktopErrors=[];desktop.on('pageerror',e=>desktopErrors.push(e.message));
await desktop.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await desktop.waitForSelector('#player-section');
await desktop.waitForTimeout(500);
async function inspectDesktop(expectedWidth,expectedHeight){
 return desktop.evaluate(([width,height])=>{
  const shell=document.querySelector('#app-shell'),canvas=document.querySelector('#fluid-canvas'),player=document.querySelector('#player-section');
  const root=shell.getBoundingClientRect(),box=canvas.getBoundingClientRect(),panel=player.getBoundingClientRect();
  const gl=canvas.getContext('webgl2');
  const maxTexture=gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE)||0;
  return {root:{x:root.x,width:root.width,height:root.height},canvas:{x:box.x,width:box.width,height:box.height,backingWidth:canvas.width,backingHeight:canvas.height},
   player:{x:panel.x,width:panel.width,right:panel.right},gpu:!!gl,maxTexture,
   desktop:matchMedia('(min-width:900px) and (pointer:fine)').matches,
   health:window.gnarlyVisualDiagnostics?.()||null,
   viewport:{width,height},scrollWidth:document.documentElement.scrollWidth};
 },[expectedWidth,expectedHeight]);
}
const desk1=await inspectDesktop(1440,900);
assert.ok(desk1.desktop,'Desktop media query should detect a full-size browser with fine pointer');
assert.ok(Math.abs(desk1.root.width-1440)<2&&desk1.root.height>=900,'PC shell must span full width AND accommodate content past the viewport: '+JSON.stringify(desk1));
assert.ok(Math.abs(desk1.canvas.width-1440)<2&&Math.abs(desk1.canvas.height-900)<2,'PC GPU canvas should cover viewport');
assert.ok(desk1.gpu,'Desktop background must retain WebGL2');
assert.ok(desk1.canvas.backingWidth>=1440&&desk1.canvas.backingHeight>=900,
 'Full-width background should retain at least viewport-sized GPU detail on a classic scene: '+JSON.stringify(desk1));
assert.ok(desk1.health?.pixelBudget<=2600000&&
 desk1.canvas.backingWidth*desk1.canvas.backingHeight<=desk1.health.pixelBudget*1.03,
 'Desktop procedural GPU must not allocate 8.3MP at idle: '+JSON.stringify(desk1));
assert.ok(desk1.player.x>=0&&desk1.player.right<=1440,'Desktop player should fit inside viewport');
assert.ok(desk1.scrollWidth<=1441,'PC layout should not cause horizontal page scrolling');
await desktop.setViewportSize({width:1920,height:1080});
await desktop.waitForFunction(()=>{
 const c=document.querySelector('#fluid-canvas'),shell=document.querySelector('#app-shell');
 const r=c.getBoundingClientRect(),root=shell.getBoundingClientRect();
 return Math.abs(r.width-1920)<2&&Math.abs(r.height-1080)<2&&
  Math.abs(root.width-1920)<2&&root.height>=1080&&
  c.width>=1800&&c.height>=1000;
},null,{timeout:15000});
const desk2=await inspectDesktop(1920,1080);
assert.ok(Math.abs(desk2.root.width-1920)<2&&desk2.root.height>=1080&&Math.abs(desk2.canvas.width-1920)<2&&Math.abs(desk2.canvas.height-1080)<2,'Viewport canvas must fill 1920 × 1080 while scrollable shell may extend beyond viewport: '+JSON.stringify(desk2));
assert.ok(desk2.canvas.backingWidth>=1800&&desk2.canvas.backingHeight>=1000,
 'Full HD frame must retain a useful viewport-scale backing buffer');
assert.ok(desk2.canvas.backingWidth*desk2.canvas.backingHeight<=desk2.health.pixelBudget*1.03,
 'Resize must keep the GPU allocation within the desktop scene budget');
assert.ok(desk2.player.x>=0&&desk2.player.right<=1920,'Desktop content should fit screen');
await desktop.screenshot({path:'stage78-ui-desktop.png',fullPage:false});

await desktop.locator('#music-toggle-button').click();
await desktop.locator('#share-button').click();
await desktop.locator('#performance-button').click();
const beforeDesktopScroll=await desktop.evaluate(()=>{
 const p=document.querySelector('#player-section').getBoundingClientRect();
 return {top:p.top+scrollY,center:p.left+p.width/2};
});
await desktop.evaluate(()=>scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'}));
await desktop.waitForTimeout(250);
const afterDesktopScroll=await desktop.evaluate(()=>{
 const p=document.querySelector('#player-section').getBoundingClientRect(),c=document.querySelector('#fluid-canvas').getBoundingClientRect();
 return {scrollY,top:p.top+scrollY,center:p.left+p.width/2,canvasTop:c.top,canvasW:c.width,canvasH:c.height,
  height:document.scrollingElement.scrollHeight};
});
assert.ok(afterDesktopScroll.scrollY>150,'Desktop document must be scrollable when drawers expand');
assert.ok(Math.abs(afterDesktopScroll.top-beforeDesktopScroll.top)<2,'Player cannot shift when desktop drawers expand');
assert.ok(Math.abs(afterDesktopScroll.center-960)<2,'Player must remain horizontally centered');
assert.ok(Math.abs(afterDesktopScroll.canvasTop)<2&&Math.abs(afterDesktopScroll.canvasW-1920)<2,
 'Desktop visual background must cover viewport during scroll: '+JSON.stringify(afterDesktopScroll));
await desktop.screenshot({path:'stage80-long-page-desktop.png',fullPage:false});

await desktop.close();
assert.deepEqual(desktopErrors,[],'No uncaught desktop rendering exceptions');

const tablet=await browser.newPage({viewport:{width:768,height:1024},isMobile:true,hasTouch:true,deviceScaleFactor:2});
await tablet.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
const tabletViewport=await tablet.locator('#app-shell').boundingBox();
assert.ok(tabletViewport.width<=768,'Mobile/tablet must retain its normal layout');
await tablet.close();

// Stage79: auto-bind pads from local song into RETRACTABLE performance module.
// A deterministic local PCM WAV avoids cross-origin catalogs in CI.
const djPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const djErrors=[];djPage.on('pageerror',err=>djErrors.push(err.message));
await djPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
const rate=8000,seconds=4,samples=rate*seconds,wav=Buffer.alloc(44+samples*2);
wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
wav.write('data',36);wav.writeUInt32LE(samples*2,40);
for(let i=0;i<samples;i++){
 const gate=(i%rate)<rate/3?1:.22;
 const value=Math.sin(2*Math.PI*(120+(i%rate)*.005)*i/rate)*gate;
 wav.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(value*22000))),44+i*2);
}
await djPage.locator('#audio-import').setInputFiles({name:'GNARLY - Local Test.wav',mimeType:'audio/wav',buffer:wav});
await djPage.locator('#module-performance [data-module-toggle="performance"]').click();
await djPage.locator('#module-performance-body [data-dj-state="ready"]').waitFor({timeout:20000});
assert.equal(await djPage.locator('#module-performance-body .dj-pad').count(),16);
assert.equal(await djPage.locator('#module-performance-body .dj-advanced:not([open])').count(),1);
assert.match(await djPage.locator('#module-performance-body #dj-song-status').innerText(),/16 trechos reais/);
assert.ok(await djPage.locator('#module-performance-body [data-dj-pad="0"]').innerText().then(x=>x.includes('0:')),'Pad labels show track-relative timestamps');
const flashed=await djPage.locator('#module-performance-body [data-dj-pad="0"]').evaluate(el=>{
 el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,composed:true,pointerType:'touch',button:0}));
 return el.classList.contains('is-hit');
});
assert.ok(flashed,'Real audio pad should flash synchronously on pointerdown');
await djPage.screenshot({path:'stage79-dj-mobile.png',fullPage:true});
assert.deepEqual(djErrors,[],'DJ must not crash Web Audio or GPU');
await djPage.close();

// Live decoder and actual app slider path: no network or copyrighted fixture.
const effectsPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const effectsErrors=[];effectsPage.on('pageerror',err=>effectsErrors.push(err.message));
await effectsPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
const longWav=Buffer.concat([wav.subarray(0,44),...Array.from({length:8},()=>wav.subarray(44))]);
longWav.writeUInt32LE(longWav.length-8,4);longWav.writeUInt32LE(longWav.length-44,40);
await effectsPage.locator('#audio-import').setInputFiles({name:'GNARLY - DSP Stress.wav',mimeType:'audio/wav',buffer:longWav});
await effectsPage.waitForFunction(()=>{const a=document.querySelector('#player-audio');return !a.paused&&a.currentTime>0},{},{timeout:20000});
const effectSource=await effectsPage.locator('#player-audio').evaluate(a=>a.currentSrc);
await effectsPage.locator('[data-module-toggle="controls"]').click();
const effects=await effectsPage.evaluate(async()=>{
 const audio=document.querySelector('#player-audio');
 const slider=(key,value,final=false)=>{
  const el=document.querySelector('#module-controls-body [data-slider="'+key+'"]');
  if(!el)throw Error('Missing slider '+key);
  el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));
  if(final)el.dispatchEvent(new Event('change',{bubbles:true}));
 };
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),out=[];
 for(const rate of [.8,1.25,2,1]){
  for(let i=0;i<24;i++){
   slider('speed',.5+(i%12)/8);slider('bass',i%2?12:0);slider('reverb',i%2?.7:0);
   await wait(5);
  }
  slider('bass',12,true);slider('reverb',.7,true);slider('speed',rate,true);
  await wait(300);
  const before=audio.currentTime;
  await wait(650);
  out.push({rate,actualRate:audio.playbackRate,advance:audio.currentTime-before,paused:audio.paused,src:audio.currentSrc,duration:audio.duration,error:audio.error?.code||0});
 }
 slider('bass',0,true);slider('reverb',0,true);slider('speed',1,true);
 return out;
});
for(const result of effects){
 assert.equal(result.error,0);assert.equal(result.paused,false);
 assert.ok(Math.abs(result.actualRate-result.rate)<.01,'Final slider rate must commit: '+JSON.stringify(result));
 assert.ok(result.advance>.1,'Decoder must keep advancing during combined effects: '+JSON.stringify(result));
 assert.equal(result.src,effectSource,'Effects must not reload the original file');
 assert.ok(Math.abs(result.duration-32)<.1,'Effects must not alter media duration');
}
assert.deepEqual(effectsErrors,[]);await effectsPage.close();
console.log('Live combined effects decoder continuity',JSON.stringify(effects.map(({src,...r})=>r)));

// Stem Player: exercise the real four-file mixer with synthetic PCM, no GPU or network.
const stemPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const stemErrors=[];stemPage.on('pageerror',err=>stemErrors.push(err.message));
await stemPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await stemPage.locator('#audio-import').setInputFiles({name:'GNARLY - Stem Test.wav',mimeType:'audio/wav',buffer:wav});
await stemPage.waitForFunction(()=>Number.isFinite(document.querySelector('#player-audio').duration)&&document.querySelector('#player-audio').duration>0);
await stemPage.locator('#player-surface-button').click();
await stemPage.locator('[data-player-surface="stem"]').click();
assert.equal(await stemPage.locator('#stem-player-device').isVisible(),true);
assert.equal(await stemPage.locator('#play-button').isVisible(),false);
assert.equal(await stemPage.locator('#stem-setup').count(),0);
assert.equal(await stemPage.locator('.stem-hardware .stem-customize summary svg').count(),1);
const compact=await stemPage.locator('.stem-hardware').boundingBox();
assert.ok(compact.width<=239,'Compact circular shell: '+compact.width);
const card=await stemPage.locator('#player-section').boundingBox();
assert.ok(card.width<=319,'Compact player card: '+card.width);
await stemPage.waitForFunction(()=>getComputedStyle(document.querySelector('#player-section')).backgroundColor==='rgb(41, 38, 36)');
const material=await stemPage.evaluate(()=>{
 const card=getComputedStyle(document.querySelector('#player-section'));
 const disc=getComputedStyle(document.querySelector('.stem-disc'));
 const opaque=color=>{const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data[3]===255};
 return {cardOpaque:opaque(card.backgroundColor),discOpaque:opaque(disc.backgroundColor),
  cardOpacity:card.opacity,discOpacity:disc.opacity,backdrop:card.backdropFilter,
  texture:getComputedStyle(document.querySelector('.stem-disc'),'::after').backgroundImage};
});
assert.equal(material.cardOpaque,true,'Outer container must remain opaque');
assert.equal(material.discOpaque,true,'Molded device must remain opaque');
assert.equal(material.cardOpacity,'1');assert.equal(material.discOpacity,'1');
assert.equal(material.backdrop,'none','No glass blur on the solid housing');
assert.match(material.texture,/stem-plastic-grain/,'Static fine polymer texture');

assert.equal(await stemPage.locator('[data-stem-rail][aria-disabled="true"]').count(),4);
// Import normally autoplays. Pause it before attaching the four sources.
if(!await stemPage.locator('#player-audio').evaluate(el=>el.paused))await stemPage.locator('#stem-center-play').click();
await stemPage.waitForFunction(()=>document.querySelector('#player-audio').paused);
await stemPage.locator('#player-audio').evaluate(el=>{el.currentTime=0});
const beforeStem=await stemPage.locator('#player-audio').evaluate(el=>el.currentSrc);
await stemPage.locator('#stems-import').setInputFiles(['vocals','drums','bass','other'].map(name=>({name:name+'.wav',mimeType:'audio/wav',buffer:name==='other'?Buffer.concat([wav.subarray(0,44),Buffer.alloc(wav.length-44)]):wav})));
await stemPage.waitForFunction(()=>document.querySelectorAll('[data-stem-rail][aria-disabled="false"]').length===4,{},{timeout:20000});
const rail=stemPage.locator('[data-stem-rail="vocal"]');
await rail.focus();await stemPage.keyboard.press('Home');
assert.equal(await rail.getAttribute('aria-valuenow'),'0');
await stemPage.keyboard.press('End');assert.equal(await rail.getAttribute('aria-valuenow'),'100');
const railBox=await rail.boundingBox();assert.ok(railBox);
await stemPage.mouse.move(railBox.x+railBox.width/2,railBox.y+2);await stemPage.mouse.down();
await stemPage.mouse.move(railBox.x+railBox.width/2,railBox.y+railBox.height*.75,{steps:8});await stemPage.mouse.up();
const dragLevel=Number(await rail.getAttribute('aria-valuenow'));assert.ok(dragLevel>=15&&dragLevel<=35,'Drag controls real stem level: '+dragLevel);
assert.equal(await stemPage.locator('[data-stem-rail="drums"]').getAttribute('aria-valuenow'),'100');
await stemPage.locator('.stem-customize summary').click();
await stemPage.locator('#stem-body-color').fill('#ce9a88');
await stemPage.locator('#stem-led-color').fill('#ee9070');
assert.equal(await stemPage.locator('#stem-player-device').evaluate(el=>el.style.getPropertyValue('--stem-body')),'#ce9a88');
assert.equal(await stemPage.locator('#stem-player-device').evaluate(el=>el.style.getPropertyValue('--stem-led')),'#ee9070');
await stemPage.locator('#stem-theme-reset').click();
assert.equal(await stemPage.locator('#stem-player-device').evaluate(el=>el.style.getPropertyValue('--stem-body')),'');
await stemPage.locator('.stem-customize summary').click();
await stemPage.locator('#stem-center-play').click();
await stemPage.waitForFunction(()=>!document.querySelector('#player-audio').paused,{},{timeout:10000});
await stemPage.waitForFunction(()=>{const signal=k=>Number(document.querySelector('[data-stem-rail="'+k+'"]').style.getPropertyValue('--signal'));return signal('drums')>.15&&signal('other')===0},{},{timeout:10000});
await stemPage.locator('#stem-center-play').click();
await stemPage.waitForFunction(()=>!document.querySelector('#stem-player-device').hasAttribute('data-meter-active'));
assert.equal(await stemPage.locator('#player-audio').evaluate(el=>el.paused),true);
assert.equal(await stemPage.locator('#player-audio').evaluate(el=>el.currentSrc),beforeStem);
await stemPage.screenshot({path:'stem-player-hardware-mobile.png',fullPage:true});
await stemPage.locator('#player-surface-button').click();await stemPage.locator('[data-player-surface="turbulent"]').click();
assert.equal(await stemPage.locator('#stem-player-device').isVisible(),false);
assert.equal(await stemPage.locator('#player-audio').evaluate(el=>el.currentSrc),beforeStem);
assert.deepEqual(stemErrors,[]);await stemPage.close();
console.log('Stem Player: real local four-source setup, accessible levels, central transport and surface switching passed');


// Stage80: open a long real DJ drawer, then scroll BELOW the original viewport.
// Backdrop stays viewport-fixed, not a clipped/solid-green shell wallpaper.
// The player's DOCUMENT position must not change as panels expand below it.
const stage80=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
const stage80Errors=[];stage80.on('pageerror',e=>stage80Errors.push(e.message));
await stage80.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await stage80.waitForSelector('#player-section');
const snapshot=()=>stage80.evaluate(()=>{
 const player=document.querySelector('#player-section').getBoundingClientRect();
 const canvas=document.querySelector('#fluid-canvas').getBoundingClientRect();
 const bg=document.querySelector('#gnarly-background').getBoundingClientRect();
 return {playerTop:player.top+scrollY,playerX:player.x,playerW:player.width,
  bgTop:bg.top,bgWidth:bg.width,bgHeight:bg.height,
  canvasTop:canvas.top,canvasHeight:canvas.height,backingWidth:document.querySelector('#fluid-canvas').width,
  pageHeight:document.scrollingElement.scrollHeight,scrollY,
  bgPosition:getComputedStyle(document.querySelector('#gnarly-background')).position,
  shellBackground:getComputedStyle(document.querySelector('#app-shell')).backgroundImage,
  bgColor:getComputedStyle(document.body).backgroundColor};
});
const beforeExpand=await snapshot();
assert.ok(Math.abs(beforeExpand.playerX+(beforeExpand.playerW/2)-195)<2,'Player should be centered before opening drawers');
await stage80.locator('#music-toggle-button').click();
await stage80.locator('#share-button').click();
await stage80.locator('#module-performance [data-module-toggle="performance"]').click();
await stage80.locator('#module-performance-body [data-dj-pad]').first().waitFor();
await stage80.waitForTimeout(400);
const expanded=await snapshot();
assert.ok(Math.abs(expanded.playerTop-beforeExpand.playerTop)<2,
 'Opening modules must NOT shift the player in document coordinates: '+JSON.stringify({beforeExpand,expanded}));
assert.ok(Math.abs(expanded.playerX+expanded.playerW/2-195)<2,'Player remains horizontally centered');
assert.ok(expanded.pageHeight>844+400,'Modules must genuinely extend scrollable document: '+JSON.stringify(expanded));
assert.equal(expanded.bgPosition,'fixed','Animated background should be independent of document scrolling');
assert.equal(expanded.shellBackground,'none','Scrollable shell must not draw a flat/solid background');
await stage80.evaluate(()=>window.scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'}));
await stage80.waitForTimeout(250);
const afterScroll=await snapshot();
assert.ok(afterScroll.scrollY>250,'Expanded content should be reachable by scrolling');
assert.ok(Math.abs(afterScroll.canvasTop)<2&&Math.abs(afterScroll.bgTop)<2,
 'Viewport shader must remain pinned to 0 when document scrolls: '+JSON.stringify(afterScroll));
assert.ok(Math.abs(afterScroll.canvasHeight-844)<2&&Math.abs(afterScroll.bgHeight-844)<2,'Shader stays fullscreen');
assert.equal(afterScroll.backingWidth,expanded.backingWidth,
 'Opening drawers and scrolling must not cause unnecessary GPU canvas reallocation');
assert.deepEqual(stage80Errors,[]);
await stage80.screenshot({path:'stage80-long-page-mobile.png',fullPage:false});
await stage80.close();

// Karaoke expansion: operates on the existing page/player and never asks for mic
// permission by simply opening the native-inspired lyric interface.
const karaokePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const karaokeErrors=[];karaokePage.on('pageerror',e=>karaokeErrors.push(e.message));
await karaokePage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await karaokePage.locator('#karaoke-expand-button').waitFor({state:'attached'});
await karaokePage.locator('#floating-lyrics').evaluate(el=>{el.hidden=false});
await karaokePage.locator('#karaoke-expand-button').click();
assert.equal(await karaokePage.locator('#karaoke-stage').isVisible(),true);
// Regression: no header/play/pause clipping after expanding stage while
// the body is scrolled or browser fullscreen is active.
const stageGeometry=await karaokePage.evaluate(()=>{
 const rect=selector=>{const {top,bottom,left,right}=document.querySelector(selector).getBoundingClientRect();return {top,bottom,left,right}};
 return {header:rect('.karaoke-stage-header'),play:rect('#karaoke-stage-play'),close:rect('#karaoke-stage-close'),reader:rect('#karaoke-reader'),footer:rect('.karaoke-stage-footer'),height:innerHeight};
});
assert.ok(stageGeometry.header.top>=0&&stageGeometry.header.bottom<stageGeometry.height/3,
 'Karaoke header must remain fully visible: '+JSON.stringify(stageGeometry));
for(const id of ['play','close','footer'])assert.ok(stageGeometry[id].top>=0&&stageGeometry[id].bottom<=stageGeometry.height,
 'Karaoke '+id+' must remain within the viewport: '+JSON.stringify(stageGeometry));
assert.ok(stageGeometry.reader.bottom>stageGeometry.reader.top+50,'Karaoke lyric reader must have positive height');
assert.equal(await karaokePage.locator('#karaoke-stage-settings-menu').isVisible(),false);
await karaokePage.locator('#karaoke-stage-settings-toggle').click();
assert.equal(await karaokePage.locator('#karaoke-stage-settings-menu').isVisible(),true);
await karaokePage.locator('#karaoke-stage-fullscreen').click();
assert.equal(await karaokePage.locator('#karaoke-stage-fullscreen').getAttribute('aria-pressed'),'true');
await karaokePage.locator('#karaoke-stage-fullscreen').click();
assert.equal(await karaokePage.locator('#karaoke-stage-fullscreen').getAttribute('aria-pressed'),'false');
assert.equal(await karaokePage.locator('#karaoke-voice-toggle').getAttribute('aria-pressed'),'false');
assert.equal(await karaokePage.locator('#karaoke-voice-record').isDisabled(),true);
assert.equal(await karaokePage.locator('audio').count(),1,'Expanded karaoke must reuse the one and only audio element');
await karaokePage.locator('#karaoke-caption-settings').click();
assert.equal(await karaokePage.locator('#karaoke-stage-font-menu').isVisible(),true);
await karaokePage.locator('[data-stage-font="neon"]').click();
assert.equal(await karaokePage.locator('#karaoke-stage').getAttribute('data-lyric-style'),'neon');
assert.equal(await karaokePage.locator('#karaoke-stage').isVisible(),true);
await karaokePage.locator('#karaoke-reader').dispatchEvent('pointerdown');
assert.equal(await karaokePage.locator('#karaoke-follow-live').isVisible(),true);
await karaokePage.locator('#karaoke-follow-live').click();
await karaokePage.locator('#karaoke-stage-settings-toggle').click();
// Microphone permission errors must be displayed INSIDE the expanded stage,
// rather than behind its overlay in GNARLY's global toast layer.
await karaokePage.evaluate(()=>{
 if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))});
});
await karaokePage.locator('#karaoke-voice-toggle').click();
await karaokePage.waitForFunction(()=>!document.getElementById('karaoke-stage-feedback').hidden);
assert.match(await karaokePage.locator('#karaoke-stage-feedback').innerText(),/microfone|permissão/i);
// Follow must ONLY scroll the lyric reader; never the whole document.
const isolatedScroll=await karaokePage.evaluate(async()=>{
 const reader=document.getElementById('karaoke-reader'),holder=document.getElementById('karaoke-reader-lines');
 const before=window.scrollY;reader.style.height='200px';reader.style.flex='0 0 200px';
 const anchor=document.createElement('div');anchor.style.height='1600px';holder.append(anchor);
 const line=document.createElement('div');line.style.height='70px';line.textContent='Verso distante';holder.append(line);
 const {KaraokeStage}=await import('./ui/karaoke-stage.js');
 const prototype=Object.create(KaraokeStage.prototype);prototype.root=document.getElementById('karaoke-stage');prototype.reducedMotion=true;
 prototype.centerActiveLine(line);
 return {documentBefore:before,documentAfter:window.scrollY,readerTop:reader.scrollTop};
});
assert.equal(isolatedScroll.documentAfter,isolatedScroll.documentBefore,'Autofollow must never scroll outer page');
assert.ok(isolatedScroll.readerTop>300,'Autofollow must scroll its own reader only: '+JSON.stringify(isolatedScroll));
await karaokePage.screenshot({path:'karaoke-expanded-web-mobile.png',fullPage:false});
await karaokePage.locator('#karaoke-stage-close').click();
assert.equal(await karaokePage.locator('#karaoke-stage').isVisible(),false);
assert.equal(await karaokePage.locator('#player-section').count(),1);
assert.deepEqual(karaokeErrors,[],'Karaoke expanded overlay must not throw runtime errors');
await karaokePage.close();

// GNARLY quick creative actions: a tap applies immediately without opening a sheet;
// sustained press opens a complete selector, without triggering a second selection.
const quick=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
const quickErrors=[];quick.on('pageerror',e=>quickErrors.push(e.message));
await quick.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await quick.locator('#theme-button').click();
assert.match(await quick.locator('.build-badge').innerText(),/CYBER NIGHT/,'Palette tap cycles immediately');
assert.equal(await quick.locator('#bottom-sheet').isVisible(),false);
const selectedTheme=await quick.locator('.build-badge').innerText();
await quick.locator('#experience-button').click();
assert.equal(await quick.locator('.build-badge').innerText(),selectedTheme,'Experience tap preserves theme');
assert.equal(await quick.evaluate(()=>localStorage.getItem('gnarly.web.experience')),'cyber-night');
assert.equal(await quick.locator('#bottom-sheet').isVisible(),false);
await quick.locator('#lyric-style-button').click();
assert.equal(await quick.locator('#app-shell').getAttribute('data-lyric-style'),'art-magazine-cutout');
assert.equal(await quick.locator('#bottom-sheet').isVisible(),false);
// Long hold no longer opens a sheet or native text-selection context menu.
await quick.locator('#lyric-style-button').dispatchEvent('pointerdown',{button:0,pointerType:'touch',pointerId:16,clientX:25,clientY:17});
await quick.waitForTimeout(540);
assert.equal(await quick.locator('#bottom-sheet').isVisible(),false,'Holding Aa must not open text-selection/callout');
assert.equal(await quick.locator('#lyric-style-button').evaluate(el=>el.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true}))),false,'Safari selection must be prevented');
await quick.locator('#lyric-style-button').dispatchEvent('pointerup',{button:0,pointerType:'touch',pointerId:16,clientX:25,clientY:17});
// Aa swipe-down now hides the compact lyrics (without deleting LRC or
// disabling karaoke). Swiping up restores them; another upward swipe opens
// the curated font catalog. The theme/experience down gestures are unchanged.
const swipeDown=async selector=>quick.locator(selector).evaluate(el=>{
 const init={bubbles:true,cancelable:true,pointerType:'touch',pointerId:20,button:0,clientX:23};
 el.dispatchEvent(new PointerEvent('pointerdown',{...init,clientY:12}));
 el.dispatchEvent(new PointerEvent('pointermove',{...init,clientY:68}));
 el.dispatchEvent(new PointerEvent('pointerup',{...init,clientY:72}));
});
const swipeUp=async selector=>quick.locator(selector).evaluate(el=>{
 const init={bubbles:true,cancelable:true,pointerType:'touch',pointerId:21,button:0,clientX:23};
 el.dispatchEvent(new PointerEvent('pointerdown',{...init,clientY:72}));
 el.dispatchEvent(new PointerEvent('pointermove',{...init,clientY:16}));
 el.dispatchEvent(new PointerEvent('pointerup',{...init,clientY:10}));
});
await swipeDown('#lyric-style-button');
assert.equal(await quick.locator('#app-shell').getAttribute('data-lyrics-visible'),'false');
assert.equal(await quick.locator('#bottom-sheet').isVisible(),false,'Hide subtitles must not open a font window');
await swipeUp('#lyric-style-button');
assert.equal(await quick.locator('#app-shell').getAttribute('data-lyrics-visible'),'true');
await swipeUp('#lyric-style-button');
assert.equal(await quick.locator('#sheet-title').innerText(),'Aa · Estilo de legenda');
await quick.locator('#close-sheet').click();
// Re-clicking the Music HEADER shortcut hides the entire drawer; the handle
// itself retains the original fold/unfold behavior.
await quick.locator('#music-toggle-button').click();
assert.equal(await quick.locator('#module-controls').isVisible(),true);
assert.equal(await quick.locator('#module-controls-body').isVisible(),true);
await quick.locator('#music-toggle-button').click();
assert.equal(await quick.locator('#module-controls').isVisible(),false);
await quick.locator('#music-toggle-button').click();
assert.equal(await quick.locator('#module-controls').isVisible(),true);
assert.equal(await quick.locator('#module-controls-body').isVisible(),true);
await swipeDown('#experience-button');
assert.match(await quick.locator('#sheet-title').innerText(),/Experiência/i);
await quick.locator('#close-sheet').click();
await swipeDown('#theme-button');
assert.match(await quick.locator('#sheet-title').innerText(),/Tema/i);
await quick.locator('#close-sheet').click();
// Palette changes must reach the GPU uniforms rather than only the button tint.
const gpuColors=async()=>quick.evaluate(()=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const p=gl.getParameter(gl.CURRENT_PROGRAM);
 if(!p)return null;
 return ['dark','body','glow'].map(k=>Array.from(gl.getUniform(p,gl.getUniformLocation(p,'u_'+k))).map(v=>Math.round(v*1000)/1000));
});
await quick.waitForTimeout(100);
const beforeColors=await gpuColors();
const beforeBadge=await quick.locator('.build-badge').innerText();
await quick.locator('#theme-button').click();
await quick.waitForFunction(before=>document.querySelector('.build-badge')?.textContent!==before,beforeBadge,{timeout:5000});
const afterBadge=await quick.locator('.build-badge').innerText();
await quick.waitForFunction(before=>{
 const gl=document.querySelector('#fluid-canvas').getContext('webgl2');
 const p=gl.getParameter(gl.CURRENT_PROGRAM);
 if(!p)return false;
 const body=gl.getUniform(p,gl.getUniformLocation(p,'u_body'));
 return body&&before[1].some((v,i)=>Math.abs(body[i]-v)>.015);
},beforeColors,{timeout:6500});
const afterColors=await gpuColors();
assert.ok(beforeColors&&afterColors,'Real shader output must expose palette uniforms');
assert.notDeepEqual(beforeColors,afterColors,'Palette '+beforeBadge+' → '+afterBadge+' must recolor the GPU wallpaper, not only CSS accents');
assert.deepEqual(quickErrors,[]);
await quick.close();

// Native-inspired automatic queue: only three principal actions and
// song rows, not a five-mode form, memory inspector or playlist tools.
const tastePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const tasteErrors=[];tastePage.on('pageerror',error=>tasteErrors.push(error.message));
await tastePage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await tastePage.locator('#omnibox-toggle').click();
await tastePage.locator('[data-omnibox-tab="queue"]').click();
assert.equal(await tastePage.locator('.native-queue').count(),1);
assert.equal(await tastePage.locator('.native-queue-action').count(),3);
for(const action of ['queue-play','queue-shuffle','smart-refresh'])
 assert.equal(await tastePage.locator('[data-command="'+action+'"]').count(),1);
assert.equal(await tastePage.locator('.smart-chip').count(),0);
assert.equal(await tastePage.locator('.smart-queue-explain').count(),0);
assert.equal(await tastePage.locator('.smart-taste-insight').count(),0);
assert.equal(await tastePage.locator('.smart-playlist-controls').count(),0);
assert.equal(await tastePage.locator('#smart-playlist-select').count(),0);
assert.match(await tastePage.locator('.native-queue-auto').innerText(),/Mix inteligente/);
assert.equal(await tastePage.locator('.native-queue-track').count(),0);
for(const command of ['queue-play','queue-shuffle','smart-refresh'])
 assert.equal(await tastePage.locator('[data-command="'+command+'"]').isDisabled(),true);
await tastePage.locator('[data-omnibox-tab="search"]').click();
// Search has used an explicit results heading since the incremental-results UI.
assert.match(await tastePage.locator('.section-head').first().innerText(),/resultados da busca/i);
await tastePage.locator('#close-sheet').click();
await tastePage.locator('#more-button').click();
assert.equal(await tastePage.locator('[data-command="go-playlists"]').count(),1,
 'Saved playlist management is tucked away in More, not lost');
await tastePage.locator('[data-command="go-playlists"]').click();
assert.match(await tastePage.locator('#sheet-title').innerText(),/Playlists/);
assert.equal(await tastePage.locator('#smart-playlist-select').count(),1);
assert.equal(await tastePage.locator('[data-command="playlist-create"]').count(),1);
assert.deepEqual(tasteErrors,[],'Automatic queue/Omnibox/Playlists must not throw');
await tastePage.close();

// GNARLY 2: manual material/color lock, independent material and experience
// must be accessible without altering the single active player or the last Aa font.
const visualPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const visualErrors=[];visualPage.on('pageerror',e=>visualErrors.push(e.message));
await visualPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
await visualPage.locator('#theme-button').click({button:'right'});
assert.equal(await visualPage.locator('[data-theme="NEON PULSE COLORS"]').count(),1);
assert.equal(await visualPage.locator('[data-theme="SUBCULTURAL ARCHIVE COLORS"]').count(),1);
await visualPage.locator('[data-theme="GNARLY 2"]').click();
assert.match(await visualPage.locator('.build-badge').innerText(),/GNARLY 2/);
assert.equal(await visualPage.locator('[data-gnarly2-lock="colors"]').count(),1);
await visualPage.locator('[data-gnarly2-lock="colors"]').click();
assert.equal(await visualPage.locator('[data-gnarly2-lock="colors"]').getAttribute('aria-pressed'),'true');
await visualPage.locator('[data-theme="NEON PULSE COLORS"]').click();
assert.match(await visualPage.locator('.build-badge').innerText(),/GNARLY 2/);
assert.equal(await visualPage.evaluate(()=>localStorage.getItem('gnarly.web.previousTheme')),'NEON PULSE COLORS');
await visualPage.locator('[data-gnarly2-material="PRISM CARMINE"]').click();
assert.equal(await visualPage.locator('[data-gnarly2-lock="material"]').getAttribute('aria-pressed'),'true');
await visualPage.locator('#close-sheet').click();
await visualPage.locator('#experience-button').click({button:'right'});
await visualPage.locator('[data-experience="gnarly-exp-vector-drift-2000"]').click();
assert.equal(await visualPage.evaluate(()=>localStorage.getItem('gnarly.web.experience')),'gnarly-exp-vector-drift-2000');
assert.match(await visualPage.locator('.build-badge').innerText(),/GNARLY 2/);
await visualPage.locator('#close-sheet').click();
await visualPage.locator('#theme-button').click({button:'right'});
await visualPage.locator('[data-command="restore-theme"]').click();
assert.match(await visualPage.locator('.build-badge').innerText(),/NEON PULSE COLORS/);
await visualPage.locator('[data-material-layer="XEROX SERPENTINE"]').click();
assert.equal(await visualPage.evaluate(()=>localStorage.getItem('gnarly.web.materialLayer')),'XEROX SERPENTINE');
assert.match(await visualPage.locator('.build-badge').innerText(),/NEON PULSE COLORS/);
await visualPage.locator('[data-material-layer="none"]').click();
assert.equal(await visualPage.evaluate(()=>localStorage.getItem('gnarly.web.materialLayer')),'none');
assert.equal(await visualPage.locator('#player-audio').count(),1);
assert.deepEqual(visualErrors,[],'New visual layers and GNARLY 2 do not throw browser runtime errors');
await visualPage.close();

// Device-size regression: artwork quality is metadata, never a request to
// shrink the approved full-screen album cover into a tiny centred thumbnail.
const bleed=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const bleedErrors=[];bleed.on('pageerror',e=>bleedErrors.push(e.message));
await bleed.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
const artworkSizes=await bleed.evaluate(()=>{
 const stage=document.getElementById('karaoke-stage-wallpaper');
 const photo=document.getElementById('photo-background');
 const player=document.getElementById('player-surface-artwork');
 for(const el of [stage,photo,player])el.dataset.artQuality='low';
 return {photo:getComputedStyle(photo).backgroundSize,
  player:getComputedStyle(player).backgroundSize,
  stage:getComputedStyle(stage).objectFit};
});
assert.equal(artworkSizes.photo,'cover');
assert.ok(artworkSizes.player.split(',').every(size=>size.trim()==='cover'),artworkSizes.player);
assert.equal(artworkSizes.stage,'cover');
assert.deepEqual(bleedErrors,[]);
await bleed.close();

// PWA offline acceptance: persist a user-imported WAV, remove the network,
// reopen the app shell, and play the SAME blob without the Render backend.
// Isolate this profile from all other UI tests.
const offlineContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const offlinePage=await offlineContext.newPage(),offlineErrors=[];
offlinePage.on('pageerror',e=>offlineErrors.push(e.message));
await offlinePage.goto('http://127.0.0.1:8765/',{waitUntil:'load'});
await offlinePage.evaluate(()=>navigator.serviceWorker?.ready);
await offlinePage.reload({waitUntil:'load'});
await offlinePage.waitForFunction(()=>!!navigator.serviceWorker?.controller,{timeout:12000});
const offlineWav=Buffer.alloc(16044);offlineWav.write('RIFF',0);offlineWav.writeUInt32LE(16036,4);
offlineWav.write('WAVE',8);offlineWav.write('fmt ',12);offlineWav.writeUInt32LE(16,16);
offlineWav.writeUInt16LE(1,20);offlineWav.writeUInt16LE(1,22);offlineWav.writeUInt32LE(8000,24);
offlineWav.writeUInt32LE(16000,28);offlineWav.writeUInt16LE(2,32);offlineWav.writeUInt16LE(16,34);
offlineWav.write('data',36);offlineWav.writeUInt32LE(16000,40);
await offlinePage.locator('#audio-import').setInputFiles({name:'airplane-test.wav',mimeType:'audio/wav',buffer:offlineWav});
await offlinePage.waitForFunction(async()=>{
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('gnarly-web-offline-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 const count=await new Promise((resolve,reject)=>{const r=db.transaction('audio').objectStore('audio').count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 db.close();return count>0;
},null,{timeout:12000});
await offlinePage.locator('#omnibox-toggle').click();
await offlinePage.locator('[data-omnibox-tab="library"]').click();
assert.match(await offlinePage.locator('#sheet-content').innerText(),/airplane-test/i);
await offlineContext.setOffline(true);
await offlinePage.reload({waitUntil:'domcontentloaded'});
await offlinePage.waitForSelector('#omnibox-toggle',{timeout:15000});
await offlinePage.locator('#omnibox-toggle').click();
await offlinePage.locator('[data-omnibox-tab="library"]').click();
await offlinePage.waitForFunction(()=>
 document.querySelector('#sheet-content')?.textContent.includes('airplane-test'),null,{timeout:9000});
assert.match(await offlinePage.locator('#sheet-content').innerText(),/✓ Áudio offline/);
await offlinePage.locator('[data-context="library"][data-action="play"]').first().click();
await offlinePage.waitForFunction(()=>{
 const a=document.getElementById('player-audio');
 return a.currentSrc.startsWith('blob:')&&a.readyState>=2;
},null,{timeout:12000});
assert.ok(await offlinePage.evaluate(()=>document.querySelector('#player-audio').currentSrc.startsWith('blob:')),
 'Offline playback must never request the Render backend');
assert.deepEqual(offlineErrors,[],'Offline shell and IndexedDB audio must not crash');
await offlineContext.close();

// iPhone micro-save: keep the playhead stationary, create a playlist
// without leaving the player, and persist the chosen canonical recording.
const savePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const saveErrors=[];savePage.on('pageerror',e=>saveErrors.push(e.message));
await savePage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
assert.equal(await savePage.locator('#quick-playlist-button').isDisabled(),true);
await savePage.locator('#omnibox-toggle').click();
await savePage.locator('#search-term').fill('https://www.youtube.com/watch?v=AAAAAAAAAAA');
await savePage.locator('#search-form button[type="submit"]').click();
await savePage.waitForFunction(()=>document.querySelector('#quick-playlist-button')?.disabled===false);
await savePage.locator('#close-sheet').click();
const beforeTimeline=await savePage.locator('#seek-slider').evaluate(el=>el.getBoundingClientRect().top);
const position=await savePage.locator('#quick-playlist-button').evaluate(el=>({
 plus:el.getBoundingClientRect().bottom,duration:document.getElementById('duration-label').getBoundingClientRect().top
}));
assert.ok(position.plus<position.duration+2,'Playlist plus belongs immediately above duration');
await savePage.locator('#quick-playlist-button').click();
assert.equal(await savePage.locator('#quick-playlist-popover').isVisible(),true);
assert.equal(await savePage.locator('#quick-playlist-button').getAttribute('aria-expanded'),'true');
await savePage.locator('#quick-playlist-name').fill('Amigos');
await savePage.locator('#quick-playlist-create button[type="submit"]').click();
assert.equal(await savePage.locator('#quick-playlist-popover').isVisible(),false);
assert.equal(await savePage.locator('#quick-playlist-button').getAttribute('aria-expanded'),'false');
const saved=await savePage.evaluate(()=>JSON.parse(localStorage.getItem('gnarly.web.playlists.v1')));
assert.equal(saved.Amigos?.length,1);
assert.equal(saved.Amigos[0].videoId,'AAAAAAAAAAA');
const afterTimeline=await savePage.locator('#seek-slider').evaluate(el=>el.getBoundingClientRect().top);
assert.ok(Math.abs(afterTimeline-beforeTimeline)<1,'Playlist popover must not move the player timeline');
assert.deepEqual(saveErrors,[],'Quick playlist picker must not trigger runtime errors');
await savePage.close();

// GNARLY iPod: the same audio element, native appearance editor,
// readable legacy local artwork and an exit path. Image import stays removed.
const ipodPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const ipodErrors=[];ipodPage.on('pageerror',e=>ipodErrors.push(e.message));
await ipodPage.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
assert.equal(await ipodPage.locator('#ipod-device').isVisible(),false);
await ipodPage.locator('#player-surface-button').click();
await ipodPage.locator('[data-player-surface="ipod"]').click();
assert.equal(await ipodPage.locator('#ipod-device').isVisible(),true);
assert.equal(await ipodPage.locator('#cover-button').isVisible(),false,'default player must not duplicate iPod screen');
const bounds=await ipodPage.evaluate(()=>{
 const caseRect=document.getElementById('ipod-device').getBoundingClientRect();
 const screen=document.querySelector('.ipod-screen').getBoundingClientRect();
 return {caseWidth:caseRect.width,caseHeight:caseRect.height,
  screenWidth:screen.width,inside:screen.left>=caseRect.left&&screen.right<=caseRect.right&&screen.bottom<caseRect.bottom};
});
assert.ok(bounds.caseWidth>250&&bounds.caseWidth<390);
assert.ok(bounds.caseHeight>bounds.caseWidth*1.45);
assert.ok(bounds.inside,'artwork should appear only inside the iPod display');
for(const id of ['ipod-menu-button','ipod-previous-button','ipod-next-button','ipod-play-button','ipod-center-button'])
 assert.equal(await ipodPage.locator('#'+id).isVisible(),true,id);
await ipodPage.locator('#ipod-menu-button').click();
assert.equal(await ipodPage.locator('[data-player-surface-action="import-ipod-skin"]').count(),0);
assert.equal(await ipodPage.locator('[data-player-surface-action="customize-ipod"]').count(),1);
await ipodPage.locator('#player-surface-menu').evaluate(el=>{el.hidden=true});
const generatedSkin=await ipodPage.evaluate(()=>{
 const canvas=document.createElement('canvas');canvas.width=800;canvas.height=800;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#d8ebd9';ctx.fillRect(0,0,800,800);
 for(let i=0;i<700;i++){
  ctx.fillStyle='rgb('+((i*23)%255)+','+((i*91)%255)+','+((i*47)%255)+')';
  ctx.fillRect((i*17)%800,(i*29)%800,27,15);
 }
 return canvas.toDataURL('image/png').split(',')[1];
});
// Seed the former storage format directly; the removed upload UI is not restored.
await ipodPage.evaluate(async base64=>{
 const {createIPodSkinStore}=await import('./ui/ipod-mode.js');
 const blob=new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'image/png'});
 await createIPodSkinStore().save(blob);
},generatedSkin);
await ipodPage.reload({waitUntil:'domcontentloaded'});
await ipodPage.waitForFunction(()=>document.querySelector('#ipod-device')?.classList.contains('has-skin'),null,{timeout:10000});
assert.equal(await ipodPage.locator('#ipod-device').isVisible(),true,'saved iPod skin and mode survive reload');
assert.ok(await ipodPage.locator('#ipod-shell-image').evaluate(el=>el.src.startsWith('blob:')));
await ipodPage.locator('#ipod-menu-button').click();
await ipodPage.locator('[data-player-surface="turbulent"]').click();
assert.equal(await ipodPage.locator('#ipod-device').isVisible(),false,'return to original Gnarly card');
assert.equal(await ipodPage.locator('#cover-button').isVisible(),true);
assert.deepEqual(ipodErrors,[],'iPod mode must not introduce JavaScript exceptions');
await ipodPage.close();

await browser.close();

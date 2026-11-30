import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {radialStemLevel,stemPlayerMarkup,normalizeStemColor,clampStemLevel,stemThemeBody} from '../ui/stem-player.js';
import {normalizePlayerSurfaceMode,renderPlayerSurfaceMenu} from '../ui/player-surface.js';
test('four directions increase volume away from center',()=>{
 const rect={left:10,top:20,width:100,height:100};
 for(const [dir,x,y] of [['north',60,20],['south',60,120],['west',10,70],['east',110,70]])assert.equal(radialStemLevel(dir,rect,x,y),1);
 for(const [dir,x,y] of [['north',60,120],['south',60,20],['west',110,70],['east',10,70]])assert.equal(radialStemLevel(dir,rect,x,y),0);
 for(const dir of ['north','south','east','west'])assert.equal(radialStemLevel(dir,rect,60,70),.5);
 assert.equal(clampStemLevel(2),1);assert.equal(clampStemLevel(-1),0);
});
test('hardware uses icons only, four disabled accessible sliders, center play',()=>{
 const html=stemPlayerMarkup();
 assert.equal((html.match(/role="slider"/g)||[]).length,4);
 assert.equal((html.match(/aria-disabled="true"/g)||[]).length,4);
 assert.match(html,/id="stem-center-play"[^>]*aria-label="Reproduzir"/);
 assert.doesNotMatch(html,/stem-setup|Preparar stems/);
 assert.match(html,/class="stem-customize"><summary aria-label="Personalizar Stem Player"/);
 assert.doesNotMatch(html,/\d+%|>Voz<|>Bateria<|>Baixo<|>Outros</);
 assert.equal(normalizePlayerSurfaceMode('stem'),'stem');
 assert.match(renderPlayerSurfaceMenu('stem'),/data-player-surface="stem" aria-checked="true"/);
});
test('safe colors and existing transport integration',()=>{
 assert.equal(normalizeStemColor('#ff897b'),'#ff897b');assert.equal(normalizeStemColor('url(https://example.com)'), '');
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/onPlay:toggleFirstPlay/);assert.match(app,/stems\.setLevel\(kind,value\)/);
 assert.match(app,/if\(mode==='stem'\)initializeStemSurface\(\)/);
 assert.match(app,/case 'open-stem-player':closeSheet\(\);applyPlayerSurfaceMode\('stem'\)/);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.equal((html.match(/<audio\b/g)||[]).length,1);
});

test('theme body matches the actual matte blend and invalid colors fall back safely',()=>{assert.equal(stemThemeBody('#000000'),'#827068');assert.equal(stemThemeBody('invalid'),'#c5a99d')});

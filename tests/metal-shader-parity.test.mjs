import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeFragment,classicFragment,marbleLiteFragment} from '../lib/metal-shader-port.js';
test('shader source preserves original three separate Metal material evaluators',()=>{
 for(const fn of ['evaluateLiquidMarble','evaluateProceduralMaterial','evaluateTexturedMarble'])
   assert.match(classicFragment,new RegExp('vec4 '+fn+'\\('));
 assert.match(classicFragment,/u_stops\[5\]/);
 assert.match(creativeFragment,/vec3 universeEval\(/);
 assert.match(creativeFragment,/universePlateMetric/);
 assert.match(creativeFragment,/if \(look == 15\)/);
 assert.ok(creativeFragment.length>18000,'CreativeUniverse evaluator is not a tiny generic material stub');
});
test('live marble specialization retains original warping and removes one octave per fBM',()=>{
 assert.match(marbleLiteFragment,/vec4 evaluateLiquidMarble\(/);
 assert.match(marbleLiteFragment,/float fbm3\(vec2 p\)\{return fbmN\(p,2\);\}/);
 assert.match(marbleLiteFragment,/float fbm4\(vec2 p\)\{return fbmN\(p,3\);\}/);
 assert.doesNotMatch(marbleLiteFragment,/evaluateProceduralMaterial|evaluateTexturedMarble/);
 assert.match(classicFragment,/float fbm3\(vec2 p\)\{return fbmN\(p,3\);\}/);
 assert.match(marbleLiteFragment,/void main\(\)/);
});

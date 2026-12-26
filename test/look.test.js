import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraGains } from '../src/core/auto.js';
import { defaultRecipe, LOOK } from '../src/core/pipeline.js';
import { recipeOf, needsPreview } from '../src/recipes.js';

test('menos verde e realces mais contidos', () => {
  assert.deepEqual(cameraGains('Canon EOS RP'), [0.975, 1.02, 0.995]);
  assert.equal(defaultRecipe().adjust.highlights, -80);
});
test('foto editada com o visual antigo é medida e gerada de novo', () => {
  const old = { ...defaultRecipe(), v: undefined, auto: { ev: 1, gains: [1, 1, 1] }, adjust: { ...defaultRecipe().adjust, highlights: -60, temp: 7 } };
  const photo = { preview: 'p', recipe: old };
  assert.equal(needsPreview(photo), true);
  const now = recipeOf(photo);
  assert.deepEqual([now.v, now.auto, now.adjust.highlights, now.adjust.temp], [LOOK, null, -80, 7]);
});
test('realce escolhido à mão é respeitado; prévia atual não é refeita', () => {
  const custom = { ...defaultRecipe(), v: undefined, adjust: { ...defaultRecipe().adjust, highlights: -20 } };
  assert.equal(recipeOf({ recipe: custom }).adjust.highlights, -20);
  assert.equal(needsPreview({ preview: 'p', recipe: { ...defaultRecipe(), auto: { ev: 0, gains: [1, 1, 1] } } }), false);
  assert.equal(needsPreview({ recipe: null }), true);
});

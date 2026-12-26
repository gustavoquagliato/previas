import test from 'node:test';
import assert from 'node:assert/strict';
import { copyRecipe, recipeOf, setBw, twinOf } from '../src/recipes.js';
import { defaultRecipe } from '../src/core/pipeline.js';

test('copiar leva ajustes, PB e grão; não leva auto, recorte nem giro', () => {
  const from = { ...defaultRecipe(true), adjust: { ...defaultRecipe().adjust, temp: 20 }, auto: { ev: 1, gains: [2, 2, 2] }, crop: { ratio: '4:5', cx: 0, cy: 0 }, angle: 5 };
  const to = { ...defaultRecipe(), auto: null, angle: -1 };
  const out = copyRecipe(from, to);
  assert.equal(out.bw, true);
  assert.equal(out.grain, true);
  assert.equal(out.adjust.temp, 20);
  assert.deepEqual([out.auto, out.crop, out.angle], [null, null, -1]);
  out.adjust.temp = 0;
  assert.equal(from.adjust.temp, 20);
});
test('PB liga o grão; voltar ao colorido desliga', () => {
  assert.deepEqual([setBw(defaultRecipe(), true).grain, setBw(defaultRecipe(true), false).grain], [true, false]);
});
test('foto sem receita usa o padrão, com auto a medir', () => {
  assert.deepEqual(recipeOf({}), { ...defaultRecipe(), auto: null });
});
test('manter as duas cria a outra versão: de PB sai a colorida', () => {
  const photo = { key: 'a|1|', work: 'w', thumb: 't', model: 'm', source: 'camera', preview: 'p', id: 'x', order: 1 };
  const fromColor = twinOf(photo, defaultRecipe());
  assert.deepEqual([fromColor.key, fromColor.recipe.bw, fromColor.preview, fromColor.id], ['a|1||pb', true, undefined, undefined]);
  const fromBw = twinOf(photo, defaultRecipe(true));
  assert.deepEqual([fromBw.key, fromBw.recipe.bw, fromBw.recipe.grain], ['a|1||cor', false, false]);
});

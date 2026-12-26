import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultRecipe, renderPixels } from '../src/core/pipeline.js';
import { haldImage, lutFromHald } from '../src/core/lut.js';

const identity = lutFromHald(haldImage(17), 17);
const black = { size: 2, data: new Float32Array(24) };
const flat = (n = 101) => ({ width: n, height: n, data: new Uint8ClampedArray(n * n * 4).fill(128) });
const at = (image, x, y) => image.data[(y * image.width + x) * 4];

test('grão começa ligado só na PB', () => {
  assert.equal(defaultRecipe(true).grain, true);
  assert.equal(defaultRecipe(false).grain, false);
});
test('padrão: realces um pouco baixos e suavidade ligada', () => {
  assert.equal(defaultRecipe().adjust.highlights, -80);
  assert.equal(defaultRecipe().soft, 12);
});
const neutral = (bw) => ({ ...defaultRecipe(bw), mix: null, adjust: { ...defaultRecipe().adjust, highlights: 0 } });
test('LUT identidade e receita neutra não mudam o centro; vinheta -10 no canto', () => {
  const image = renderPixels(flat(), neutral(), { color: identity, bw: black }, 1);
  assert.ok(Math.abs(at(image, 50, 50) - 128) <= 1);
  assert.ok(Math.abs(at(image, 0, 0) - 128 * 0.9) <= 1);
});
test('PB usa a LUT PB e vinheta -18', () => {
  const recipe = { ...neutral(true), grain: false };
  assert.equal(at(renderPixels(flat(), recipe, { color: identity, bw: black }, 1), 50, 50), 0);
  const corner = at(renderPixels(flat(), recipe, { color: black, bw: identity }, 1), 0, 0);
  assert.ok(Math.abs(corner - 128 * 0.82) <= 1);
});
test('avisa cada etapa para medir o tempo, sem mudar o resultado', () => {
  const names = [];
  const step = (name, run) => { names.push(name); return run(); };
  const recipe = defaultRecipe(true);
  const measured = renderPixels(flat(9), recipe, { color: identity, bw: identity }, 1, step);
  assert.deepEqual(names, ['lut', 'ajustes', 'suave', 'vinheta', 'grão']);
  assert.deepEqual(measured.data, renderPixels(flat(9), recipe, { color: identity, bw: identity }, 1).data);
});

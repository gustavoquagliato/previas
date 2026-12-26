import test from 'node:test';
import assert from 'node:assert/strict';
import { mixColor, mixLut } from '../src/core/mix.js';
import { defaultRecipe } from '../src/core/pipeline.js';

const mix = { red: { sat: -10, lum: -4 }, orange: { sat: -13, lum: 8 }, yellow: { sat: 0, lum: 20 } };
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const spread = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);

test('receita padrão traz a correção medida nas finais', () => {
  assert.deepEqual(defaultRecipe().mix, mix);
});
test('vermelho perde saturação e luminância', () => {
  const out = mixColor([0.8, 0.2, 0.2], mix);
  assert.ok(spread(out) < spread([0.8, 0.2, 0.2]));
  assert.ok(luma(out) < luma([0.8, 0.2, 0.2]));
});
test('laranja perde saturação e ganha luminância', () => {
  const out = mixColor([0.8, 0.5, 0.2], mix);
  assert.ok(spread(out) < spread([0.8, 0.5, 0.2]));
  assert.ok(luma(out) > luma([0.8, 0.5, 0.2]));
});
test('amarelo ganha luminância sem perder saturação', () => {
  const before = [0.7, 0.7, 0.2], out = mixColor(before, mix);
  assert.ok(luma(out) > luma(before) * 1.05);
  assert.ok(Math.abs(spread(out) - spread(before)) < 0.01);
});
test('cinza, verde e azul não mudam', () => {
  for (const color of [[0.5, 0.5, 0.5], [0.2, 0.7, 0.2], [0.2, 0.3, 0.8]])
    mixColor(color, mix).forEach((v, i) => assert.ok(Math.abs(v - color[i]) < 1e-9));
});
test('a LUT ajustada é reaproveitada e a original não muda', () => {
  const lut = { size: 2, data: Float32Array.from([0.8, 0.2, 0.2, ...Array(21).fill(0.5)]) };
  const out = mixLut(lut, mix);
  assert.equal(mixLut(lut, { ...mix }), out);
  assert.notEqual(out.data[0], lut.data[0]);
  assert.ok(Math.abs(lut.data[0] - 0.8) < 1e-6);
});

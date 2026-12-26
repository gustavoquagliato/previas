import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, applyAuto } from '../src/core/auto.js';

const flat = (rgb) => {
  const data = new Uint8ClampedArray(64 * 4).fill(255);
  for (let i = 0; i < data.length; i += 4) data.set(rgb, i);
  return { width: 8, height: 8, data };
};

test('escura clareia e clara escurece, no máximo 1 ponto', () => {
  assert.ok(measure(flat([80, 80, 80])).ev > 0);
  assert.ok(measure(flat([180, 180, 180])).ev < 0);
  assert.equal(measure(flat([5, 5, 5])).ev, 1);
  assert.equal(measure(flat([252, 252, 252])).ev, -1);
});
test('claros que já estão altos limitam o quanto clareia', () => {
  const image = flat([60, 60, 60]);
  for (let i = 0; i < 2; i++) image.data.set([225, 225, 225], i * 4 * 5);
  assert.ok(measure(image).ev >= 0 && measure(image).ev < 0.2);
});
test('branco levemente azulado é corrigido, dentro de 0.93 a 1.07', () => {
  const [r, , b] = measure(flat([150, 155, 180])).gains;
  assert.ok(b < 1 && r > 1);
  assert.ok(b >= 0.93 && r <= 1.07);
});
test('cena colorida sem branco nem cinza não muda o balanço', () => {
  for (const rgb of [[70, 120, 50], [170, 100, 60]])
    assert.deepEqual(measure(flat(rgb)).gains, [1, 1, 1]);
});
test('preta não quebra', () => {
  assert.deepEqual(measure(flat([0, 0, 0])), { ev: 1, gains: [1, 1, 1] });
});
test('applyAuto clareia', () => {
  const image = flat([80, 80, 80]);
  applyAuto(image, measure(image));
  assert.ok(image.data[0] > 80);
});

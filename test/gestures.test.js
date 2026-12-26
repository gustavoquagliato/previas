import test from 'node:test';
import assert from 'node:assert/strict';
import { pinch, pan, swipeStep, REST } from '../src/gestures.js';

const box = { width: 400, height: 300 };
const two = (d, cx = 0, cy = 0) => [{ x: cx - d / 2, y: cy }, { x: cx + d / 2, y: cy }];

test('afastar os dedos amplia, entre 1 e 6 vezes', () => {
  assert.equal(pinch(REST, two(100), two(200), box).scale, 2);
  assert.equal(pinch(REST, two(100), two(2000), box).scale, 6);
  assert.deepEqual(pinch(REST, two(100), two(10), box), REST);
});
test('o ponto entre os dedos fica no lugar', () => {
  const out = pinch(REST, two(100, 50, 20), two(200, 50, 20), box);
  assert.deepEqual([out.x, out.y], [-50, -20]);
});
test('arrastar a foto ampliada não passa da borda', () => {
  const zoomed = { scale: 2, x: 0, y: 0 };
  assert.deepEqual(pan(zoomed, 30, -10, box), { scale: 2, x: 30, y: -10 });
  assert.deepEqual(pan(zoomed, 999, -999, box), { scale: 2, x: 200, y: -150 });
  assert.deepEqual(pan(REST, 50, 50, box), REST);
});
test('arrastar de lado troca de foto', () => {
  assert.equal(swipeStep(-90, 10), 1);
  assert.equal(swipeStep(90, -10), -1);
  assert.equal(swipeStep(-30, 0), 0);
  assert.equal(swipeStep(-90, 80), 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { applySoft } from '../src/core/soft.js';

const make = (value, w = 64, h = 64) => {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(Array(3).fill(value(x, y)), (y * w + x) * 4);
  return { width: w, height: h, data };
};
const at = (image, x, y) => image.data[(y * image.width + x) * 4];

test('área lisa não muda', () => {
  const image = make(() => 140);
  applySoft(image, 100);
  assert.ok(image.data.every((v, i) => i % 4 === 3 || v === 140));
});
test('textura fina fica bem mais suave', () => {
  const image = make((x, y) => 140 + ((x + y) % 2 ? 6 : -6));
  applySoft(image, 60);
  assert.ok(Math.abs(at(image, 30, 30) - at(image, 31, 30)) < 7);
});
test('contorno forte quase não muda', () => {
  const image = make((x) => (x < 32 ? 30 : 220));
  applySoft(image, 60);
  assert.ok(Math.abs(at(image, 31, 32) - 30) <= 3 && Math.abs(at(image, 32, 32) - 220) <= 3);
});
test('suavidade zero não mexe', () => {
  const image = make((x, y) => (x * 7 + y * 3) % 256);
  const before = image.data.slice();
  applySoft(image, 0);
  assert.deepEqual(image.data, before);
});

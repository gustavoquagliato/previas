import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAdjust } from '../src/core/effects.js';
import { cameraGains } from '../src/core/auto.js';

const zero = { exposure: 0, contrast: 0, temp: 0, tint: 0, highlights: 0, shadows: 0 };
const make = (value, n = 64) => {
  const data = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.set(Array(3).fill(value(x, y)), (y * n + x) * 4);
  return { width: n, height: n, data };
};
const lower = (image, highlights = -40) => (applyAdjust(image, { ...zero, highlights }), image);
const at = (image, x, y) => image.data[(y * image.width + x) * 4];

test('realces baixam os claros e deixam os médios', () => {
  const white = at(lower(make(() => 235)), 30, 30);
  assert.ok(white < 225 && white > 210, `${white}`);
  assert.equal(at(lower(make(() => 120)), 30, 30), 120);
});
test('a renda no branco continua com detalhe', () => {
  const image = lower(make((x, y) => ((x + y) % 2 ? 240 : 224)));
  assert.ok(at(image, 31, 30) - at(image, 30, 30) >= 13);
});
test('mais claro nunca fica mais escuro que o menos claro', () => {
  let last = 0;
  for (let v = 100; v <= 255; v += 5) {
    const out = at(lower(make(() => v, 8), -100), 4, 4);
    assert.ok(out >= last, `${v} -> ${out}`);
    last = out;
  }
});
test('verde: uma vez e meia a correção anterior na RP', () => {
  assert.deepEqual(cameraGains('Canon EOS RP'), [0.9625, 1.03, 0.9925]);
});

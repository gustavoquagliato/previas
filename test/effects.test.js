import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAdjust, applyVignette, applyGrain } from '../src/core/effects.js';

const flat = (rgb, w = 16, h = 16) => {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < data.length; i += 4) data.set(rgb, i);
  return { width: w, height: h, data };
};
const zero = { exposure: 0, contrast: 0, temp: 0, tint: 0, highlights: 0, shadows: 0 };
const adjusted = (rgb, patch) => {
  const image = flat(rgb, 1, 1);
  applyAdjust(image, { ...zero, ...patch });
  return [...image.data.slice(0, 3)];
};
const linear = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };

test('ajuste zerado não muda pixels', () => {
  assert.deepEqual(adjusted([10, 128, 240], {}), [10, 128, 240]);
});
test('exposure 1 dobra a luz linear', () => {
  const [v] = adjusted([100, 100, 100], { exposure: 1 });
  assert.ok(Math.abs(linear(v) / linear(100) - 2) < 0.03);
});
test('realces não mexem no preto puro, sombras não mexem no branco puro', () => {
  for (const n of [-100, 100]) {
    assert.deepEqual(adjusted([0, 0, 0], { highlights: n }), [0, 0, 0]);
    assert.deepEqual(adjusted([255, 255, 255], { shadows: n }), [255, 255, 255]);
  }
  assert.ok(adjusted([200, 200, 200], { highlights: -100 })[0] < 200);
  assert.ok(adjusted([50, 50, 50], { shadows: 100 })[0] > 50);
});
test('contraste abre claros e escuros, temperatura esquenta', () => {
  assert.ok(adjusted([200, 200, 200], { contrast: 50 })[0] > 200);
  assert.ok(adjusted([50, 50, 50], { contrast: 50 })[0] < 50);
  const warm = adjusted([128, 128, 128], { temp: 50 });
  assert.ok(warm[0] > 128 && warm[2] < 128);
});
test('vinheta mantém o centro e escurece o canto', () => {
  const image = flat([200, 200, 200], 101, 101);
  applyVignette(image, -18);
  const at = (x, y) => image.data[(y * 101 + x) * 4];
  assert.equal(at(50, 50), 200);
  assert.ok(at(0, 0) < 175);
});
test('grão: mesma seed dá o mesmo resultado e quase não muda a média', () => {
  const a = flat([128, 128, 128], 128, 128), b = flat([128, 128, 128], 128, 128);
  applyGrain(a, 28, 30, 7);
  applyGrain(b, 28, 30, 7);
  assert.deepEqual(a.data, b.data);
  const reds = a.data.filter((_, i) => i % 4 === 0);
  assert.ok(Math.abs(reds.reduce((s, v) => s + v, 0) / reds.length - 128) < 1);
  assert.ok(reds.some((v) => v !== 128));
});
test('grão não muda preto e branco puros', () => {
  for (const v of [0, 255]) {
    const image = flat([v, v, v]);
    applyGrain(image, 28, 30, 1);
    assert.deepEqual(image.data, flat([v, v, v]).data);
  }
});

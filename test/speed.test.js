import test from 'node:test';
import assert from 'node:assert/strict';
import { applyLut, haldImage, lutFromHald } from '../src/core/lut.js';
import { applyGains, gainTables } from '../src/core/effects.js';

const noise = () => {
  const data = new Uint8ClampedArray(2000 * 4);
  for (let i = 0; i < data.length; i++) data[i] = (i * 73 + (i >> 3) * 31) % 256;
  return { width: 2000, height: 1, data };
};
const curved = () => {
  const lut = lutFromHald(haldImage(33), 33);
  for (let i = 0; i < lut.data.length; i += 3) {
    const [r, g, b] = lut.data.slice(i, i + 3);
    lut.data.set([r * r, (g + b) / 2, 1 - b * r], i);
  }
  return lut;
};

test('LUT curva: erro de no máximo 2 níveis contra a fórmula', () => {
  const image = noise();
  applyLut(image, curved());
  const src = noise().data;
  for (let i = 0; i < src.length; i += 4) {
    const [r, g, b] = [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255];
    [r * r, (g + b) / 2, 1 - b * r].forEach((v, c) =>
      assert.ok(Math.abs(image.data[i + c] - v * 255) <= 2, `pixel ${i / 4} canal ${c}`));
  }
});
test('ganhos embutidos na LUT dão o mesmo que aplicar antes', () => {
  const gains = [1.8, 1.0, 0.9];
  const two = noise(), one = noise(), lut = curved();
  applyGains(two, gains);
  applyLut(two, lut);
  applyLut(one, lut, gainTables(gains));
  assert.deepEqual(one.data, two.data);
});

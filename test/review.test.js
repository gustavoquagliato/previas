import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGains } from '../src/core/effects.js';
import { readMeta, inspect } from '../src/core/meta.js';
import { haldImage, haldDirt } from '../src/core/lut.js';

const xmpJpeg = (body) => {
  const payload = new TextEncoder().encode(`http://ns.adobe.com/xap/1.0/\0${body}`);
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload, 0xff, 0xd9]).buffer;
};
const gray = (v) => ({ width: 1, height: 1, data: new Uint8ClampedArray([v, v, v, 255]) });
const gained = (v, g) => { const image = gray(v); applyGains(image, [g, g, g]); return image.data[0]; };

test('clarear não estoura os claros; branco continua branco', () => {
  assert.ok(gained(200, 2) < gained(230, 2));
  assert.ok(gained(230, 2) < 255);
  assert.equal(gained(255, 2), 255);
  assert.equal(gained(255, 1), 255);
});
test('lê a estrela nas outras grafias de XMP', () => {
  for (const body of [`<d xmp:Rating='3'/>`, `<d xmp:Rating = "3"/>`, `<d xap:Rating="3"/>`])
    assert.equal(readMeta(xmpJpeg(body)).rating, 3, body);
});
test('inspect separa XMP ausente de estrela não reconhecida', () => {
  assert.deepEqual(inspect(new ArrayBuffer(8)), { exif: false, xmp: false, ratingText: null });
  const found = inspect(xmpJpeg('<d foo="1" Rating:x="9"/>'));
  assert.equal(found.xmp, true);
  assert.match(found.ratingText, /Rating/);
});
test('haldDirt acusa grão na exportação', () => {
  const image = haldImage(9);
  assert.ok(haldDirt(image, 9) < 0.5);
  for (let i = 0; i < image.data.length; i += 4)
    for (let c = 0; c < 3; c++) image.data[i + c] += ((i / 4) % 3 - 1) * 8;
  assert.ok(haldDirt(image, 9) > 2);
});

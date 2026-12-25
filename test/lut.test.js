import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCube, toCube, haldImage, lutFromHald, applyLut } from '../src/core/lut.js';

const sample = () => ({ width: 4, height: 1, data: new Uint8ClampedArray([
  0, 0, 0, 255, 255, 255, 255, 255, 37, 140, 201, 128, 250, 3, 99, 255]) });

test('identidade: hald → lut → aplicar não muda a imagem', () => {
  const image = sample();
  applyLut(image, lutFromHald(haldImage(33), 33));
  image.data.forEach((v, i) => assert.ok(Math.abs(v - sample().data[i]) <= 1, `byte ${i}: ${v}`));
});
test('aplica a tabela com interpolação (inversão)', () => {
  const lut = parseCube('LUT_3D_SIZE 2\n1 1 1\n0 1 1\n1 0 1\n0 0 1\n1 1 0\n0 1 0\n1 0 0\n0 0 0\n');
  const image = { width: 1, height: 1, data: new Uint8ClampedArray([51, 102, 204, 255]) };
  applyLut(image, lut);
  assert.deepEqual([...image.data], [204, 153, 51, 255]);
});
test('toCube → parseCube preserva os valores', () => {
  const lut = lutFromHald(haldImage(5), 5);
  const back = parseCube(toCube(lut));
  assert.equal(back.size, 5);
  back.data.forEach((v, i) => assert.ok(Math.abs(v - lut.data[i]) <= 1e-4));
});
test('lutFromHald lê o centro de cada bloco, imune a ruído nas bordas', () => {
  const hald = haldImage(5);
  const clean = lutFromHald(hald, 5);
  for (let y = 0; y < hald.height; y++) for (let x = 0; x < hald.width; x++)
    if (x % 8 === 0 || x % 8 === 7 || y % 8 === 0 || y % 8 === 7)
      hald.data.set([9, 9, 9], (y * hald.width + x) * 4);
  assert.deepEqual(lutFromHald(hald, 5).data, clean.data);
});
test('lutFromHald rejeita imagem redimensionada', () => {
  assert.throws(() => lutFromHald({ width: 10, height: 10, data: new Uint8ClampedArray(400) }, 33), /tamanho/);
});
test('parseCube rejeita arquivo com número errado de linhas', () => {
  assert.throws(() => parseCube('LUT_3D_SIZE 2\n0 0 0\n'), /linhas/);
});

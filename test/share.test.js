import test from 'node:test';
import assert from 'node:assert/strict';
import { fileNames, batches, markRect } from '../src/share.js';

const photo = (bw = false) => ({ recipe: { bw } });

test('nome seguro, três dígitos e sufixo PB', () => {
  assert.deepEqual(fileNames('Ana & João / 12', [photo(), photo(true)]), ['Ana & João - 12-001.jpg', 'Ana & João - 12-002-pb.jpg']);
  assert.deepEqual(fileNames(' ../: ', [{}]), ['previa-001.jpg']);
});
test('divide em lotes quando o envio recusa muitos arquivos', () => {
  const files = [1, 2, 3, 4, 5];
  assert.deepEqual(batches(files, (list) => list.length <= 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(batches(files, () => true), [files]);
  assert.deepEqual(batches([1], () => false), [[1]]);
});
test('marca d’água: 18% da largura, no canto inferior direito', () => {
  assert.deepEqual(markRect({ width: 2000, height: 1000 }, { width: 360, height: 180 }), { x: 1600, y: 780, width: 360, height: 180 });
});

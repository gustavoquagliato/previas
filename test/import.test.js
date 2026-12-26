import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, importSummary } from '../src/import.js';

const metas = [
  { model: 'Canon EOS RP', takenAt: 'x' },
  { model: 'iPhone 16 Pro', takenAt: 'x' },
  { model: null, takenAt: null },
  { model: null, takenAt: 'x' },
];

test('pela câmera, só Canon (ou sem modelo com data)', () => {
  assert.deepEqual(classify(metas, 'camera'), { accepted: [0, 3], ignored: 2 });
});
test('pelo celular entra tudo', () => {
  assert.deepEqual(classify(metas, 'phone'), { accepted: [0, 1, 2, 3], ignored: 0 });
});
test('resumo da importação', () => {
  assert.equal(importSummary({ added: 2, ignored: 0, duplicate: 0, failed: 0, full: false }), '2 fotos adicionadas.');
  assert.equal(
    importSummary({ added: 1, ignored: 2, duplicate: 1, failed: 1, full: false }),
    '1 foto adicionada. 2 ignoradas (não são da RP nem da R6 II). 1 já estava no trabalho. 1 não abriu.',
  );
  assert.equal(
    importSummary({ added: 3, ignored: 0, duplicate: 0, failed: 0, full: true }),
    '3 fotos adicionadas. O armazenamento encheu: as demais não entraram.',
  );
});

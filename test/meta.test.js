import test from 'node:test';
import assert from 'node:assert/strict';
import { readMeta, accepts } from '../src/core/meta.js';
import { fakeJpeg } from './fake-jpeg.js';

test('lê modelo e estrela como atributo e como elemento', () => {
  for (const form of ['attr', 'elem']) {
    const m = readMeta(fakeJpeg({ model: 'Canon EOS R6m2', rating: 3, form }));
    assert.equal(m.rating, 3);
    assert.equal(m.model, 'Canon EOS R6m2');
  }
});
test('lê a data de captura nos dois endians', () => {
  for (const little of [true, false])
    assert.equal(readMeta(fakeJpeg({ model: 'Canon EOS RP', takenAt: '2026:12:25 10:00:00', little })).takenAt, '2026:12:25 10:00:00');
});
test('sem EXIF ou não JPEG não quebra', () => {
  assert.deepEqual(readMeta(new ArrayBuffer(8)), { model: null, rating: 0, takenAt: null });
  assert.deepEqual(readMeta(new ArrayBuffer(0)), { model: null, rating: 0, takenAt: null });
});
test('EXIF truncado não quebra', () => {
  const buf = fakeJpeg({ model: 'Canon EOS RP', rating: 1 }).slice(0, 24);
  assert.equal(readMeta(buf).model, null);
});
test('aceita as duas Canon mesmo sem estrela: o Camera Connect não a envia', () => {
  assert.equal(accepts({ model: 'Canon EOS RP', rating: 0 }), true);
  assert.equal(accepts({ model: 'Canon EOS R6m2', rating: 0 }), true);
  assert.equal(accepts({ model: 'iPhone 16 Pro', rating: 5 }), false);
  // O JPEG do Camera Connect pode vir sem modelo, mas com a data de captura.
  assert.equal(accepts({ model: null, rating: 0, takenAt: '2026:12:19 13:06:34' }), true);
  assert.equal(accepts({ model: null, rating: 0, takenAt: null }), false);
});

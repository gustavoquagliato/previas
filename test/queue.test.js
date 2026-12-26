import test from 'node:test';
import assert from 'node:assert/strict';
import { runQueue } from '../src/queue.js';
import { LOOK } from '../src/core/pipeline.js';

const photos = [{ id: 1 }, { id: 2, preview: 'p', recipe: { v: LOOK } }, { id: 3 }, { id: 4 }];

test('pula o que já tem prévia, uma por vez, e uma falha não para a fila', async () => {
  const seen = [], progress = [];
  let busy = 0, max = 0;
  const result = await runQueue(photos, async (photo) => {
    max = Math.max(max, ++busy);
    await new Promise((r) => setTimeout(r, 1));
    busy--;
    if (photo.id === 3) throw new Error('quebrou');
    seen.push(photo.id);
  }, (n, total) => progress.push(`${n}/${total}`));
  assert.deepEqual(seen, [1, 4]);
  assert.equal(max, 1);
  assert.deepEqual(progress, ['1/3', '2/3', '3/3']);
  assert.equal(result.done, 2);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].error.message, 'quebrou');
});

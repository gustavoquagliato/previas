import test from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../src/core/cache.js';
import { createRenderer } from '../src/render.js';
import { toCube } from '../src/core/lut.js';

test('a foto reduzida é reaproveitada, e só as últimas ficam guardadas', () => {
  const cache = createCache(2);
  let made = 0;
  const get = (key) => cache(key, () => `${key}${++made}`);
  assert.deepEqual([get('a'), get('a'), get('b'), get('c'), get('a')], ['a1', 'a1', 'b2', 'c3', 'a4']);
});
test('só as prévias de tela pedem para reaproveitar; mudar o corte muda a chave', async () => {
  const cube = toCube({ size: 2, data: new Float32Array(24) });
  const sent = [];
  const spawn = () => ({
    terminate() {},
    postMessage(message) {
      sent.push(message);
      setTimeout(() => this.onmessage({ data: { id: message.id, blob: 'ok' } }), 0);
    },
  });
  const renderer = await createRenderer({ getLuts: async () => ({ color: cube, bw: cube }) }, { spawn });
  const photo = { id: 'x', work: 'w', order: 1 };
  const recipe = { adjust: {}, crop: null, angle: 0 };
  await renderer.render(photo, { recipe, maxSide: 640 });
  await renderer.render(photo, { recipe: { ...recipe, adjust: { temp: 9 } }, maxSide: 640 });
  await renderer.render(photo, { recipe: { ...recipe, angle: 2 }, maxSide: 640 });
  await renderer.render(photo, { recipe });
  assert.equal(sent[0].cacheKey, sent[1].cacheKey);
  assert.notEqual(sent[0].cacheKey, sent[2].cacheKey);
  assert.equal(sent[3].cacheKey, null);
  renderer.close();
});

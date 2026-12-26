import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, reconnecting } from '../src/store.js';
import { createRenderer, savePreview } from '../src/render.js';
import { latest } from '../src/latest.js';
import { keepAwake } from '../src/queue.js';
import { importFiles, importSummary } from '../src/import.js';
import { toCube } from '../src/core/lut.js';
import { defaultRecipe } from '../src/core/pipeline.js';

function memory({ fail = () => null } = {}) {
  const data = { jobs: new Map(), photos: new Map(), luts: new Map() };
  const wait = () => new Promise((r) => setTimeout(r, 1));
  return {
    get: async (store, id) => (await wait(), structuredClone(data[store].get(id))),
    list: async (store) => structuredClone([...data[store].values()]),
    delete: async (store, id) => void data[store].delete(id),
    put: async (store, value) => {
      const error = fail(store, value);
      if (error) throw Object.assign(new Error('x'), { name: error });
      await wait();
      data[store].set(value.id, structuredClone(value));
    },
  };
}
const setup = async (backend = memory()) => {
  const store = createStore(backend);
  const job = await store.createJob('A');
  const { photo } = await store.addPhoto(job.id, { key: 'a', work: 'w', thumb: 't', recipe: null });
  const read = async () => (await store.listPhotos(job.id))[0];
  return { store, job, photo, read };
};
const thumb = async () => 'mini';

test('1: a fila não sobrescreve uma edição feita depois que ela começou', async () => {
  const { store, photo, read } = await setup();
  const renderer = { render: async (p, { recipe }) => ({ blob: recipe.bw ? 'pb' : 'cor', auto: null }) };
  await store.updatePhoto(photo.id, { recipe: { ...defaultRecipe(), bw: true }, preview: 'pb' });
  await savePreview(store, renderer, photo, { thumb });
  assert.deepEqual([(await read()).preview, (await read()).recipe.bw], ['pb', true]);
});
test('1: edição durante a renderização deixa a foto pendente, com a edição', async () => {
  const { store, photo, read } = await setup();
  const renderer = { render: async () => (await store.updatePhoto(photo.id, { recipe: { ...defaultRecipe(), bw: true } }), { blob: 'velha', auto: null }) };
  await savePreview(store, renderer, photo, { thumb });
  assert.deepEqual([(await read()).preview, (await read()).recipe.bw], [undefined, true]);
});
test('1: duas gravações ao mesmo tempo não se apagam', async () => {
  const { store, photo, read } = await setup();
  await Promise.all([store.updatePhoto(photo.id, { a: 1 }), store.updatePhoto(photo.id, { b: 2 })]);
  assert.deepEqual([(await read()).a, (await read()).b], [1, 2]);
});
test('2: só a navegação mais recente continua válida', () => {
  const begin = latest();
  const first = begin();
  assert.equal(first(), true);
  const second = begin();
  assert.deepEqual([first(), second()], [false, true]);
});
test('4: avisa quando não dá para manter a tela acesa, e solta a trava', async () => {
  const doc = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  let warned = 0, released = 0;
  const onUnavailable = () => warned++;
  await keepAwake(async () => 1, { doc, wakeLock: { request: async () => { throw new Error('não'); } }, onUnavailable });
  assert.equal(warned, 1);
  assert.equal(await keepAwake(async () => 2, { doc, wakeLock: { request: async () => ({ release: async () => released++ }) }, onUnavailable }), 2);
  assert.deepEqual([warned, released], [1, 1]);
});
test('5: armazenamento cheio ao editar avisa em português', async () => {
  let full = false;
  const { store, photo } = await setup(memory({ fail: () => full && 'QuotaExceededError' }));
  full = true;
  await assert.rejects(store.updatePhoto(photo.id, { a: 1 }), /armazenamento encheu/);
});
test('5: erro no meio da importação mantém a contagem do que entrou', async () => {
  let puts = 0;
  const { store, job } = await setup(memory({ fail: (name) => name === 'photos' && ++puts > 2 && 'UnknownError' }));
  const file = (name) => ({ name, size: 1, slice: () => ({ arrayBuffer: async () => new ArrayBuffer(8) }) });
  const report = await importFiles(store, job.id, [file('1'), file('2'), file('3')], 'phone', () => {}, async () => ({ work: 'w', thumb: 't' }));
  assert.equal(report.added, 1);
  assert.match(importSummary(report), /^1 foto adicionada\. Parou por um erro: x$/);
});
test('5: conexão perdida com o banco é reaberta', async () => {
  let opened = 0;
  const run = reconnecting(async () => ++opened, async (db) => {
    if (db === 1) throw Object.assign(new Error('caiu'), { name: 'InvalidStateError' });
    return db;
  });
  assert.equal(await run(), 2);
});
test('6: worker que não responde é trocado e a fila segue', async () => {
  const cube = toCube({ size: 2, data: new Float32Array(24) });
  const workers = [];
  const spawn = () => {
    const worker = {
      terminated: false,
      terminate() { this.terminated = true; },
      postMessage(message) {
        this.message = message;
        if (workers.length > 1) setTimeout(() => this.onmessage({ data: { id: message.id, blob: 'ok' } }), 1);
      },
    };
    workers.push(worker);
    return worker;
  };
  const renderer = await createRenderer({ getLuts: async () => ({ color: cube, bw: cube }) }, { spawn, timeout: 20 });
  await assert.rejects(renderer.render({ work: 'w', order: 1 }), /demorou/);
  assert.equal((await renderer.render({ work: 'w', order: 2 })).blob, 'ok');
  assert.deepEqual([workers.length, workers[0].terminated, Boolean(workers[1].message.luts)], [2, true, true]);
});

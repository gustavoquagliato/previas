import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, photoKey } from '../src/store.js';

function memory({ full = () => false } = {}) {
  const data = { jobs: new Map(), photos: new Map(), luts: new Map() };
  return {
    get: async (store, id) => data[store].get(id),
    list: async (store) => [...data[store].values()],
    delete: async (store, id) => void data[store].delete(id),
    put: async (store, value) => {
      if (full(store, value)) throw Object.assign(new Error('cheio'), { name: 'QuotaExceededError' });
      data[store].set(value.id, structuredClone(value));
    },
  };
}
const open = (backend = memory()) => {
  let clock = 0, n = 0;
  return createStore(backend, { now: () => ++clock, uid: () => `id${++n}` });
};
const photo = (key) => ({ key, work: 'w', thumb: 't', recipe: null });

test('chave repetida não duplica no mesmo trabalho', async () => {
  const store = open();
  const a = await store.createJob('A'), b = await store.createJob('B');
  assert.equal((await store.addPhoto(a.id, photo('x'))).added, true);
  assert.deepEqual(await store.addPhoto(a.id, photo('x')), { added: false, reason: 'duplicate' });
  assert.equal((await store.addPhoto(b.id, photo('x'))).added, true);
  assert.equal((await store.listPhotos(a.id)).length, 1);
});
test('excluir trabalho apaga só as suas fotos', async () => {
  const store = open();
  const a = await store.createJob('A'), b = await store.createJob('B');
  await store.addPhoto(a.id, photo('x'));
  await store.addPhoto(b.id, photo('y'));
  await store.deleteJob(a.id);
  assert.deepEqual((await store.listJobs()).map((j) => j.name), ['B']);
  assert.equal((await store.listPhotos(a.id)).length, 0);
  assert.equal((await store.listPhotos(b.id)).length, 1);
});
test('trabalhos do mais recente; fotos na ordem de entrada', async () => {
  const store = open();
  const a = await store.createJob('A');
  await store.createJob('B');
  assert.deepEqual((await store.listJobs()).map((j) => j.name), ['B', 'A']);
  await store.addPhoto(a.id, photo('1'));
  await store.addPhoto(a.id, photo('2'));
  assert.deepEqual((await store.listPhotos(a.id)).map((p) => p.key), ['1', '2']);
});
test('renomear e finalizar', async () => {
  const store = open();
  const a = await store.createJob('  A  ');
  assert.equal(a.name, 'A');
  assert.equal(a.state, 'aberto');
  await store.renameJob(a.id, 'Ana');
  await store.finishJob(a.id);
  assert.deepEqual((await store.listJobs()).map((j) => [j.name, j.state]), [['Ana', 'finalizado']]);
});
test('editar e excluir fotos', async () => {
  const store = open();
  const a = await store.createJob('A');
  const { photo: p } = await store.addPhoto(a.id, photo('x'));
  await store.updatePhoto(p.id, { recipe: { bw: true } });
  assert.deepEqual((await store.listPhotos(a.id))[0].recipe, { bw: true });
  await store.deletePhotos([p.id]);
  assert.equal((await store.listPhotos(a.id)).length, 0);
});
test('armazenamento cheio avisa e mantém o que existia', async () => {
  const store = open(memory({ full: (name, value) => name === 'photos' && value.key === 'b' }));
  const a = await store.createJob('A');
  await store.addPhoto(a.id, photo('a'));
  assert.deepEqual(await store.addPhoto(a.id, photo('b')), { added: false, reason: 'full' });
  assert.deepEqual((await store.listPhotos(a.id)).map((p) => p.key), ['a']);
});
test('guarda as duas LUTs', async () => {
  const store = open();
  assert.deepEqual(await store.getLuts(), {});
  await store.setLut('color', 'c');
  await store.setLut('bw', 'p');
  assert.deepEqual(await store.getLuts(), { color: 'c', bw: 'p' });
});
test('chave da foto: nome, tamanho e data', () => {
  assert.equal(photoKey({ name: 'IMG_1.JPG', size: 10 }, { takenAt: '2026:12:25 10:00:00' }), 'IMG_1.JPG|10|2026:12:25 10:00:00');
  assert.equal(photoKey({ name: 'a.png', size: 5 }, { takenAt: null }), 'a.png|5|');
});
test('fora de https, o id continua sendo criado', async () => {
  const original = crypto.randomUUID;
  crypto.randomUUID = undefined;
  try {
    const store = createStore(memory());
    const a = await store.createJob('A'), b = await store.createJob('B');
    assert.ok(a.id && b.id && a.id !== b.id);
  } finally {
    crypto.randomUUID = original;
  }
});

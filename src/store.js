// Trabalhos, fotos e LUTs. O armazenamento fica atrás de {get, put, delete, list},
// para os testes usarem um em memória.
export const photoKey = (file, meta) => `${file.name}|${file.size}|${meta.takenAt ?? ''}`;

const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function createStore(backend, { now = Date.now, uid = newId } = {}) {
  const listPhotos = async (jobId) =>
    (await backend.list('photos')).filter((p) => p.jobId === jobId).sort((a, b) => a.order - b.order);
  // Uma gravação por vez: ler e gravar em paralelo apagaria a mudança do outro.
  let last = Promise.resolve();
  const patch = (store, id, change) => {
    const write = async () => {
      const current = await backend.get(store, id);
      if (!current) return;
      try {
        await backend.put(store, { ...current, ...change });
      } catch (error) {
        if (error.name !== 'QuotaExceededError') throw error;
        throw Object.assign(new Error('O armazenamento encheu.'), { name: error.name });
      }
    };
    const result = last.then(write);
    last = result.catch(() => {});
    return result;
  };
  let order = 0;

  return {
    listPhotos,
    getPhoto: (id) => backend.get('photos', id),
    async createJob(name) {
      const job = { id: uid(), name: name.trim(), createdAt: now(), state: 'aberto' };
      await backend.put('jobs', job);
      return job;
    },
    renameJob: (id, name) => patch('jobs', id, { name: name.trim() }),
    finishJob: (id) => patch('jobs', id, { state: 'finalizado' }),
    async deleteJob(id) {
      for (const photo of await listPhotos(id)) await backend.delete('photos', photo.id);
      await backend.delete('jobs', id);
    },
    listJobs: async () => (await backend.list('jobs')).sort((a, b) => b.createdAt - a.createdAt),
    async addPhoto(jobId, data) {
      const photos = await listPhotos(jobId);
      if (photos.some((p) => p.key === data.key)) return { added: false, reason: 'duplicate' };
      order = Math.max(order, ...photos.map((p) => p.order)) + 1;
      const photo = { ...data, id: uid(), jobId, order };
      try {
        await backend.put('photos', photo);
      } catch (error) {
        if (error.name === 'QuotaExceededError') return { added: false, reason: 'full' };
        throw error;
      }
      return { added: true, photo };
    },
    updatePhoto: (id, change) => patch('photos', id, change),
    async deletePhotos(ids) {
      for (const id of ids) await backend.delete('photos', id);
    },
    setLut: (kind, text) => backend.put('luts', { id: kind, text }),
    getLuts: async () => Object.fromEntries((await backend.list('luts')).map((l) => [l.id, l.text])),
  };
}

// O iOS pode derrubar a conexão em segundo plano: reabre e tenta mais uma vez.
export function reconnecting(open, action) {
  let db = null;
  const connect = () => (db ??= open().catch((error) => {
    db = null;
    throw error;
  }));
  return async (...args) => {
    try {
      return await action(await connect(), ...args);
    } catch (error) {
      if (!['InvalidStateError', 'UnknownError', 'TransactionInactiveError'].includes(error?.name)) throw error;
      db = null;
      return action(await connect(), ...args);
    }
  };
}

export function indexedBackend(name = 'previas') {
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      for (const store of ['jobs', 'photos', 'luts']) request.result.createObjectStore(store, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const run = reconnecting(open, (db, store, mode, action) => new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = action(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request.result);
    // Sem espaço, o erro chega aqui, no fim da transação.
    transaction.onabort = () => reject(transaction.error ?? request.error);
  }));
  return {
    get: (store, id) => run(store, 'readonly', (s) => s.get(id)),
    list: (store) => run(store, 'readonly', (s) => s.getAll()),
    put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
    delete: (store, id) => run(store, 'readwrite', (s) => s.delete(id)),
  };
}

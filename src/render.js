// Conversa com o worker: uma foto entra, o JPEG editado sai.
import { parseCube } from './core/lut.js';
import { needsPreview, recipeOf } from './recipes.js';

const spawnWorker = () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });

export async function createRenderer(store, { spawn = spawnWorker, timeout = 60000 } = {}) {
  const saved = await store.getLuts();
  const luts = { color: parseCube(saved.color), bw: parseCube(saved.bw) };
  const waiting = new Map();
  let worker = null, next = 0, sent = false;

  // Worker parado ou morto: falha o que esperava e o próximo pedido cria outro.
  const drop = (message) => {
    worker?.terminate();
    worker = null;
    sent = false;
    for (const { reject, timer } of waiting.values()) {
      clearTimeout(timer);
      reject(new Error(message));
    }
    waiting.clear();
  };
  const start = () => {
    worker = spawn();
    worker.onmessage = ({ data }) => {
      const entry = waiting.get(data.id);
      if (!entry) return;
      waiting.delete(data.id);
      clearTimeout(entry.timer);
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data);
    };
    worker.onerror = (event) => drop(event.message || 'O processamento parou.');
  };

  return {
    render(photo, { recipe = recipeOf(photo), maxSide = 2048, raw = false } = {}) {
      const id = ++next;
      const model = photo.model ?? (photo.source === 'phone' ? 'phone' : null);
      return new Promise((resolve, reject) => {
        if (!worker) start();
        waiting.set(id, { resolve, reject, timer: setTimeout(() => drop('O processamento demorou demais.'), timeout) });
        // Na tela, o que muda é a edição: o worker reaproveita a foto já reduzida.
        const cacheKey = maxSide <= 1024 ? JSON.stringify([photo.id, maxSide, recipe.crop, recipe.angle]) : null;
        worker.postMessage({ id, blob: photo.work, recipe, maxSide, raw, model, cacheKey, seed: photo.order, luts: sent ? undefined : luts });
        sent = true;
      });
    },
    close: () => drop('Cancelado.'),
  };
}

export async function thumbOf(blob, side = 360) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  canvas.width = canvas.height = 1;
  return result;
}

// Renderiza em tamanho final e guarda a prévia. Lê a foto de novo, antes e
// depois: uma edição feita nesse meio-tempo nunca é sobrescrita.
export async function savePreview(store, renderer, { id }, { thumb = thumbOf } = {}) {
  const photo = await store.getPhoto(id);
  if (!photo || !needsPreview(photo)) return;
  const recipe = recipeOf(photo);
  const { blob, auto } = await renderer.render(photo, { recipe });
  const previewThumb = await thumb(blob);
  const now = await store.getPhoto(id);
  if (!now || JSON.stringify(recipeOf(now)) !== JSON.stringify(recipe)) return;
  await store.updatePhoto(id, { preview: blob, previewThumb, recipe: { ...recipe, auto } });
}

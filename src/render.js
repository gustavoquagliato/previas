// Conversa com o worker: uma foto entra, o JPEG editado sai.
import { parseCube } from './core/lut.js';
import { recipeOf } from './recipes.js';

export async function createRenderer(store) {
  const saved = await store.getLuts();
  const luts = { color: parseCube(saved.color), bw: parseCube(saved.bw) };
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let next = 0, sent = false;
  worker.onmessage = ({ data }) => {
    const { resolve, reject } = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error) reject(new Error(data.error));
    else resolve(data);
  };
  worker.onerror = (event) => {
    for (const { reject } of waiting.values()) reject(new Error(event.message || 'O processamento parou.'));
    waiting.clear();
  };

  return {
    render(photo, { recipe = recipeOf(photo), maxSide = 2048, raw = false } = {}) {
      const id = ++next;
      const model = photo.model ?? (photo.source === 'phone' ? 'phone' : null);
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, blob: photo.work, recipe, maxSide, raw, model, seed: photo.order, luts: sent ? undefined : luts });
        sent = true;
      });
    },
    close: () => worker.terminate(),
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

// Renderiza em tamanho final e guarda a prévia, a miniatura e a receita com o auto medido.
export async function savePreview(store, renderer, photo) {
  const recipe = recipeOf(photo);
  const { blob, auto } = await renderer.render(photo, { recipe });
  await store.updatePhoto(photo.id, { preview: blob, previewThumb: await thumbOf(blob), recipe: { ...recipe, auto } });
}

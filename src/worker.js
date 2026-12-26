// Renderiza uma foto fora da interface.
// Recebe {id, blob, recipe, luts, maxSide, seed, model, raw, cacheKey}; recipe.auto null = medir agora.
// luts pode ir só uma vez; raw devolve o recorte sem edição (para comparar).
// Responde {id, blob, auto, times, size} ou {id, error}. times em milissegundos.
import { cropRect, outputSize } from './core/geometry.js';
import { measureFor } from './core/auto.js';
import { renderPixels } from './core/pipeline.js';
import { createCache } from './core/cache.js';

// Um só canvas para todas as fotos: o Safari limita a memória de canvas.
const canvas = new OffscreenCanvas(1, 1);
let savedLuts = null;
const reducedCache = createCache(2); // tamanho ao arrastar e tamanho ao soltar

// Abre a foto, aplica giro e recorte e devolve os pixels no tamanho pedido.
async function reduce(blob, recipe, maxSide, lap) {
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  lap('abrir');
  try {
    const rect = cropRect(bitmap.width, bitmap.height, recipe.crop, recipe.angle);
    const size = outputSize(rect, maxSide);
    canvas.width = size.width; // redefinir o tamanho também limpa o estado
    canvas.height = size.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Sem memória para o canvas.');
    context.imageSmoothingQuality = 'high';
    context.scale(size.width / rect.width, size.height / rect.height);
    context.translate(bitmap.width / 2 - rect.x, bitmap.height / 2 - rect.y);
    context.rotate((recipe.angle * Math.PI) / 180);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    const image = context.getImageData(0, 0, size.width, size.height);
    lap('reduzir');
    return { image, size: `${bitmap.width}×${bitmap.height}` };
  } finally {
    bitmap.close();
  }
}

async function render({ blob, recipe, luts, maxSide = 2048, seed = 1, model = null, raw = false, cacheKey = null }) {
  if (luts) savedLuts = luts;
  const times = {};
  let mark = performance.now();
  const lap = (name) => {
    const now = performance.now();
    times[name] = (times[name] ?? 0) + now - mark;
    mark = now;
  };
  const make = () => reduce(blob, recipe, maxSide, lap);
  const source = await (cacheKey ? reducedCache(cacheKey, make) : make());
  // As etapas alteram os pixels: trabalha numa cópia do que está guardado.
  const { width, height } = source.image;
  const image = cacheKey ? new ImageData(source.image.data.slice(), width, height) : source.image;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Sem memória para o canvas.');
  let auto = recipe.auto;
  if (!raw) {
    auto ??= measureFor(image, model);
    lap('medir');
    renderPixels(image, { ...recipe, auto }, savedLuts, seed, (name, run) => {
      run();
      lap(name);
    });
  }
  context.putImageData(image, 0, 0);
  const result = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  lap('salvar');
  return { auto, blob: result, times, size: source.size };
}

self.addEventListener('message', async ({ data }) => {
  try {
    self.postMessage({ id: data.id, ...(await render(data)) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error.message ?? error) });
  }
});

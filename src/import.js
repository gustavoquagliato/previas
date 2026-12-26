// Entrada de fotos: filtra, reduz para a cópia de trabalho e guarda.
import { accepts, readMeta } from './core/meta.js';
import { outputSize } from './core/geometry.js';
import { photoKey } from './store.js';

const WORK = 3072;
const THUMB = 360;

export function classify(metas, source) {
  const accepted = metas.map((_, i) => i).filter((i) => source === 'phone' || accepts(metas[i]));
  return { accepted, ignored: metas.length - accepted.length };
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function importSummary({ added, ignored, duplicate, failed, full, error }) {
  return [
    `${count(added, 'foto adicionada', 'fotos adicionadas')}.`,
    ignored && `${count(ignored, 'ignorada', 'ignoradas')} (não são da RP nem da R6 II).`,
    duplicate && `${count(duplicate, 'já estava', 'já estavam')} no trabalho.`,
    failed && `${count(failed, 'não abriu', 'não abriram')}.`,
    full && 'O armazenamento encheu: as demais não entraram.',
    error && `Parou por um erro: ${error}`,
  ].filter(Boolean).join(' ');
}

async function shrink(bitmap, maxSide, quality) {
  const size = outputSize(bitmap, maxSide);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  canvas.width = canvas.height = 1; // devolve a memória ao Safari
  return blob;
}

async function prepare(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return { work: await shrink(bitmap, WORK, 0.95), thumb: await shrink(bitmap, THUMB, 0.8) };
  } finally {
    bitmap.close();
  }
}

// Uma foto por vez, para não estourar a memória.
export async function importFiles(store, jobId, files, source, onProgress = () => {}, decode = prepare) {
  const metas = [];
  for (const file of files) metas.push(readMeta(await file.slice(0, 262144).arrayBuffer()));
  const { accepted, ignored } = classify(metas, source);
  const report = { added: 0, ignored, duplicate: 0, failed: 0, full: false };
  const known = new Set((await store.listPhotos(jobId)).map((p) => p.key));
  try {
    for (const [done, i] of accepted.entries()) {
      onProgress(done + 1, accepted.length);
      const key = photoKey(files[i], metas[i]);
      if (known.has(key)) {
        report.duplicate++;
        continue;
      }
      let copies;
      try {
        copies = await decode(files[i]);
      } catch {
        report.failed++;
        continue;
      }
      const result = await store.addPhoto(jobId, { key, model: metas[i].model, source, ...copies, recipe: null });
      if (result.added) {
        report.added++;
        known.add(key);
      } else if (result.reason === 'full') {
        report.full = true;
        break;
      } else report.duplicate++;
    }
  } catch (error) {
    report.error = error.message;
  }
  return report;
}

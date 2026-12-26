import { needsPreview } from './recipes.js';

// Gera as prévias que faltam, uma foto por vez. Retomar é só chamar de novo.
export async function runQueue(photos, renderOne, onProgress = () => {}) {
  const pending = photos.filter(needsPreview);
  const result = { done: 0, failed: [] };
  for (const [i, photo] of pending.entries()) {
    onProgress(i + 1, pending.length);
    try {
      await renderOne(photo);
      result.done++;
    } catch (error) {
      result.failed.push({ photo, error });
    }
  }
  return result;
}

// Mantém a tela acesa durante o trabalho; o iOS solta a trava ao sair do app.
export async function keepAwake(work, { doc = document, wakeLock = navigator.wakeLock, onUnavailable = () => {} } = {}) {
  let lock = null;
  const request = async () => {
    if (doc.visibilityState !== 'visible') return;
    lock = (await wakeLock?.request('screen').catch(() => null)) ?? null;
    if (!lock) onUnavailable();
  };
  doc.addEventListener('visibilitychange', request);
  await request();
  try {
    return await work();
  } finally {
    doc.removeEventListener('visibilitychange', request);
    await lock?.release().catch(() => {});
  }
}

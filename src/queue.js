// Gera as prévias que faltam, uma foto por vez. Retomar é só chamar de novo.
export async function runQueue(photos, renderOne, onProgress = () => {}) {
  const pending = photos.filter((p) => !p.preview);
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
export async function keepAwake(work) {
  let lock = null;
  const request = async () => {
    if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen').catch(() => null);
  };
  document.addEventListener('visibilitychange', request);
  await request();
  try {
    return await work();
  } finally {
    document.removeEventListener('visibilitychange', request);
    await lock?.release().catch(() => {});
  }
}

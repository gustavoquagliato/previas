// Entrega: nomes dos arquivos, marca d'água e lotes para o compartilhamento.
export function fileNames(jobName, photos) {
  const safe = jobName.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/^[\s.-]+|[\s.-]+$/g, '') || 'previa';
  return photos.map((p, i) => `${safe}-${String(i + 1).padStart(3, '0')}${p.recipe?.bw ? '-pb' : ''}.jpg`);
}

export function batches(files, canShare) {
  const result = [];
  let current = [];
  for (const file of files) {
    if (current.length && !canShare([...current, file])) {
      result.push(current);
      current = [];
    }
    current.push(file);
  }
  if (current.length) result.push(current);
  return result;
}

// Margem de 2% da largura.
export function markRect(photo, mark) {
  const width = Math.round(photo.width * 0.18);
  const height = Math.round((width * mark.height) / mark.width);
  const margin = Math.round(photo.width * 0.02);
  return { x: photo.width - width - margin, y: photo.height - height - margin, width, height };
}

async function stamp(blob, mark) {
  const photo = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(photo.width, photo.height);
  const context = canvas.getContext('2d');
  context.drawImage(photo, 0, 0);
  const at = markRect(photo, mark);
  context.drawImage(mark, at.x, at.y, at.width, at.height);
  photo.close();
  const result = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  canvas.width = canvas.height = 1;
  return result;
}

export async function buildFiles(jobName, photos, watermark) {
  const names = fileNames(jobName, photos);
  const mark = watermark ? await createImageBitmap(watermark) : null;
  const files = [];
  for (const [i, photo] of photos.entries()) {
    const blob = mark ? await stamp(photo.preview, mark) : photo.preview;
    files.push(new File([blob], names[i], { type: 'image/jpeg' }));
  }
  mark?.close();
  return files;
}

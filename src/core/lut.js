// LUT 3D: ler/gravar .cube, gerar a imagem de teste (HALD) e aplicar nos pixels.
// lut.data tem size³×3 valores de 0 a 1, com o vermelho variando mais rápido.
const CELL = 8;

const columns = (size) => Math.ceil(Math.sqrt(size ** 3));

export function haldImage(size = 33) {
  const cols = columns(size);
  const width = cols * CELL;
  const height = Math.ceil(size ** 3 / cols) * CELL;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const level = (n) => Math.round((n * 255) / (size - 1));
  for (let i = 0; i < size ** 3; i++) {
    const rgb = [level(i % size), level(Math.floor(i / size) % size), level(Math.floor(i / size ** 2))];
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const px = ((Math.floor(i / cols) * CELL + y) * width + (i % cols) * CELL + x) * 4;
        data.set(rgb, px);
      }
  }
  return { width, height, data };
}

export function lutFromHald(image, size = 33) {
  const cols = columns(size);
  if (image.width !== cols * CELL || image.height !== Math.ceil(size ** 3 / cols) * CELL)
    throw new Error(`A imagem mudou de tamanho: exporte no tamanho original (${cols * CELL} px de largura).`);
  const data = new Float32Array(size ** 3 * 3);
  for (let i = 0; i < size ** 3; i++) {
    const sum = [0, 0, 0];
    for (let y = 2; y < 6; y++)
      for (let x = 2; x < 6; x++) {
        const px = ((Math.floor(i / cols) * CELL + y) * image.width + (i % cols) * CELL + x) * 4;
        for (let c = 0; c < 3; c++) sum[c] += image.data[px + c];
      }
    for (let c = 0; c < 3; c++) data[i * 3 + c] = sum[c] / 16 / 255;
  }
  return { size, data };
}

// Quanto a exportação sujou os blocos (grão, textura, nitidez), em níveis de 0 a 255.
export function haldDirt(image, size = 33) {
  const cols = columns(size);
  let total = 0;
  for (let i = 0; i < size ** 3; i++) {
    const values = [], all = [];
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const px = ((Math.floor(i / cols) * CELL + y) * image.width + (i % cols) * CELL + x) * 4;
        const v = (image.data[px] + image.data[px + 1] + image.data[px + 2]) / 3;
        all.push(v);
        if (x >= 2 && x < 6 && y >= 2 && y < 6) values.push(v);
      }
    const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
    const centre = mean(values);
    total += mean(values.map((v) => Math.abs(v - centre))) + Math.abs(centre - mean(all));
  }
  return total / size ** 3;
}

export function toCube({ size, data }) {
  const lines = [`LUT_3D_SIZE ${size}`];
  for (let i = 0; i < data.length; i += 3)
    lines.push(`${data[i].toFixed(6)} ${data[i + 1].toFixed(6)} ${data[i + 2].toFixed(6)}`);
  return lines.join('\n') + '\n';
}

export function parseCube(text) {
  let size = 0;
  const values = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('LUT_3D_SIZE')) size = Number(line.split(/\s+/)[1]);
    else if (/^[-+.\d]/.test(line)) values.push(...line.split(/\s+/).map(Number));
  }
  if (size < 2) throw new Error('Arquivo sem LUT_3D_SIZE: não é um .cube 3D.');
  if (values.length !== size ** 3 * 3 || values.some(Number.isNaN))
    throw new Error(`O .cube deveria ter ${size ** 3} linhas de cor.`);
  return { size, data: Float32Array.from(values) };
}

export function applyLut(image, { size, data }) {
  const px = image.data;
  // Posição na tabela de cada um dos 256 níveis: índice de baixo e fração.
  const low = new Int32Array(256);
  const frac = new Float32Array(256);
  for (let v = 0; v < 256; v++) {
    const at = (v / 255) * (size - 1);
    low[v] = Math.min(Math.floor(at), size - 2);
    frac[v] = at - low[v];
  }
  const dr = 3, dg = size * 3, db = size * size * 3;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const base = low[r] * dr + low[g] * dg + low[b] * db;
    const fr = frac[r], fg = frac[g], fb = frac[b];
    for (let c = 0; c < 3; c++) {
      const o = base + c;
      const c00 = data[o] + (data[o + dr] - data[o]) * fr;
      const c10 = data[o + dg] + (data[o + dg + dr] - data[o + dg]) * fr;
      const c01 = data[o + db] + (data[o + db + dr] - data[o + db]) * fr;
      const c11 = data[o + db + dg] + (data[o + db + dg + dr] - data[o + db + dg]) * fr;
      const c0 = c00 + (c10 - c00) * fg;
      const c1 = c01 + (c11 - c01) * fg;
      px[i + c] = (c0 + (c1 - c0) * fb) * 255;
    }
  }
}

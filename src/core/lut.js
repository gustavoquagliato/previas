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

// A tabela em inteiros (nível × 256), calculada uma vez por LUT.
const fixed = new WeakMap();

function toFixed(lut) {
  let table = fixed.get(lut);
  if (!table) {
    table = Uint16Array.from(lut.data, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65280));
    fixed.set(lut, table);
  }
  return table;
}

// Interpolação tetraédrica em inteiros: rápida o bastante para o Safari do iPhone.
// curves (opcional) são três tabelas de 256 níveis aplicadas antes, sem passada extra.
export function applyLut(image, lut, curves) {
  const { size } = lut;
  const table = toFixed(lut);
  const px = image.data;
  const step = [3, size * 3, size * size * 3];
  // Para cada canal e nível de entrada: posição na tabela e fração de 0 a 256.
  const offset = [], fraction = [];
  for (let c = 0; c < 3; c++) {
    offset[c] = new Int32Array(256);
    fraction[c] = new Int32Array(256);
    for (let v = 0; v < 256; v++) {
      const at = ((curves ? curves[c][v] : v) / 255) * (size - 1);
      const low = Math.min(Math.floor(at), size - 2);
      offset[c][v] = low * step[c];
      fraction[c][v] = Math.round((at - low) * 256);
    }
  }
  const [or, og, ob] = offset, [fr, fg, fb] = fraction;
  const [dr, dg, db] = step;
  const far = dr + dg + db;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const base = or[r] + og[g] + ob[b];
    const x = fr[r], y = fg[g], z = fb[b];
    // Ordena as frações para escolher o tetraedro.
    let first, second, a, m, n;
    if (x >= y) {
      if (y >= z) { a = x; m = y; n = z; first = dr; second = dr + dg; }
      else if (x >= z) { a = x; m = z; n = y; first = dr; second = dr + db; }
      else { a = z; m = x; n = y; first = db; second = db + dr; }
    } else if (x >= z) { a = y; m = x; n = z; first = dg; second = dg + dr; }
    else if (y >= z) { a = y; m = z; n = x; first = dg; second = dg + db; }
    else { a = z; m = y; n = x; first = db; second = db + dg; }
    const w0 = 256 - a, w1 = a - m, w2 = m - n;
    const p1 = base + first, p2 = base + second, p3 = base + far;
    px[i] = (table[base] * w0 + table[p1] * w1 + table[p2] * w2 + table[p3] * n + 32768) >> 16;
    px[i + 1] = (table[base + 1] * w0 + table[p1 + 1] * w1 + table[p2 + 1] * w2 + table[p3 + 1] * n + 32768) >> 16;
    px[i + 2] = (table[base + 2] * w0 + table[p1 + 2] * w1 + table[p2 + 2] * w2 + table[p3 + 2] * n + 32768) >> 16;
  }
}

// Ajustes manuais, vinheta e grão. Todas as funções alteram o próprio buffer.
import { wideBlur, lumaOf } from './blur.js';

export const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const luma = (px, i) => (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;

// Ao clarear, os claros são comprimidos a partir deste ponto em vez de estourar.
const KNEE = 0.4;

function gainCurve(x, gain) {
  const y = x * gain;
  if (gain <= 1 || y <= KNEE) return Math.min(1, y);
  const t = (y - KNEE) / (gain - KNEE);
  const slope = (gain - KNEE) / (1 - KNEE);
  return KNEE + ((1 - KNEE) * slope * t) / (1 + (slope - 1) * t);
}

// Multiplica cada canal em luz linear.
export function gainTables(gains) {
  return gains.map((gain) =>
    Uint8ClampedArray.from({ length: 256 }, (_, v) => toSrgb(gainCurve(toLinear(v / 255), gain)) * 255));
}

export function applyGains(image, gains) {
  const [r, g, b] = gainTables(gains);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = r[px[i]];
    px[i + 1] = g[px[i + 1]];
    px[i + 2] = b[px[i + 2]];
  }
}

// Realces: comprime os claros olhando a vizinhança, para a renda e o véu
// manterem o detalhe em vez de virarem uma mancha chapada.
const HIGHLIGHT_FROM = 140;

function applyHighlights(image, amount) {
  const { width, height, data } = image;
  const luma = lumaOf(image);
  const around = wideBlur(luma, width, height, Math.max(1, Math.round(Math.max(width, height) / 120)));
  const strength = (amount / 100) * 0.45;
  for (let i = 0; i < luma.length; i++) {
    const over = 0.3 * luma[i] + 0.7 * around[i] - HIGHLIGHT_FROM;
    if (over <= 0) continue;
    const delta = (strength * over * over) / (255 - HIGHLIGHT_FROM);
    data[i * 4] += delta;
    data[i * 4 + 1] += delta;
    data[i * 4 + 2] += delta;
  }
}

export function applyAdjust(image, { exposure, contrast, temp, tint, highlights, shadows }) {
  if (exposure || temp || tint) {
    const e = 2 ** exposure, t = (temp / 100) * 0.15, m = (tint / 100) * 0.15;
    applyGains(image, [e * (1 + t), e * (1 - m), e * (1 - t)]);
  }
  if (highlights) applyHighlights(image, highlights);
  if (!contrast && !shadows) return;
  const px = image.data;
  const k = contrast / 100;
  for (let i = 0; i < px.length; i += 4) {
    const l = luma(px, i);
    const lift = 0.2 * (shadows / 100) * (1 - l) * (1 - l);
    for (let c = 0; c < 3; c++) {
      const v = px[i + c] / 255;
      px[i + c] = (v + k * (v * v * (3 - 2 * v) - v) + lift) * 255;
    }
  }
}

export function applyVignette(image, amount, midpoint = 50, feather = 70) {
  const { width, height, data } = image;
  const cx = (width - 1) / 2, cy = (height - 1) / 2;
  const corner2 = cx * cx + cy * cy || 1;
  const start = (midpoint - feather / 2) / 100, end = (midpoint + feather / 2) / 100;
  // Fator por distância ao quadrado, em inteiros (× 65536): sem raiz por pixel.
  const STEPS = 4096;
  const factor = Int32Array.from({ length: STEPS + 1 }, (_, i) =>
    Math.round((1 + (amount / 100) * smoothstep(start, end, Math.sqrt(i / STEPS))) * 65536));
  const scale = STEPS / corner2;
  const columns = Float64Array.from({ length: width }, (_, x) => (x - cx) ** 2 * scale);
  for (let y = 0, i = 0; y < height; y++) {
    const row = (y - cy) ** 2 * scale;
    for (let x = 0; x < width; x++, i += 4) {
      const f = factor[(columns[x] + row + 0.5) | 0];
      data[i] = (data[i] * f + 32768) >> 16;
      data[i + 1] = (data[i + 1] * f + 32768) >> 16;
      data[i + 2] = (data[i + 2] * f + 32768) >> 16;
    }
  }
}

// Número repetível de 0 a 1 para uma célula do grão.
function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function applyGrain(image, amount = 28, size = 30, seed = 1) {
  const { width, height, data } = image;
  const cell = Math.max(1, ((1 + (size / 100) * 2) * Math.max(width, height)) / 2048);
  const sigma = (amount / 100) * 0.12 * 255;
  for (let y = 0; y < height; y++) {
    const gy = Math.floor(y / cell);
    for (let x = 0; x < width; x++) {
      const gx = Math.floor(x / cell);
      // Soma de três uniformes: aproximação de ruído normal com desvio 1.
      const noise = (hash(gx, gy, seed) + hash(gx, gy, seed + 101) + hash(gx, gy, seed + 202) - 1.5) * 2;
      const i = (y * width + x) * 4;
      const l = luma(data, i);
      const delta = noise * sigma * 4 * l * (1 - l);
      data[i] += delta;
      data[i + 1] += delta;
      data[i + 2] += delta;
    }
  }
}

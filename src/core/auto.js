// Correção automática por foto: exposição pela mediana, sem estourar os claros,
// e balanço de branco só pelos tons quase neutros (branco, cinza, parede).
// Valores ajustados em 26/12/2026 contra 6 versões finais do Gustavo.
import { toLinear, applyGains } from './effects.js';

const TARGET = 0.43; // mediana de luminância (sRGB) que se quer
const CEILING = 220 / 255; // até onde o 95º percentil pode subir
const STRENGTH = 0.5; // quanto da dominante medida é corrigida
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function measure(image) {
  const px = image.data;
  const histogram = new Uint32Array(256);
  const sum = [0, 0, 0];
  let neutrals = 0;
  let samples = 0;
  // Um pixel a cada cinco basta.
  for (let i = 0; i < px.length; i += 20) {
    samples++;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    histogram[Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)]++;
    const max = Math.max(r, g, b);
    if (max < 90 || max > 240 || max - Math.min(r, g, b) > 0.22 * max) continue;
    sum[0] += toLinear(r / 255);
    sum[1] += toLinear(g / 255);
    sum[2] += toLinear(b / 255);
    neutrals++;
  }
  const percentile = (q) => {
    let level = 0;
    for (let seen = 0; level < 255; level++) {
      seen += histogram[level];
      if (seen >= samples * q) break;
    }
    return level;
  };
  const ratio = (target, level) => Math.log2(toLinear(target) / toLinear(Math.max(level, 1) / 255));
  const room = Math.max(0, ratio(CEILING, percentile(0.95)));
  const ev = Math.min(clamp(ratio(TARGET, percentile(0.5)), -1, 1), room);
  const mean = (sum[0] + sum[1] + sum[2]) / 3;
  const enough = neutrals > samples / 50;
  const gains = sum.map((s) => (enough ? clamp(1 + STRENGTH * (mean / s - 1), 0.93, 1.07) : 1));
  return { ev, gains };
}

// Desvio de cor de cada câmera em relação às finais do Gustavo: menos magenta e
// um pouco mais frio. A RP pede mais; a R6 Mark II, metade (ainda não testada).
const CAMERA = { 'Canon EOS RP': [0.9625, 1.03, 0.9925], 'Canon EOS R6m2': [0.98125, 1.015, 0.99625] };

export function cameraGains(model) {
  // Sem modelo: JPEG do Camera Connect que chegou sem essa informação.
  return CAMERA[model ?? 'Canon EOS RP'] ?? [1, 1, 1];
}

export function measureFor(image, model) {
  const { ev, gains } = measure(image);
  const camera = cameraGains(model);
  return { ev, gains: gains.map((g, i) => g * camera[i]) };
}

export function applyAuto(image, { ev, gains }) {
  applyGains(image, gains.map((g) => g * 2 ** ev));
}

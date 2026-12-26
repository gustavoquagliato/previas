// Correção automática por foto: exposição pela mediana e branco pelo cinza médio.
import { toLinear, applyGains } from './effects.js';

const TARGET = 0.45; // mediana de luminância (sRGB) que se quer
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function measure(image) {
  const px = image.data;
  const histogram = new Uint32Array(256);
  const sum = [0, 0, 0];
  let grays = 0;
  let samples = 0;
  // Um pixel a cada cinco basta para a mediana e o cinza médio.
  for (let i = 0; i < px.length; i += 20) {
    samples++;
    const l = Math.round(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
    histogram[l]++;
    if (l < 26 || l > 229) continue;
    for (let c = 0; c < 3; c++) sum[c] += toLinear(px[i + c] / 255);
    grays++;
  }
  let median = 0;
  for (let seen = 0; median < 255; median++) {
    seen += histogram[median];
    if (seen * 2 >= samples) break;
  }
  const ev = median ? clamp(Math.log2(toLinear(TARGET) / toLinear(median / 255)), -1, 1) : 1;
  const mean = (sum[0] + sum[1] + sum[2]) / 3;
  const gains = sum.map((s) => (grays && s ? clamp(1 + 0.5 * (mean / s - 1), 0.9, 1.1) : 1));
  return { ev, gains };
}

export function applyAuto(image, { ev, gains }) {
  applyGains(image, gains.map((g) => g * 2 ** ev));
}

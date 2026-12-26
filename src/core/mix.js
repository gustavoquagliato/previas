// Correção por faixa de cor, sobre o preset que já está na LUT: cobre o que
// ainda difere das finais (o JPEG da câmera parte de cores diferentes do RAW).
// É aplicada na LUT uma única vez, então não custa tempo por foto.

// Peso de cada faixa: 1 no seu matiz, caindo a zero nos vizinhos (30°).
const HUES = { red: 0, orange: 30, yellow: 60 };
const weight = (hue, center) => Math.max(0, 1 - Math.abs(((hue - center + 540) % 360) - 180) / 30);

export function mixColor([r, g, b], mix) {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (!delta) return [r, g, b];
  const sector = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  const hue = (sector * 60 + 360) % 360;
  let sat = 0;
  let lum = 0;
  for (const [name, center] of Object.entries(HUES)) {
    const w = weight(hue, center);
    sat += (w * (mix[name]?.sat ?? 0)) / 100;
    lum += (w * (mix[name]?.lum ?? 0)) / 100;
  }
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Cores quase cinza mudam pouco de luminância.
  const gain = 1 + 0.5 * lum * Math.min(1, (2 * delta) / max);
  return [r, g, b].map((v) => Math.min(1, Math.max(0, (y + (v - y) * (1 + sat)) * gain)));
}

const cache = new WeakMap();

export function mixLut(lut, mix) {
  if (!mix) return lut;
  const key = JSON.stringify(mix);
  const hit = cache.get(lut);
  if (hit?.key === key) return hit.lut;
  const data = new Float32Array(lut.data.length);
  for (let i = 0; i < data.length; i += 3)
    data.set(mixColor([lut.data[i], lut.data[i + 1], lut.data[i + 2]], mix), i);
  const out = { size: lut.size, data };
  cache.set(lut, { key, lut: out });
  return out;
}

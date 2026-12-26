// Suavidade: faz o papel de textura e claridade negativas do Lightroom.
// Reduz a diferença pequena de cada pixel para a vizinhança (poro, textura) e
// deixa as diferenças grandes (olhos, cílios, contornos) quase intactas.
import { boxBlur, wideBlur, lumaOf } from './blur.js';

// Quanto tirar para cada diferença de -255 a 255.
const curve = (strength, limit) =>
  Float32Array.from({ length: 511 }, (_, i) => -strength * (i - 255) * Math.exp(-(((i - 255) / limit) ** 2)));

export function applySoft(image, amount) {
  if (!amount) return;
  const { width, height, data } = image;
  const long = Math.max(width, height);
  const luma = lumaOf(image);
  const near = boxBlur(luma, width, height, Math.max(1, Math.round(long / 700)));
  const wide = wideBlur(luma, width, height, Math.max(2, Math.round(long / 90)));
  const texture = curve((amount / 100) * 0.9, 24);
  const clarity = curve((amount / 100) * 0.35, 40);
  for (let i = 0; i < luma.length; i++) {
    const delta = texture[(luma[i] - near[i] + 255.5) | 0] + clarity[(luma[i] - wide[i] + 255.5) | 0];
    data[i * 4] += delta;
    data[i * 4 + 1] += delta;
    data[i * 4 + 2] += delta;
  }
}

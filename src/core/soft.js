// Suavidade: faz o papel de textura e claridade negativas do Lightroom.
// Reduz a diferença pequena de cada pixel para a vizinhança (poro, textura) e
// deixa as diferenças grandes (olhos, cílios, contornos) quase intactas.

// Média numa janela quadrada, por somas corridas (custo independe do raio).
function boxBlur(source, width, height, radius) {
  const half = new Float32Array(source.length);
  const out = new Float32Array(source.length);
  const pass = (from, to, count, length, stride, step) => {
    for (let line = 0; line < count; line++) {
      const start = line * stride;
      const read = (k) => from[start + Math.min(length - 1, Math.max(0, k)) * step];
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += read(k);
      for (let k = 0; k < length; k++) {
        to[start + k * step] = sum / (2 * radius + 1);
        sum += read(k + radius + 1) - read(k - radius);
      }
    }
  };
  pass(source, half, height, width, width, 1);
  pass(half, out, width, height, 1, width);
  return out;
}

// Quanto tirar para cada diferença de -255 a 255.
const curve = (strength, limit) =>
  Float32Array.from({ length: 511 }, (_, i) => -strength * (i - 255) * Math.exp(-(((i - 255) / limit) ** 2)));

export function applySoft(image, amount) {
  if (!amount) return;
  const { width, height, data } = image;
  const long = Math.max(width, height);
  const luma = new Float32Array(width * height);
  for (let i = 0; i < luma.length; i++)
    luma[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
  const near = boxBlur(luma, width, height, Math.max(1, Math.round(long / 700)));
  const wide = boxBlur(luma, width, height, Math.max(2, Math.round(long / 90)));
  const texture = curve((amount / 100) * 0.9, 24);
  const clarity = curve((amount / 100) * 0.35, 40);
  for (let i = 0; i < luma.length; i++) {
    const delta = texture[(luma[i] - near[i] + 255.5) | 0] + clarity[(luma[i] - wide[i] + 255.5) | 0];
    data[i * 4] += delta;
    data[i * 4 + 1] += delta;
    data[i * 4 + 2] += delta;
  }
}

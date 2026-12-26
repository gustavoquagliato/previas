// Médias de vizinhança sobre um canal (Float32Array de largura × altura).

// Janela quadrada por somas corridas: o custo não depende do raio.
export function boxBlur(source, width, height, radius) {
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

// Raio grande: calcula numa cópia 4× menor e amplia (16× menos trabalho).
export function wideBlur(source, width, height, radius) {
  const F = 4;
  if (radius < F * 2 || width < F * 2 || height < F * 2) return boxBlur(source, width, height, radius);
  const w = Math.ceil(width / F), h = Math.ceil(height / F);
  const small = new Float32Array(w * h);
  const count = new Uint8Array(w * h);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = Math.floor(y / F) * w + Math.floor(x / F);
      small[i] += source[y * width + x];
      count[i]++;
    }
  for (let i = 0; i < small.length; i++) small[i] /= count[i];
  const blurred = boxBlur(small, w, h, Math.round(radius / F));
  const out = new Float32Array(source.length);
  const axis = (n, size) => Array.from({ length: n }, (_, i) => {
    const at = Math.min(size - 1, Math.max(0, (i + 0.5) / F - 0.5));
    const low = Math.min(size - 2, Math.floor(at));
    return [low, at - low];
  });
  const xs = axis(width, w), ys = axis(height, h);
  for (let y = 0; y < height; y++) {
    const [y0, fy] = ys[y];
    for (let x = 0; x < width; x++) {
      const [x0, fx] = xs[x];
      const i = y0 * w + x0;
      const top = blurred[i] + (blurred[i + 1] - blurred[i]) * fx;
      const bottom = blurred[i + w] + (blurred[i + w + 1] - blurred[i + w]) * fx;
      out[y * width + x] = top + (bottom - top) * fy;
    }
  }
  return out;
}

export function lumaOf({ width, height, data }) {
  const luma = new Float32Array(width * height);
  for (let i = 0; i < luma.length; i++)
    luma[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
  return luma;
}

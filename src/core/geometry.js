// Recorte e endireitamento. O retângulo sai nas coordenadas da foto já girada
// em torno do centro, sempre sem cantos vazios.
const RATIOS = { '4:5': 4 / 5, '9:16': 9 / 16 };
const clamp = (v, limit) => Math.min(limit, Math.max(-limit, v));

export function cropRect(w, h, crop, angle = 0) {
  const t = (angle * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t), as = Math.abs(s);
  const ratio = crop ? RATIOS[crop.ratio] : w / h;
  const width = Math.min(w / (c + as / ratio), h / (as + c / ratio));
  const height = width / ratio;
  const dx = crop ? (crop.cx - 0.5) * w : 0;
  const dy = crop ? (crop.cy - 0.5) * h : 0;
  const u = clamp(dx * c + dy * s, Math.max(0, (w - width * c - height * as) / 2));
  const v = clamp(-dx * s + dy * c, Math.max(0, (h - width * as - height * c) / 2));
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    x: round(w / 2 + u * c - v * s - width / 2),
    y: round(h / 2 + u * s + v * c - height / 2),
    width: round(width),
    height: round(height),
  };
}

export function outputSize(rect, max = 2048) {
  const scale = Math.min(1, max / Math.max(rect.width, rect.height));
  return { width: Math.round(rect.width * scale), height: Math.round(rect.height * scale) };
}

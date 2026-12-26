// Contas do zoom e do arrasto. Posições relativas ao centro da área da foto.
export const REST = { scale: 1, x: 0, y: 0 };
const MAX = 6;

const clamp = (v, limit) => Math.min(limit, Math.max(-limit, v)) || 0;
const middle = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const spread = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

const inside = ({ scale, x, y }, box) => ({
  scale,
  x: clamp(x, (box.width * (scale - 1)) / 2),
  y: clamp(y, (box.height * (scale - 1)) / 2),
});

export const pan = (view, dx, dy, box) => inside({ scale: view.scale, x: view.x + dx, y: view.y + dy }, box);

// O ponto que estava entre os dedos continua entre eles.
export function pinch(view, from, to, box) {
  const scale = Math.min(MAX, Math.max(1, (view.scale * spread(to)) / spread(from)));
  const a = middle(from), b = middle(to);
  const ratio = scale / view.scale;
  return inside({ scale, x: b.x - (a.x - view.x) * ratio, y: b.y - (a.y - view.y) * ratio }, box);
}

// 1 = próxima, -1 = anterior, 0 = não foi um arrasto de lado.
export const swipeStep = (dx, dy) => (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) ? -Math.sign(dx) : 0);

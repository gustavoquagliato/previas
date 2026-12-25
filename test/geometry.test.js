import test from 'node:test';
import assert from 'node:assert/strict';
import { cropRect, outputSize } from '../src/core/geometry.js';

const crop = (ratio, cx = 0.5, cy = 0.5) => ({ ratio, cx, cy });
const inside = (rect, w, h, angle) => {
  const t = (angle * Math.PI) / 180;
  for (const x of [rect.x, rect.x + rect.width]) for (const y of [rect.y, rect.y + rect.height]) {
    const dx = x - w / 2, dy = y - h / 2;
    assert.ok(Math.abs(dx * Math.cos(t) + dy * Math.sin(t)) <= w / 2 + 0.01, 'canto vazio em x');
    assert.ok(Math.abs(-dx * Math.sin(t) + dy * Math.cos(t)) <= h / 2 + 0.01, 'canto vazio em y');
  }
};

test('sem recorte nem giro devolve a foto inteira', () => {
  assert.deepEqual(cropRect(3000, 2000, null, 0), { x: 0, y: 0, width: 3000, height: 2000 });
});
test('4:5 numa foto deitada', () => {
  assert.deepEqual(cropRect(3000, 2000, crop('4:5'), 0), { x: 700, y: 0, width: 1600, height: 2000 });
});
test('centro fora da borda é trazido para dentro', () => {
  assert.equal(cropRect(3000, 2000, crop('4:5', 1, 0.5), 0).x, 1400);
});
test('com giro nenhum canto fica vazio', () => {
  for (const angle of [5, -10])
    for (const c of [null, crop('4:5', 0, 0), crop('9:16', 1, 1)])
      inside(cropRect(3000, 2000, c, angle), 3000, 2000, angle);
});
test('outputSize reduz mas nunca amplia', () => {
  assert.deepEqual(outputSize({ width: 3072, height: 2048 }), { width: 2048, height: 1365 });
  assert.deepEqual(outputSize({ width: 800, height: 600 }), { width: 800, height: 600 });
});

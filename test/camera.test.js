import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, measureFor, cameraGains } from '../src/core/auto.js';

const gray = { width: 8, height: 8, data: new Uint8ClampedArray(256).fill(128) };

test('RP perde magenta e esfria um pouco', () => {
  const [r, g, b] = cameraGains('Canon EOS RP');
  assert.ok(g > 1 && r < b && b < g);
});
test('R6 Mark II recebe metade da correção', () => {
  const rp = cameraGains('Canon EOS RP'), r6 = cameraGains('Canon EOS R6m2');
  rp.forEach((v, i) => assert.ok(Math.abs(r6[i] - 1 - (v - 1) / 2) < 0.003));
});
test('JPEG sem modelo é tratado como RP; iPhone não muda', () => {
  assert.deepEqual(cameraGains(null), cameraGains('Canon EOS RP'));
  assert.deepEqual(cameraGains('iPhone 16 Pro'), [1, 1, 1]);
});
test('measureFor junta a correção da câmera à medida da foto', () => {
  const plain = measure(gray), rp = measureFor(gray, 'Canon EOS RP');
  assert.equal(rp.ev, plain.ev);
  rp.gains.forEach((v, i) => assert.ok(Math.abs(v - plain.gains[i] * cameraGains('Canon EOS RP')[i]) < 1e-9));
});
test('foto do celular sem modelo não recebe a correção da Canon', () => {
  assert.deepEqual(cameraGains('phone'), [1, 1, 1]);
});

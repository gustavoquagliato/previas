import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { cacheName } from '../tools/sw-version.mjs';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('o app sem internet guarda todos os arquivos que usa, e só eles', () => {
  const listed = JSON.parse(read('sw.js').match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const source = readdirSync(new URL('src', root), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
  const app = ['./', 'index.html', 'app.css', 'manifest.json', 'icons/icon-180.png', 'icons/icon-512.png', ...source];
  assert.deepEqual([...listed].sort(), app.sort());
  for (const file of listed.slice(1)) assert.ok(existsSync(new URL(file, root)), file);
});
test('manifesto aponta para ícones que existem', () => {
  for (const icon of JSON.parse(read('manifest.json')).icons) assert.ok(existsSync(new URL(icon.src, root)), icon.src);
});
test('3: mudou um arquivo, muda o nome do cache (node tools/sw-version.mjs)', () => {
  assert.equal(read('sw.js').match(/const CACHE = '([^']+)';/)[1], cacheName());
  assert.match(read('sw.js'), /cache: 'reload'/);
});

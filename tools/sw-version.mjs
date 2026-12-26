// Atualiza o nome do cache no sw.js a partir do conteúdo dos arquivos.
// Rodar depois de mudar qualquer arquivo do app: node tools/sw-version.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));

export function cacheName() {
  const list = read('sw.js').toString().match(/const FILES = \[([\s\S]*?)\];/)[1];
  const hash = createHash('sha256');
  for (const [, file] of list.matchAll(/'([^']+)'/g)) if (file !== './') hash.update(file).update(read(file));
  return `previas-${hash.digest('hex').slice(0, 10)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('sw.js', root), read('sw.js').toString().replace(/const CACHE = '[^']+';/, `const CACHE = '${cacheName()}';`));
}

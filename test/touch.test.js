import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const rule = (selector) => css.match(new RegExp(`(^|\\n)${selector} \\{([^}]*)\\}`))?.[2] ?? '';

test('segurar na tela não seleciona texto nem abre o menu do iPhone', () => {
  assert.match(rule('body'), /-webkit-user-select: none/);
  assert.match(rule('body'), /-webkit-touch-callout: none/);
});
test('o nome do trabalho continua editável', () => {
  assert.match(rule('input'), /-webkit-user-select: text/);
});

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = new URL('../src/', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, src), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('styl minigry nie rusza stopki wyników, bo zasłoniłby guzik wyjścia', () => {
  // Wyniki i karta z zasadami leżą na tej samej stronie co minigra, więc goła klasa z tego samego słowa zmienia i jedno, i drugie.
  assert.match(read('ui/cards.ts'), /class="foot"/);
  for (const game of readdirSync(src).filter((name) => existsSync(new URL(`${name}/ui/style.css`, src)))) {
    const bare = read(`${game}/ui/style.css`).match(/(?<=^|[,}]\s*)\.foot(?![\w-])[^{}]*(?=\{)/gm);
    assert.equal(bare, null, `${game}: ${bare}`);
  }
});

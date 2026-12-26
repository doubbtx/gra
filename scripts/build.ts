// Buduje każdą stronę gry do osobnego, samodzielnego pliku: dist/index.html to cała gra, reszta to pojedyncze minigry.
// Obok każdej strony ląduje katalog voices/ z nagranymi głosami z public/.
import { resolve } from 'node:path';
import { build } from 'vite';

for (const page of ['.', 'one-bullet', 'trap-run', 'swap', 'loop', 'parade', 'rally', 'survivors']) {
  await build({ root: page, publicDir: resolve('public'), configFile: resolve('vite.config.ts'), build: { outDir: resolve('dist', page), emptyOutDir: true } });
}

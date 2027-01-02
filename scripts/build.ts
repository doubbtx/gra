// Buduje każdą stronę gry do osobnego, samodzielnego pliku: dist/index.html to cała gra, reszta to pojedyncze minigry.
// Obok każdej strony lądują nagrania z public/: głosy w voices/, a odgłosy i tła w sounds/.
import { resolve } from 'node:path';
import { build } from 'vite';

for (const page of ['.', 'one-bullet', 'swap', 'loop', 'parade', 'rally', 'snipers', 'portrait', 'dictation', 'exam', 'crew', 'smuggle', 'enigma', 'assembly', 'vip', 'workshop', 'auction', 'bomb', 'planes', 'heroes', 'nail', 'submarine', 'fog', 'scrap', 'junk', 'liar', 'palant', 'szlaban', 'cyrk', 'palki', 'olimpiada', 'poczta', 'lopata']) {
  await build({ root: page, publicDir: resolve('public'), configFile: resolve('vite.config.ts'), build: { outDir: resolve('dist', page), emptyOutDir: true } });
}

// Buduje każdą stronę gry do osobnego, samodzielnego pliku: dist/index.html, dist/trap-run/index.html itd.
import { resolve } from 'node:path';
import { build } from 'vite';

for (const page of ['.', 'trap-run', 'campaign']) {
  await build({ root: page, configFile: resolve('vite.config.ts'), build: { outDir: resolve('dist', page), emptyOutDir: true } });
}

import { defineConfig, type Plugin } from 'vite';
import { rulesVersion } from './server/version.ts';

/** Wkleja skrypt i style do index.html. Jeden plik działa pod każdym adresem i po otwarciu z dysku. */
function singleFile(): Plugin {
  return {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('Brak index.html w wyniku budowania');
      let html = String(page.source);
      for (const [name, file] of Object.entries(bundle)) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (file.type === 'chunk') {
          const tag = new RegExp(`\\s*<script[^>]*src="[^"]*${escaped}"[^>]*></script>`);
          if (!tag.test(html)) throw new Error(`Nie ma gdzie wkleić ${name}`);
          const code = file.code.replaceAll('</script', '<\\/script');
          html = html.replace(tag, '').replace('</body>', () => `<script type="module">${code}</script>\n  </body>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*href="[^"]*${escaped}"[^>]*>`);
          if (!tag.test(html)) throw new Error(`Nie ma gdzie wkleić ${name}`);
          html = html.replace(tag, () => `<style>${String(file.source)}</style>`);
          delete bundle[name];
        }
      }
      page.source = html;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [singleFile()],
  define: { __RULES__: rulesVersion() },
  build: {
    // Kroje pisma trafiają do arkusza stylów, bez osobnych plików.
    assetsInlineLimit: 100_000,
  },
});

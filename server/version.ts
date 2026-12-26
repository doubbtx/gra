import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../src', import.meta.url));
/** Od tych plików nie zależy przebieg meczu. */
const WORDS = new Set(['texts.ts', 'voices.ts', 'narrator.ts']);

/**
 * Numer zasad, liczony z plików, które decydują o meczu. Strona dostaje go przy budowaniu, a serwer liczy go sobie
 * przy starcie. Gdy się różnią, mecz wyszedłby u każdego inny, więc serwer nie wpuszcza takiej strony.
 */
export function rulesVersion(): number {
  const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => /(^|\/)(net|sim|data)\/[^/]+\.ts$/.test(path) && !WORDS.has(path.split('/').at(-1)!))
    .sort();
  const hash = createHash('sha256');
  for (const path of files) hash.update(path).update(readFileSync(join(SOURCE, path), 'utf8').replaceAll('\r\n', '\n'));
  return hash.digest().readUInt32BE();
}

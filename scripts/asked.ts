// O które odgłosy prosi kod i kto: z tego wynika podział na paczki. Używa tego scripts/pack-effects.ts i test/effects.test.ts.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Paczka z tym, czego używa więcej niż jedna część gry, razem z mapą i Jednym nabojem. */
export const COMMON = 'common';
/** Te katalogi nie są minigrami z własną paczką. */
const SHARED = ['ui', 'data', 'sim', 'campaign', 'game', 'online', 'net', 'results', 'wardrobe'];

/** Nazwa z kodu i paczka, do której należy. Są tu też zwykłe słowa w cudzysłowach, bo nie da się ich odróżnić. */
export function askedIn(root: string): Map<string, string> {
  const users = new Map<string, Set<string>>();
  for (const path of globSync(['src/**/ui/*.ts', 'src/{game,online,results,data}/*.ts', 'src/*/data/*.ts'], { cwd: root })) {
    const part = path.replaceAll('\\', '/').split('/')[1]!;
    const user = SHARED.includes(part) ? COMMON : part;
    const code = readFileSync(join(root, path), 'utf8');
    if (!/\b(?:effect|hum|play)\(|\b(?:Effect|Hum|Music|Scene)\b/.test(code)) continue;
    for (const [, name] of code.matchAll(/'([a-z]+(?:_[a-z0-9]+)*)'/g)) {
      let set = users.get(name!);
      if (!set) users.set(name!, (set = new Set()));
      set.add(user);
    }
  }
  return new Map([...users].map(([name, set]) => [name, set.size === 1 ? [...set][0]! : COMMON]));
}

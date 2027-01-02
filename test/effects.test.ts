import assert from 'node:assert/strict';
import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { askedIn } from '../scripts/asked.ts';

const { deal, packs, sounds, hums, loops, music } = JSON.parse(readFileSync(new URL('../src/ui/effects.json', import.meta.url), 'utf8')) as {
  deal: string;
  packs: Record<string, { file: string; names: string[] }>;
  sounds: Record<string, [number, number][]>;
  hums: Record<string, [number, number]>;
  loops: Record<string, string>;
  music: Record<string, string[]>;
};
const sizeOf = (name: string) => readFileSync(new URL(`../public/sounds/${name}`, import.meta.url)).length;

test('spis odgłosów zgadza się z plikami', () => {
  const files = [deal, ...Object.values(packs).map(({ file }) => file), ...Object.values(loops), ...Object.values(music).flat()];
  for (const name of files) assert.ok(existsSync(new URL(`../public/sounds/${name}`, import.meta.url)), `brakuje pliku ${name}`);
  assert.deepEqual(readdirSync(new URL('../public/sounds/', import.meta.url)).filter((name) => !files.includes(name)), [], 'żaden plik nie leży niepotrzebnie');
  const packed = Object.values(packs).flatMap(({ names }) => names);
  assert.equal(new Set(packed).size, packed.length, 'każda nazwa jest w jednej paczce');
  assert.deepEqual([...packed].sort(), [...new Set([...Object.keys(sounds), ...Object.keys(hums)])].sort());
  for (const [pack, { file, names }] of Object.entries(packs)) {
    // 96 kb/s to 12 bajtów na milisekundę, więc z wielkości pliku wiadomo, ile trwa.
    const long = sizeOf(file) / 12000;
    let end = 0;
    for (const name of names) {
      if (!(name in sounds)) continue;
      assert.ok(sounds[name]!.length, `${name} nie ma żadnego nagrania`);
      for (const [start, length] of sounds[name]!) {
        assert.ok(start >= end, `${pack}: ${name} zachodzi na poprzedni odgłos`);
        end = start + length;
        assert.ok(length > 0.01 && end <= long + 0.05, `${pack}: ${name} wystaje poza plik`);
      }
    }
  }
});

test('pętla ma z obu stron zapas i nie zachodzi na odgłosy', () => {
  for (const { names } of Object.values(packs)) {
    const takes = names.flatMap((name) => sounds[name] ?? []);
    for (const name of names) {
      if (!(name in hums)) continue;
      const [start, length] = hums[name]!;
      assert.ok(length > 1, `${name} jest za krótka`);
      // Bez zapasu MP3 zostawia w miejscu szwu dziurę, którą słychać co kilka sekund.
      for (const [from, long] of takes) assert.ok(from + long <= start - 0.05 || from >= start + length + 0.05, `${name} nie ma zapasu`);
    }
  }
});

test('minigra pobiera tylko własną paczkę i wspólną', () => {
  const root = new URL('../', import.meta.url).pathname;
  const home = new Map(Object.entries(packs).flatMap(([pack, { names }]) => names.map((name) => [name, pack] as const)));
  for (const [name, pack] of askedIn(root)) if (home.has(name)) assert.equal(home.get(name), pack, `${name}: kod przeniósł się do innej minigry, więc trzeba puścić scripts/pack-effects.ts`);
  // Wspólna paczka siedzi w pamięci zawsze, a rozpakowana jest około dziesięć razy większa.
  assert.ok(sizeOf(packs.common!.file) < 5_000_000, 'wspólna paczka jest za duża');
});

test('każdy odgłos, tło i pętla, o które prosi gra, są nagrane', () => {
  const all = new Set([...Object.keys(sounds), ...Object.keys(hums), ...Object.keys(loops), ...Object.keys(music)]);
  const root = new URL('../', import.meta.url).pathname;
  let asked = 0;
  for (const path of globSync(['src/**/ui/*.ts'], { cwd: root })) {
    const code = readFileSync(root + path, 'utf8');
    for (const [, name] of code.matchAll(/(?:this\.effect\(|this\.hum\([^,]+, |scene = |music = )'(\w+)'/g)) {
      asked++;
      assert.ok(all.has(name!), `${path}: nie ma nagrania ${name}`);
    }
  }
  assert.ok(asked > 150, `znaleziono tylko ${asked}`);
});

import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const { file, deal, sounds, hums, loops, music } = JSON.parse(readFileSync(new URL('../src/ui/effects.json', import.meta.url), 'utf8')) as {
  file: string;
  deal: string;
  sounds: Record<string, [number, number][]>;
  hums: Record<string, [number, number]>;
  loops: Record<string, string>;
  music: Record<string, string>;
};

test('spis odgłosów zgadza się z plikami', () => {
  for (const name of [file, deal, ...Object.values(loops), ...Object.values(music)]) assert.ok(existsSync(new URL(`../public/sounds/${name}`, import.meta.url)), `brakuje pliku ${name}`);
  // 96 kb/s to 12 bajtów na milisekundę, więc z wielkości pliku wiadomo, ile trwa.
  const long = readFileSync(new URL(`../public/sounds/${file}`, import.meta.url)).length / 12000;
  let end = 0;
  for (const [name, takes] of Object.entries(sounds)) {
    assert.ok(takes.length, `${name} nie ma żadnego nagrania`);
    for (const [start, length] of takes) {
      assert.ok(start >= end, `${name} zachodzi na poprzedni odgłos`);
      end = start + length;
      assert.ok(length > 0.01 && end <= long + 0.05, `${name} wystaje poza plik`);
    }
  }
});

test('pętla silnika ma z obu stron zapas i nie zachodzi na odgłosy', () => {
  const takes = Object.values(sounds).flat();
  for (const [name, [start, length]] of Object.entries(hums)) {
    assert.ok(length > 1, `${name} jest za krótka`);
    // Bez zapasu MP3 zostawia w miejscu szwu dziurę, którą słychać co kilka sekund.
    for (const [from, long] of takes) assert.ok(from + long <= start - 0.05 || from >= start + length + 0.05, `${name} nie ma zapasu`);
  }
});

test('każdy odgłos, tło i pętla, o które prosi gra, są nagrane', () => {
  const all = new Set([...Object.keys(sounds), ...Object.keys(hums), ...Object.keys(loops), ...Object.keys(music)]);
  const root = new URL('../', import.meta.url).pathname;
  let asked = 0;
  for (const path of globSync(['src/**/ui/*.ts', 'src/game/foley.ts'], { cwd: root })) {
    const code = readFileSync(root + path, 'utf8');
    for (const [, name] of code.matchAll(/(?:this\.effect\(|this\.hum\([^,]+, |scene = |music = )'(\w+)'/g)) {
      asked++;
      assert.ok(all.has(name!), `${path}: nie ma nagrania ${name}`);
    }
  }
  assert.ok(asked > 150, `znaleziono tylko ${asked}`);
});

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const { file, sounds, loops, music } = JSON.parse(readFileSync(new URL('../src/ui/effects.json', import.meta.url), 'utf8')) as {
  file: string;
  sounds: Record<string, [number, number][]>;
  loops: Record<string, string>;
  music: Record<string, string>;
};

test('spis odgłosów zgadza się z plikami', () => {
  for (const name of [file, ...Object.values(loops), ...Object.values(music)]) assert.ok(existsSync(new URL(`../public/sounds/${name}`, import.meta.url)), `brakuje pliku ${name}`);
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

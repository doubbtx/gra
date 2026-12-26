import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MAP_LINES } from '../src/campaign/data/voices.ts';
import { clipKey, spoken, VOICE_CLIPS } from '../src/data/clips.ts';
import { GENERALS } from '../src/data/generals.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';

const names = Object.keys(VOICE_CLIPS);

test('spis nagrań zgadza się z plikami', () => {
  for (const name of names) {
    assert.ok(GENERALS.some((g) => g.name === name), `nie ma generała ${name}`);
    const { file, lines } = VOICE_CLIPS[name]!;
    const path = new URL(`../public/voices/${file}`, import.meta.url);
    assert.ok(existsSync(path), `brakuje pliku ${file}`);
    const data = readFileSync(path);
    for (const [line, [start, length]] of Object.entries(lines)) {
      assert.ok(start + length <= data.length, `${name}: „${line}” wystaje poza plik`);
      // Każde nagranie zaczyna się od nagłówka ramki MP3.
      assert.ok(data[start] === 0xff && (data[start + 1]! & 0xe0) === 0xe0, `${name}: „${line}” nie zaczyna się od początku nagrania`);
    }
  }
});

test('nagrane są tylko kwestie, które są w grze', () => {
  for (const name of names) {
    const book = [...Object.values(OWN_LINES[name]!), ...Object.values(COMMON_LINES), ...Object.values(MAP_LINES)].flat().map(clipKey);
    for (const line of Object.keys(VOICE_CLIPS[name]!.lines)) assert.ok(book.includes(line), `${name}: „${line}” nie ma w grze`);
  }
});

test('kto ma głos, ma co powiedzieć w każdej chwili', () => {
  for (const name of names) {
    for (const [moment, lines] of [...Object.entries(COMMON_LINES), ...Object.entries(MAP_LINES)]) {
      const own = OWN_LINES[name]![moment as keyof (typeof OWN_LINES)[string]] ?? [];
      assert.ok(spoken(name, [...own, ...lines]).length > 0, `${name} nie ma nic na chwilę ${moment}`);
    }
  }
});

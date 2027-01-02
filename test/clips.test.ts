import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MAP_LINES, OWN_MAP_LINES } from '../src/campaign/data/voices.ts';
import { clipKey, GRUNTS, gruntsOf, recorded, VOICE_CLIPS, type Grunt } from '../src/data/clips.ts';
import { GENERALS } from '../src/data/generals.ts';
import { NARRATOR, NARRATOR_LINES } from '../src/data/narrator.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { Announcer } from '../src/ui/announcer.ts';

const names = Object.keys(VOICE_CLIPS);

test('spis nagrań zgadza się z plikami', () => {
  for (const name of names) {
    assert.ok(name === NARRATOR || GENERALS.some((g) => g.name === name), `nie ma nikogo takiego jak ${name}`);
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
    const book = (name === NARRATOR ? Object.values<string[]>(NARRATOR_LINES) : [...Object.values(OWN_LINES[name]!), ...Object.values(OWN_MAP_LINES[name] ?? {}), ...Object.values(COMMON_LINES), ...Object.values(MAP_LINES)]).flat().map(clipKey);
    for (const line of Object.keys(VOICE_CLIPS[name]!.lines)) assert.ok(line.startsWith('*') || book.includes(line), `${name}: „${line}” nie ma w grze`);
  }
});

test('narratorka ma nagrane wszystko, co ogłasza, i nikomu nie wchodzi w słowo', () => {
  for (const [moment, lines] of Object.entries(NARRATOR_LINES)) assert.deepEqual(recorded(NARRATOR, lines), lines, moment);
  const said: string[] = [];
  let busy = true;
  const announcer = new Announcer((line) => !busy && said.push(line) > 0);
  announcer.say('start');
  busy = false;
  announcer.say('start');
  // Chwilę po komunikacie zwykłe czekają, a ważne nie.
  announcer.watch([1, 0]);
  announcer.watch([1, 2]);
  assert.ok(announcer.leads(1));
  assert.equal(said.length, 1);
  announcer.say('nobody');
  announcer.say('nobody');
  assert.equal(said.length, 2, 'tego samego nie mówi dwa razy pod rząd');
});

test('każdy generał ma własny głos, własne kwestie i wszystkie odgłosy bez słów', () => {
  for (const { name } of GENERALS) {
    const own = Object.values(OWN_LINES[name]!).flat();
    // Kilka nagrań autor wycofał.
    assert.ok(recorded(name, own).length >= 4, `${name}: brakuje nagrań własnych kwestii`);
    const map = Object.values(OWN_MAP_LINES[name] ?? {}).flat();
    assert.deepEqual(recorded(name, map), map, name);
    for (const grunt of Object.keys(GRUNTS) as Grunt[]) assert.ok(gruntsOf(name, grunt).length, `${name}: nie ma odgłosu ${grunt}`);
  }
});

test('ostatni w tabeli, który wychodzi na pierwsze miejsce, dostaje osobny komunikat', () => {
  const said: string[] = [];
  const announcer = new Announcer((line) => said.push(line) > 0);
  announcer.reset();
  announcer.watch([3, 2, 1]);
  announcer.watch([3, 2, 5]);
  assert.ok(NARRATOR_LINES.comeback.includes(said[0]!), said[0]);
});

test('wycofanie nagrania Ogórka nie wycisza tej samej kwestii Kartofla', () => {
  const lines = ['Kurwa, tyle to zbierałem!'];
  assert.deepEqual(recorded('Ogórek', lines), []);
  assert.deepEqual(recorded('Kartofel', lines), lines);
});

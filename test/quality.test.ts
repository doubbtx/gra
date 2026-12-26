import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pace, STEPS } from '../src/ui/quality.ts';

/** Udaje komputer: mówi, ile sekund trwa klatka przy danym stopniu jakości. Zwraca stopnie po kolei, sekunda po sekundzie. */
function play(pace: Pace, seconds: number, frame: (level: number, time: number) => number): number[] {
  const levels: number[] = [];
  for (let time = 0; time < seconds; ) {
    const dt = frame(pace.level, time);
    pace.frame(dt);
    time += dt;
    if (time >= levels.length) levels.push(pace.level);
  }
  return levels;
}
const changes = (levels: readonly number[]) => levels.filter((level, i) => i && level !== levels[i - 1]).length;
/** Ile mniej więcej kosztuje klatka na kolejnych stopniach. Zmierzone w przeglądarce. */
const COST = [1, 0.82, 0.66, 0.52, 0.36, 0.28, 0.28];
/** Karta, której pełna jakość zajmuje tyle sekund. Szybciej niż 60 razy na sekundę monitor i tak nie pokaże. */
const card = (full: number) => (level: number) => Math.max(1 / 60, full * COST[level]!);

test('mocny komputer ma zawsze pełną jakość, nawet gdy czasem się zatnie', () => {
  const hiccups = (level: number, time: number) => (time % 7 < 0.3 ? 0.05 : Math.floor(time * 60) % 6 === 0 ? 1 / 30 : card(0.012)(level));
  assert.deepEqual(new Set(play(new Pace(), 300, hiccups)), new Set([0]));
  assert.deepEqual(new Set(play(new Pace(), 60, () => 1 / 50)), new Set([0]), 'monitor 50 Hz to nie jest zacięcie');
});

test('słaby komputer po kilku sekundach gra płynnie i obraz nie skacze', () => {
  for (const full of [0.024, 0.03, 0.04, 0.055]) {
    const levels = play(new Pace(), 400, card(full));
    const time = levels.findIndex((level) => card(full)(level) < 0.0215);
    assert.ok(time >= 0 && time <= 10, `klatka ${full} s: płynnie po ${time} s`);
    // Zejście, jedna próba powrotu i koniec.
    assert.ok(changes(levels) <= STEPS.length + 2, `klatka ${full} s: ${changes(levels)} zmian`);
    assert.equal(changes(levels.slice(-200)), 0);
    assert.ok(card(full)(levels.at(-1)!) < 0.0215);
  }
});

test('gdy obniżanie nic nie daje, wraca ładny obraz', () => {
  // Przeglądarka na baterii potrafi przyciąć wszystko do 30 klatek.
  const levels = play(new Pace(), 120, () => 1 / 30);
  assert.deepEqual(new Set(levels.slice(20)), new Set([0]));
});

test('gdy w jednym widoku obniżanie nic nie dało, w następnym znowu działa', () => {
  const pace = new Pace();
  play(pace, 60, () => 1 / 30);
  assert.equal(pace.level, 0);
  pace.enter();
  const levels = play(pace, 60, card(0.04));
  assert.ok(card(0.04)(levels.at(-1)!) < 0.0215);
});

test('zepsuty zapis jakości nic nie psuje', () => {
  for (const bad of [NaN, -1, 99, 1.5, Infinity]) assert.equal(new Pace(bad).level, 0);
  assert.equal(new Pace(3).level, 3);
});

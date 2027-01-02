import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countFrom, Ending, leftText } from '../src/ui/ending.ts';

/** Przeglądarki tu nie ma, więc wystarczy tyle, ile potrzebuje `Ending`. */
function open() {
  const made: { textContent: string; className: string }[] = [];
  const element = () => {
    const it = { textContent: '', className: '', offsetWidth: 0, classList: { add() {} }, append() {} };
    made.push(it);
    return it;
  };
  Object.assign(globalThis, { document: { createElement: element }, window: globalThis });
  const heard: string[] = [];
  /** Co Halinka odliczyła na głos. */
  const counted: number[] = [];
  const ending = new Ending({ insertBefore() {}, querySelector: () => null } as unknown as HTMLElement, { countdown: (left) => heard.push(left > 5 ? 'tyk' : String(left)), count: (left) => counted.push(left), warning: () => heard.push('dzwonek'), timeUp: () => heard.push('gwizdek') }, { say: () => heard.push('Halinka') > 0 });
  return { ending, heard, counted, digits: made[1]!, note: made[2]! };
}

test('koniec czasu: ostrzega raz na 20 sekund przed końcem, a potem odlicza od dziesięciu', () => {
  const { ending, heard, digits, note } = open();
  for (let left = 90 * 60; left > 15 * 60; left--) ending.watch({ left, whole: 90 * 60, last: true });
  assert.deepEqual(heard, ['Halinka']);
  assert.equal(note.textContent, 'Zostało 20 sekund');
  const shown: string[] = [];
  for (let left = 15 * 60; left >= 0; left--) {
    ending.watch({ left, whole: 90 * 60, last: true });
    if (digits.textContent && shown.at(-1) !== digits.textContent) shown.push(digits.textContent);
  }
  assert.deepEqual(shown, ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1']);
  assert.deepEqual(heard.slice(1), [...Array(5).fill('tyk'), '5', '4', '3', '2', '1', 'gwizdek', 'Halinka']);
  assert.equal(digits.textContent, '', 'po czasie nic nie wisi na ekranie');
  assert.equal(note.textContent, '');
});

test('koniec czasu: ostrzega w każdej rundzie, a na głos odlicza tylko w ostatniej', () => {
  const { ending, heard, counted } = open();
  const round = (last: boolean) => {
    for (let left = 60 * 60; left > 5 * 60; left--) ending.watch({ left, whole: 60 * 60, last });
    ending.watch(null);
  };
  round(false);
  assert.deepEqual(counted, []);
  round(true);
  assert.deepEqual(counted, [10, 9, 8, 7, 6]);
  assert.deepEqual(heard.filter((what) => what !== 'tyk'), ['Halinka', 'Halinka']);
  ending.reset();
});

test('koniec czasu: gdy ktoś skończy pierwszy i zegar przeskoczy, widać, ile naprawdę zostało', () => {
  const { ending, heard, note } = open();
  ending.watch({ left: 50 * 60, whole: 90 * 60 });
  ending.watch({ left: 14 * 60, whole: 90 * 60, last: true });
  assert.equal(note.textContent, 'Zostało 14 sekund');
  assert.deepEqual(heard, ['dzwonek'], 'nagranie mówi o dwudziestu sekundach, więc tu milczy');
  ending.reset();
  ending.watch({ left: 6 * 60, whole: 14 * 60 });
  assert.equal(heard.length, 1, 'krótki zegar nie ostrzega');
  ending.watch({ left: 5 * 60, whole: 14 * 60 });
  assert.equal(heard.length, 2);
});

test('koniec czasu: długość odliczania i odmiana', () => {
  assert.deepEqual([90, 28, 14, 5].map((s) => countFrom(s * 60)), [10, 5, 5, 3]);
  assert.deepEqual([1, 2, 5, 12, 22, 24].map(leftText), ['Została 1 sekunda', 'Zostały 2 sekundy', 'Zostało 5 sekund', 'Zostało 12 sekund', 'Zostały 22 sekundy', 'Zostały 24 sekundy']);
});

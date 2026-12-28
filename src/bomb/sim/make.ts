import { nextRandom } from '../../sim/rng.ts';
import { COLORS, JOKES, type Kind, KINDS, MODELS, RULES, SIDES, SIGNS, STICKERS, WORDS } from '../data/rules.ts';
import type { Bomb, Case, Cut, Fact, Page, PageOf, Part, Strip, WireCheck } from './types.ts';

type Luck = { rng: number };
const pick = (luck: Luck, n: number): number => Math.floor(nextRandom(luck) * n);
const chance = (luck: Luck, p: number): boolean => nextRandom(luck) < p;
function shuffle<T>(luck: Luck, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(luck, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Osobne losy dla każdej rzeczy, więc zmiana w jednej nie przestawia reszty. */
const luckOf = (seed: number, salt: number): Luck => {
  const luck = { rng: (seed ^ Math.imul(salt + 1, 0x9e3779b1)) | 0 };
  nextRandom(luck);
  return luck;
};

const FACTS = ['odd', 'even', 'lamp', 'nolamp', 'cells', 'sticker'] as const;
function factOf(luck: Luck): Fact {
  const is = FACTS[pick(luck, FACTS.length)]!;
  if (is === 'cells') return { is, n: 2 + pick(luck, 2) };
  if (is === 'sticker') return { is, n: pick(luck, STICKERS) };
  return { is };
}

export function holds(box: Case, fact: Fact): boolean {
  if (fact.is === 'cells') return box.cells >= fact.n;
  if (fact.is === 'sticker') return box.sticker === fact.n;
  if (fact.is === 'lamp' || fact.is === 'nolamp') return box.lamp === (fact.is === 'lamp');
  return box.digits.at(-1)! % 2 === (fact.is === 'odd' ? 1 : 0);
}

// Instrukcja

function wiresPage(luck: Luck, model: number): Page {
  const [a, b, c] = shuffle(luck, upTo(COLORS)) as [number, number, number];
  const plain = (): Cut => (chance(luck, 0.25) ? { at: 'last' } : { at: 'nth', n: pick(luck, 3) });
  const two = { when: { is: 'two', color: a } as WireCheck, cut: { at: chance(luck, 0.5) ? 'firstOf' : 'lastOf', color: a } as Cut };
  const end = { when: { is: chance(luck, 0.5) ? 'first' : 'last', color: b } as WireCheck, cut: plain() };
  const none = { when: { is: 'none', color: c } as WireCheck, cut: plain() };
  const fact = { when: factOf(luck) as WireCheck, cut: plain() };
  return { kind: 'wires', model, rules: [...shuffle(luck, [two, end]), chance(luck, 0.5) ? none : fact], other: plain() };
}

function signsPage(luck: Luck, model: number): Page {
  // Dwie kolumny mogą mieć najwyżej trzy wspólne znaki, więc cztery z bomby pasują tylko do jednej.
  for (;;) {
    const columns = upTo(4).map(() => shuffle(luck, upTo(SIGNS)).slice(0, 5));
    if (columns.every((one, i) => columns.every((other, j) => j <= i || one.filter((sign) => other.includes(sign)).length < 4))) return { kind: 'signs', model, columns };
  }
}

function leversPage(luck: Luck, model: number): Page {
  const cells = shuffle(luck, ['up', 'down', 'fact', chance(luck, 0.5) ? 'up' : 'down'] as const);
  return { kind: 'levers', model, table: [cells.slice(0, 2), cells.slice(2)], fact: factOf(luck) };
}

function pageOf(luck: Luck, kind: Kind, model: number): Page {
  if (kind === 'wires') return wiresPage(luck, model);
  if (kind === 'signs') return signsPage(luck, model);
  if (kind === 'levers') return leversPage(luck, model);
  if (kind === 'dial') {
    const start = (['first', 'last', 'cells'] as const)[pick(luck, 3)]!;
    return { kind, model, start, steps: [{ when: null, add: 1 + pick(luck, 4) }, { when: factOf(luck), add: 1 + pick(luck, 5) }, { when: factOf(luck), add: 1 + pick(luck, 5) }] };
  }
  if (kind === 'button') return { kind, model, digits: shuffle(luck, upTo(10)).slice(0, COLORS), word: pick(luck, WORDS), always: pick(luck, 10) };
  return { kind, model, add: pick(luck, 2), when: factOf(luck), more: 1 + pick(luck, 2), right: chance(luck, 0.5), swap: pick(luck, COLORS) };
}

const MANUALS = new Map<number, Page[]>();
/** Instrukcja na całą partię: spis treści, a za nim strony w losowej kolejności. */
export function manualOf(seed: number): Page[] {
  let manual = MANUALS.get(seed);
  if (!manual) {
    const luck = luckOf(seed, 77);
    const pages = KINDS.flatMap((kind) => upTo(MODELS).map((model) => pageOf(luck, kind, model)));
    manual = [{ kind: 'contents' }, ...shuffle(luck, [...pages, ...upTo(JOKES).map((n): Page => ({ kind: 'joke', n }))])];
    remember(MANUALS, seed, manual);
  }
  return manual;
}

export const pageNumber = (seed: number, kind: Kind, model: number): number => manualOf(seed).findIndex((page) => page.kind === kind && 'model' in page && page.model === model);
const rulesFor = <K extends Kind>(seed: number, kind: K, model: number): PageOf<K> => manualOf(seed)[pageNumber(seed, kind, model)] as PageOf<K>;

// Bomby

const LETTERS = 'ABCDEFHKLMPRSTWZ';
function caseOf(luck: Luck): Case {
  return {
    model: pick(luck, MODELS),
    letters: LETTERS[pick(luck, LETTERS.length)]! + LETTERS[pick(luck, LETTERS.length)]!,
    digits: upTo(3).map(() => pick(luck, 10)),
    cells: 1 + pick(luck, 4),
    sticker: pick(luck, STICKERS),
    lamp: chance(luck, 0.5),
  };
}

function partOf(luck: Luck, kind: Kind, box: Case, seed: number, n: number): Part {
  if (kind === 'wires') return { kind, wires: upTo(Math.min(6, 4 + n)).map(() => pick(luck, COLORS)) };
  if (kind === 'signs') return { kind, signs: shuffle(luck, shuffle(luck, rulesFor(seed, kind, box.model).columns[pick(luck, 4)]!).slice(0, 4)) };
  if (kind === 'button') return { kind, word: pick(luck, WORDS), light: pick(luck, COLORS) };
  if (kind === 'crank') return { kind, knob: pick(luck, COLORS) };
  if (kind === 'dial') return { kind };
  for (;;) {
    const part: Part = { kind, lamps: upTo(4).map(() => chance(luck, 0.5)), stars: upTo(4).map(() => chance(luck, 0.5)) };
    // Na początku wszystkie wajchy są w dole, więc chociaż jedna musi pójść w górę.
    const answer = answerTo(seed, box, part) as number;
    if (answer > 0 && answer < 15) return part;
  }
}

const BOMBS = new Map<number, Bomb[]>();
/** Która to z kolei bomba, licząc od zera. Wszyscy dostają te same, w tej samej kolejności. */
export function bombOf(seed: number, n: number): Bomb {
  let row = BOMBS.get(seed);
  if (!row) remember(BOMBS, seed, (row = []));
  while (row.length <= n) {
    const at = row.length;
    const luck = luckOf(seed, 100 + at);
    const used = (kind: Kind) => row!.reduce((sum, bomb) => sum + bomb.sides.filter((part) => part?.kind === kind).length, 0);
    // Najpierw rodzaje, których było najmniej, żeby w partii trafiły się wszystkie.
    const kinds = shuffle(luck, KINDS).sort((a, b) => used(a) - used(b)).slice(0, RULES.parts[Math.min(at, RULES.parts.length - 1)]);
    const box = caseOf(luck);
    const parts = kinds.map((kind) => partOf(luck, kind, box, seed, at));
    row.push({ box, sides: shuffle(luck, [...parts, ...Array<null>(SIDES - parts.length).fill(null)]), strips: shuffle<Strip>(luck, ['plate', 'cells', 'sticker', 'lamp']) });
  }
  return row[n]!;
}

/** Pamięta kilka ostatnich partii, bo serwer liczy naraz wiele pokoi. */
function remember<T>(map: Map<number, T>, seed: number, value: T): void {
  if (map.size > 40) map.delete(map.keys().next().value!);
  map.set(seed, value);
}

// Odpowiedzi

function wireCheck(box: Case, wires: readonly number[], when: WireCheck): boolean {
  if (!('color' in when)) return holds(box, when);
  const many = wires.filter((color) => color === when.color).length;
  if (when.is === 'none') return many === 0;
  if (when.is === 'two') return many === 2;
  return (when.is === 'first' ? wires[0] : wires.at(-1)) === when.color;
}
function wireAt(wires: readonly number[], cut: Cut): number {
  if (cut.at === 'nth') return cut.n;
  if (cut.at === 'last') return wires.length - 1;
  return cut.at === 'firstOf' ? wires.indexOf(cut.color) : wires.lastIndexOf(cut.color);
}

/**
 * Jedyna dobra odpowiedź na klapkę. Przy znakach to numery guzików po kolei, przy kablach numer kabla,
 * przy pokrętle i guziku cyfra, przy wajchach bity tych w górze, a przy korbie obroty, w lewo ujemne.
 */
export function answerTo(seed: number, box: Case, part: Part): number | number[] {
  const { model, digits, cells } = box;
  if (part.kind === 'wires') {
    const page = rulesFor(seed, part.kind, model);
    return wireAt(part.wires, page.rules.find(({ when }) => wireCheck(box, part.wires, when))?.cut ?? page.other);
  }
  if (part.kind === 'dial') {
    const { start, steps } = rulesFor(seed, part.kind, model);
    const from = start === 'cells' ? cells : start === 'first' ? digits[0]! : digits.at(-1)!;
    return steps.reduce((sum, { when, add }) => sum + (!when || holds(box, when) ? add : 0), from) % 10;
  }
  if (part.kind === 'signs') {
    const column = rulesFor(seed, part.kind, model).columns.find((signs) => part.signs.every((sign) => signs.includes(sign)))!;
    return column.filter((sign) => part.signs.includes(sign)).map((sign) => part.signs.indexOf(sign));
  }
  if (part.kind === 'button') {
    const page = rulesFor(seed, part.kind, model);
    return page.word === part.word ? page.always : page.digits[part.light]!;
  }
  if (part.kind === 'levers') {
    const { table, fact } = rulesFor(seed, part.kind, model);
    return part.lamps.reduce((sum, lamp, i) => {
      const way = table[lamp ? 1 : 0]![part.stars[i] ? 1 : 0]!;
      return sum | ((way === 'fact' ? holds(box, fact) : way === 'up') ? 1 << i : 0);
    }, 0);
  }
  const page = rulesFor(seed, part.kind, model);
  const turns = cells + page.add + (holds(box, page.when) ? page.more : 0);
  return (page.swap === part.knob ? !page.right : page.right) ? turns : -turns;
}

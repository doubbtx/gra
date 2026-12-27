/** Litery, które da się napisać. Miejsce w tym napisie, licząc od jedynki, to numer litery w sieci. */
export const ALPHABET = ' aąbcćdeęfghijklłmnńoópqrsśtuvwxyzźż';
/** Litery z ogonkami i kreskami. Są też na ekranie, bo nie każdy ma polską klawiaturę. */
export const TAILS = 'ąćęłńóśźż';

/** Samo to, co się liczy: małe litery bez kropek i przecinków, a między słowami po jednej spacji. */
export const plainOf = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/ +/g, ' ')
    .trim();

/** Miejsca, w których robi się byki, i to, co się wtedy pisze. */
const SLIPS: readonly (readonly [right: string, wrong: readonly string[]])[] = [
  ['rz', ['ż', 'sz']],
  ['ch', ['h']],
  ['sz', ['rz', 'ż']],
  ['dź', ['dż', 'ć']],
  ['ż', ['rz', 'sz']],
  ['ź', ['ż', 'ś']],
  ['ó', ['u', 'o']],
  ['u', ['ó']],
  ['h', ['ch']],
  ['ą', ['om', 'on', 'a']],
  ['ę', ['en', 'em', 'e']],
  ['ł', ['l', 'u']],
  ['ć', ['ź', 'c']],
  ['ś', ['s', 'ź']],
  ['ń', ['n']],
];

/** Dwa słowa, o których wielu myśli, że to jedno. */
const isPair = (text: string): boolean => text.split(' ').length === 2;

/** Wszystkie trudne miejsca słowa po kolei: gdzie, ile liter i jakie byki tam pasują. */
export function trapsOf(word: string): { at: number; length: number; wrong: readonly string[] }[] {
  const found: { at: number; length: number; wrong: readonly string[] }[] = [];
  const text = word.toLowerCase();
  // W „na pewno” i „w ogóle” trudna jest sama przerwa. W całym rozkazie już nie.
  const gap = isPair(text) ? text.indexOf(' ') : -1;
  for (let at = 0; at < text.length; at++) {
    if (at === gap) found.push({ at, length: 1, wrong: [''] });
    const slip = SLIPS.find(([right]) => text.startsWith(right, at));
    if (!slip) continue;
    found.push({ at, length: slip[0].length, wrong: slip[1] });
    at += slip[0].length - 1;
  }
  return found;
}

/** Najtrudniejsze miejsce, czyli to ze ściągi. Przed resztą są te, których nie słychać. */
export function cribOf(word: string): { at: number; length: number } {
  const traps = trapsOf(word);
  if (isPair(word)) return { at: word.indexOf(' '), length: 1 };
  for (const unheard of ['rz', 'ch', 'ż', 'ó', 'h', 'ą', 'ę']) {
    const trap = traps.find(({ at, length }) => word.toLowerCase().slice(at, at + length) === unheard);
    if (trap) return trap;
  }
  return traps[0] ?? { at: 0, length: 1 };
}

/** Słowo tak, jak je słychać. Dla tych, którzy grają bez dźwięku: nie zdradza, jak się je pisze. */
export const heard = (word: string): string => (isPair(word) ? word.replace(' ', '') : word).toLowerCase().replaceAll('ó', 'u').replaceAll('rz', 'ż').replaceAll('ch', 'h');

import type { Trick } from './rules.ts';

export const TEXTS = {
  title: 'Cyrk garnizonowy',
  lead: 'Szeregowy kręci się na kole, a Wy wszyscy naraz rzucacie w niego nożami. To znaczy obok niego.',
  scoring: 'Im bliżej szeregowego, tym więcej punktów, a za trafienie w niego minus trzy. Pięć numerów, ostatni liczy się podwójnie.',
  controls: [
    { keys: ['Lewy przycisk', 'Spacja'], text: 'rzucasz. Nóż trafia w to, co jest pod złotą strzałką' },
    { keys: ['Cudzy nóż'], text: 'odbija Twój. Trafisz w sam trzonek: wybijasz go, a punkty są Twoje' },
  ],
  columns: { close: 'Tuż przy nim', split: 'Wybite cudze', ouch: 'W szeregowego' },
  number: (n: number, of: number) => `Numer ${n} z ${of}`,
  plain: 'Na rozgrzewkę',
  tricks: {
    turns: 'Koło zawraca',
    jerks: 'Koło się zacina',
    apple: 'Jabłko w zębach',
    balloons: 'Baloniki',
    kicks: 'Każdy nóż rozpędza koło',
  } satisfies Record<Trick, string>,
  final: 'Finał: wszystko razy dwa',
  both: (one: string, two: string) => `Dwie rzeczy naraz: ${one} i ${two}`,
  go: 'Rzucać!',
  hint: 'Klik albo spacja: rzucasz w to, co jest pod strzałką',
  gain: (n: number) => (n < 0 ? `−${-n}` : `+${n}`),
  jewels: 'Klejnoty',
  apple: 'Jabłko',
  balloon: 'Balonik',
  ouch: 'W szeregowego',
  clash: 'Odbity',
  split: (who: string) => `Wybity: ${who}`,
  robbed: (who: string, n: number) => `${who} wybija Twój nóż: −${n}`,
  legend: { close: 'tuż przy nim', far: 'daleko', ouch: 'w szeregowego', apple: 'jabłko', balloon: 'balonik' },
} as const;

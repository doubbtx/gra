/** Liczby Cyrku garnizonowego. Czas jest w tickach, a tych jest 60 na sekundę. Kąty są w stopniach, od głowy szeregowego, zgodnie z zegarem. */
const s = (seconds: number): number => Math.round(seconds * 60);

/** Co szeregowy ma na kole: środek i połowa szerokości na wysokości, na którą wbijają się noże. Model w `ui/models.ts` ma dokładnie te wymiary. */
export const BODY = [
  { part: 'head', at: 0, half: 15 },
  { part: 'arm', at: 72, half: 8 },
  { part: 'leg', at: 162, half: 8 },
  { part: 'leg', at: 198, half: 8 },
  { part: 'arm', at: 288, half: 8 },
] as const;
export type BodyPart = (typeof BODY)[number]['part'];

/** Co numer, to coś innego. Pierwszy jest zawsze zwykły, a w ostatnim są dwa utrudnienia naraz. */
export const TRICKS = ['turns', 'jerks', 'apple', 'balloons', 'kicks'] as const;
export type Trick = (typeof TRICKS)[number];

export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  /** Od tylu osób stoją dwa koła, a przy każdym połowa ludzi. Co numer inny podział. */
  twoWheels: 9,
  rounds: 5,
  /** W ostatnim numerze wszystko liczy się tyle razy. */
  last: 2,
  introTicks: s(3),
  throwTicks: s(15),
  /** Gdy wszyscy rzucili, koło kręci się jeszcze tyle. */
  doneTicks: s(0.8),
  showTicks: s(2.6),
  /** Ile noży na numer, gdy przy kole stoi tyle osób. */
  knives: { from: [3, 6], many: [8, 6] },
  again: 30,
  /** Dwa noże bliżej siebie niż tyle stopni się zderzają. Trafienie prosto w trzonek wybija cudzy nóż i zajmuje jego miejsce. */
  gap: 3,
  split: 0.7,
  /** Punkty za odległość od szeregowego, w stopniach. */
  near: [
    { within: 4, points: 5 },
    { within: 10, points: 3 },
    { within: 20, points: 2 },
  ],
  far: 1,
  hurt: -3,
  /** Samo środek między nogami. */
  jewels: { at: 180, half: 2.4, points: 8 },
  /** Jabłko w zębach. Zjedzone albo przebite wraca po chwili. */
  apple: { half: 5.5, points: 7, again: s(2.5) },
  balloons: { many: 6, half: 5, points: 4 },
  /** Prędkość koła w stopniach na tick. Z każdym numerem rośnie. */
  spin: { base: 1.3, more: 0.08, slew: 0.085 },
  turns: { from: s(1.7), to: s(3.6) },
  jerks: { slow: 0.5, fast: 1.75, from: s(0.8), to: s(2) },
  /** Każdy wbity nóż popycha koło. */
  kicks: { each: 0.03, most: 2 },
  /** Szpikulce ze sklepu są cieńsze, więc mieszczą się bliżej cudzych noży. */
  gear: { gap: 2.4 },
} as const;

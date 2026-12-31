import type { Kind } from './rules.ts';

/** Wszystkie teksty Egzaminu poza pytaniami. Pytania są w `choices.ts`, `numbers.ts` i `lies.ts`. */
export const TEXTS = {
  title: 'Egzamin na generała',
  lead: 'Siedem pytań od komisji. Raz wybierasz odpowiedź, raz strzelasz na oko, a raz zmyślasz tak, żeby inni uwierzyli.',
  scoring: 'Przy czterech odpowiedziach liczy się szybkość, a błąd kosztuje punkty. Przy liczbach wygrywają najbliżsi. W fałszywce punktujesz za prawdę i za każdego nabranego. Gdy odpowie połowa, czas może się skrócić.',
  controls: [
    { keys: ['1–9'], text: 'odpowiedź, można też kliknąć' },
    { keys: ['1–4'], text: 'po odpowiedzi: kartka z podpowiedzią dla reszty' },
    { keys: ['Enter'], text: 'oddanie liczby albo fałszywki' },
  ],
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  you: 'Ty',

  task: (now: number, all: number) => `Pytanie ${now} z ${all}`,
  kinds: { choice: 'Cztery odpowiedzi', number: 'Na oko', lie: 'Fałszywka' } satisfies Record<Kind, string>,
  /** Zapowiedź przed pytaniem i podpowiedź, co robić. */
  about: {
    choice: 'Jedna jest dobra. Za złą traci się punkt',
    number: 'Punkty dla tych, którzy będą najbliżej',
    lie: 'Zmyśl odpowiedź, w którą uwierzą inni',
  } satisfies Record<Kind, string>,
  double: 'Punkty ×2',
  action: { choice: 'Wybór odpowiedzi', number: 'Na oko', lie: '1/2 · Zmyślanie' } satisfies Record<Kind, string>,
  voting: '2/2 · Głosowanie',
  left: (seconds: number) => `${seconds} s`,
  handed: (done: number, all: number) => `Oddano ${done}/${all}`,
  shortened: 'Połowa oddała → czas skrócony',
  waitForVote: 'Oddane. Za chwilę wybierasz prawdę',
  voted: 'Głos oddany. Czekamy na resztę',

  number: 'Twoja liczba',
  hand: 'Oddaję',
  write: 'Zmyślaj',
  writing: 'Wpisz coś, co brzmi jak prawda',
  tooTrue: 'To akurat prawda! Zmyśl coś innego',
  vote: 'Która odpowiedź jest prawdziwa?',
  yours: 'Twoja fałszywka',
  crossed: 'skreślone za kopertę',
  waiting: 'Oddane. Czekamy na resztę',
  show: 'Podpowiedz reszcie. Prawdę albo nie',
  shown: (letter: string) => `Pokazujesz: ${letter}`,
  showing: (letter: string) => `mówi: ${letter}`,
  thinks: 'myśli',
  ready: 'gotowe',
  silent: 'nic nie wie',
  timeUp: 'Koniec czasu',
  truth: 'Prawda',
  halinka: 'podpisano: pani Halinka',
  madeBy: (names: string) => `podpisano: ${names}`,
  answer: 'Dobra odpowiedź',

  columns: { hits: 'Dobrze', misses: 'Źle', fooled: 'Nabrani' },
} as const;

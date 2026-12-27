import { BACKS, FACES, FEET, FRONTS, HATS, MOUSTACHES, NOSES, UNIFORMS } from '../../wardrobe/data/options.ts';
import type { Part } from './rules.ts';

/** Jak nazywa się każda szuflada. */
export const PART_NAMES: Readonly<Record<Part, string>> = { hat: 'Czapka', moustache: 'Wąsy', nose: 'Nos', face: 'Twarz', uniform: 'Mundur', front: 'Z przodu', back: 'Na plecach', feet: 'Buty' };

/** Rzeczy nazywają się tak samo jak w przebieralni. */
export const THING_NAMES: Readonly<Record<Part, Readonly<Record<string, string>>>> = {
  hat: HATS,
  moustache: MOUSTACHES,
  nose: NOSES,
  face: FACES,
  uniform: Object.fromEntries(UNIFORMS),
  front: FRONTS,
  back: BACKS,
  feet: FEET,
};

/** Wszystkie teksty Portretu pamięciowego. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Portret pamięciowy',
  lead: 'Przez bramę przebiega szpieg. Widać go trzy sekundy, a potem składasz z pamięci jego portret.',
  scoring: 'Punkt za każdą zgodną rzecz, a za komplet premia dla najszybszych. Kto odda portret, podmienia komuś jedną rzecz.',
  controls: [
    { keys: ['Mysz'], text: 'wybór rzeczy' },
    { keys: ['1–5'], text: 'rzecz z podświetlonego rzędu' },
    { keys: ['↑', '↓'], text: 'inny rząd' },
    { keys: ['Enter'], text: 'oddanie portretu' },
  ],
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Rywale',
  difficulty: { easy: 'Rezerwiści', normal: 'Zawodowi', hard: 'Kontrwywiad' },
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  next: 'Dalej',
  giveUp: 'Poddaję się',
  paused: 'Pauza',
  resume: 'Graj dalej',
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',

  round: (now: number, all: number) => `Runda ${now} z ${all}`,
  watch: 'Zapamiętaj szpiega',
  twoSpies: 'Będzie ich dwóch, a punkty liczą się podwójnie',
  who: 'Jak wyglądał szpieg?',
  whoLeft: 'Jak wyglądał ten z lewej?',
  whoRight: 'Jak wyglądał ten z prawej?',
  hand: 'Oddaj portret',
  /** Na przycisku, gdy czegoś jeszcze brakuje. */
  missing: (count: number) => (count === 1 ? 'Brakuje 1 rzeczy' : `Brakuje ${count} rzeczy`),
  developing: (seconds: number) => `Zdjęcie się wywołuje: ${seconds} s`,
  photo: 'Ze zdjęcia',
  swapTitle: 'Komu coś podmienić?',
  swapHint: 'Gra wylosuje, co podmieni. Tylko jedną rzecz i tylko raz.',
  waiting: 'Portret oddany',
  waitingHint: 'Czekamy na resztę.',
  handed: 'oddany',
  progress: (done: number, all: number) => `${done} z ${all}`,
  shielded: 'już miał dość',
  swappedYou: (by: string) => `${by} coś Ci podmienia!`,
  youSwapped: (whom: string) => `Podmienione. ${whom} jeszcze nie wie, co.`,
  timeUp: 'Koniec czasu',
  spy: 'Szpieg',
  full: 'komplet',

  youWin: 'Wygrywasz!',
  someoneWins: (name: string) => `Wygrywa ${name}`,
  draw: 'Remis na szczycie',
  yourPlace: (place: number, points: number) => `Twoje miejsce: ${place}. Punkty: ${points}.`,
  columns: { hits: 'Zgodne', full: 'Komplety', swapped: 'Podmiany', points: 'Punkty' },
} as const;

import type { Order } from '../data/rules.ts';

/**
 * Rozkaz na jeden tick. `turn` mówi, którego kursu dotyczy, więc spóźniony nie trafi w następny.
 * `pack` wkłada do walizki rzecz `item`, `open` wybiera cudzą walizkę `whom` do otwarcia (NOBODY to żadna),
 * a `sniff` wysyła psa do walizki gracza `nose`.
 */
export type Input = { turn: number; item: number; pack: boolean; whom: number; open: boolean; nose: number; sniff: boolean };

export type Player = {
  /** Co jest w walizce, albo -1, gdy jeszcze nic. Kto nic nie włożył, ten wiezie skarpety. */
  item: number;
  /** Ile w tym kursie ważyłaby walizka z każdą z trzech rzeczy. */
  kilos: number[];
  /** Czyją walizkę otworzy, NOBODY, gdy żadnej, albo -1, gdy jeszcze nie wie. */
  open: number;
  /** Do czyjej walizki poszedł w tym kursie pies, albo -1. */
  sniff: number;
  dogs: number;
  /** Pieniądze za ten kurs i razem. Można być na minusie. */
  gained: number;
  money: number;
  /** Co woził w poprzednich kursach. */
  history: number[];
  /** Otwarte cudze bimbry, otwarte podpuchy i kursy z własnym bimbrem, którego nikt nie ruszył. */
  found: number;
  fooled: number;
  smuggled: number;
  /** Tyle pierwszych kursów przeleży po zepsutej grochówce. Walizkę pakuje mu wtedy pani Halinka, w skarpety. */
  sick: number;
  /** Ma walizkę z podwójnym dnem ze sklepu. */
  lined: boolean;
};

export type GameEvent =
  | { type: 'go' }
  /** Początek pakowania. */
  | { type: 'order'; round: number }
  | { type: 'packed'; player: number }
  /** Walizki wjeżdżają. */
  | { type: 'belt' }
  | { type: 'chosen'; player: number }
  | { type: 'dog'; player: number; whom: number }
  /** Koniec wybierania. */
  | { type: 'stamp' }
  /** Otwiera się walizka gracza. */
  | { type: 'crack'; player: number; item: number; by: number }
  | { type: 'over' };

export type SmuggleState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'pack' | 'control' | 'reveal' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  orders: Order[];
  /** Walizki w kolejności otwierania podczas okazania. */
  queue: number[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

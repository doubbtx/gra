import type { Kind } from '../data/rules.ts';

/** To, co widać na obudowie, niezależnie od klapek. */
export type Fact =
  | { is: 'odd' | 'even' | 'lamp' | 'nolamp' }
  /** Baterii jest co najmniej tyle. */
  | { is: 'cells'; n: number }
  | { is: 'sticker'; n: number };

export type Case = {
  model: number;
  /** Dwie litery i trzy cyfry numeru. */
  letters: string;
  digits: number[];
  cells: number;
  sticker: number;
  lamp: boolean;
};

export type WireCheck = Fact | { is: 'none' | 'two' | 'first' | 'last'; color: number };
export type Cut = { at: 'nth'; n: number } | { at: 'last' } | { at: 'firstOf' | 'lastOf'; color: number };
/** Każda strona to zasady jednej klapki w jednym wzorze bomby. */
export type Page =
  | { kind: 'contents' }
  | { kind: 'joke'; n: number }
  | { kind: 'wires'; model: number; rules: { when: WireCheck; cut: Cut }[]; other: Cut }
  | { kind: 'dial'; model: number; start: 'first' | 'last' | 'cells'; steps: { when: Fact | null; add: number }[] }
  | { kind: 'signs'; model: number; columns: number[][] }
  | { kind: 'button'; model: number; digits: number[]; word: number; always: number }
  /** `table[lampka][gwiazdka]`. */
  | { kind: 'levers'; model: number; table: ('up' | 'down' | 'fact')[][]; fact: Fact }
  | { kind: 'crank'; model: number; add: number; when: Fact; more: number; right: boolean; swap: number };
export type PageOf<K extends Kind> = Extract<Page, { kind: K }>;

export type Part =
  | { kind: 'wires'; wires: number[] }
  | { kind: 'dial' }
  | { kind: 'signs'; signs: number[] }
  | { kind: 'button'; word: number; light: number }
  | { kind: 'levers'; lamps: boolean[]; stars: boolean[] }
  | { kind: 'crank'; knob: number };

export type Strip = 'plate' | 'cells' | 'sticker' | 'lamp';
export type Bomb = { box: Case; sides: (Part | null)[]; strips: Strip[] };

export type Input = {
  /** Otwarta strona instrukcji i bok, na który się patrzy. */
  page: number;
  side: number;
  /** Próba na klapce: przecięty kabel, ustawiona liczba, wciśnięty znak, obroty korby. `bomb` pilnuje, żeby spóźniona nie trafiła w następną bombę. */
  act: boolean;
  part: number;
  value: number;
  bomb: number;
  prank: boolean;
  what: number;
  whom: number;
};

export type Player = {
  points: number;
  /** Rozbrojone klapki, całe bomby i wybuchy. */
  hits: number;
  bombs: number;
  falls: number;
  /** Która to bomba tej osoby i ile ticków ma na zegarze. */
  bomb: number;
  fuse: number;
  /** Boki, które już są rozbrojone, i kable, które są przecięte, w bitach. */
  solved: number;
  cut: number;
  /** Ile znaków wciśnięto dobrze po kolei. */
  pressed: number;
  /** Do tego ticku bomba jest zablokowana po pomyłce. */
  lock: number;
  /** Do tego ticku czeka się na bombę. Zero, gdy bomba stoi na biurku. */
  wait: number;
  /** Czeka, bo wybuchło. */
  sooty: boolean;
  page: number;
  side: number;
  charges: number;
  torn: number;
  tornUntil: number;
  darkUntil: number;
  safeUntil: number;
  /** Bezpiecznik ze sklepu: pierwsza pomyłka przy każdej bombie nic nie kosztuje. */
  gear: boolean;
  shield: boolean;
};

export type GameEvent =
  | { type: 'start' | 'last' | 'over' }
  | { type: 'cut'; player: number; side: number; value: number }
  | { type: 'press'; player: number; side: number; value: number }
  | { type: 'safe' | 'wrong'; player: number; side: number; shield: boolean }
  | { type: 'defused' | 'boom' | 'next'; player: number }
  | { type: 'prank'; player: number; on: number; what: number };

export type BombState = { tick: number; phase: 'play' | 'over'; phaseEndsAt: number; seed: number; players: Player[]; events: GameEvent[] };

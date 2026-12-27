/**
 * Rozkaz na jeden tick. `turn` mówi, którego szyfru dotyczy, więc spóźniony nie trafi w następny.
 * `value` to cała próba w jednej liczbie razem z tym, czy meldunek ma być fałszywy. Składa ją `packed`.
 */
export type Input = { turn: number; value: number; send: boolean };

export type Report = {
  /** Ile znaków jest w szyfrze i ile z nich stoi na swoim miejscu. */
  good: number;
  placed: number;
};

export type Try = {
  /** Numery klawiszy. */
  keys: number[];
  at: number;
  /** Odpowiedź maszyny litera po literze, tylko dla nadawcy: 2 to na swoim miejscu, 1 to gdzie indziej, a 0 to nie ma jej w szyfrze. */
  marks: number[];
  /** Co naprawdę odpowiedziała maszyna i co zobaczyli inni. Różnią się tylko w fałszywym meldunku. */
  truth: Report;
  shown: Report;
};

export type Player = {
  tries: Try[];
  /** Ile prób i fałszywych meldunków ma jeszcze na ten szyfr. */
  left: number;
  fakes: number;
  /** Od tego ticku maszyna przyjmie następną próbę. */
  readyAt: number;
  /** Który złamał szyfr: 1, 2, 3… albo 0, gdy jeszcze nie. */
  cracked: number;
  /** Klawisz, którego na pewno nie ma w szyfrze, albo -1. Ze ściągi ze sklepu. */
  tip: number;
  tipped: boolean;
  sick: number;
  gained: number;
  points: number;
  /** Złamane szyfry, osoby nabrane fałszywym meldunkiem i ile razy samemu dało się nabrać. */
  solved: number;
  fooled: number;
  duped: number;
};

export type GameEvent =
  | { type: 'go' }
  /** Zapowiedź szyfru. */
  | { type: 'cipher'; round: number }
  | { type: 'start' }
  | { type: 'try'; player: number; placed: number; fake: boolean }
  | { type: 'cracked'; player: number; place: number }
  | { type: 'reveal' }
  | { type: 'lies'; count: number }
  | { type: 'points' }
  | { type: 'over' };

export type EnigmaState = {
  version: 1;
  tick: number;
  phase: 'countdown' | 'ready' | 'crack' | 'reveal' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  code: number[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

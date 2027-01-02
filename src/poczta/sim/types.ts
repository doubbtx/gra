import type { Kind } from '../data/rules.ts';

export type Input = {
  grab: boolean;
  /** Numer paczki pod myszą przy łapaniu, a przy stemplu osobno. */
  pick: number;
  stamp: boolean;
  mark: number;
};

export type Pack = {
  id: number;
  kind: Kind;
  /** Która wersja wyglądu, ważne dla bomb. */
  look: number;
  /** Nic nie wystaje, więc trzeba zgadywać albo czekać na prześwietlenie. */
  plain: boolean;
  /** Miejsce na taśmie od 0 do 1 i rząd. */
  x: number;
  lane: number;
  born: number;
  /** Od kiedy widać, co jest w środku, albo 0. */
  seenAt: number;
  /** Kto przykleił fałszywe „od mamy”. */
  fake: number;
  /** Kto już po nią sięga i kiedy ją będzie miał. */
  by: number;
  takeAt: number;
};

/** Łapa w drodze: po paczkę, ze stemplem albo spóźniona. */
export type Reach = { way: 'grab' | 'stamp' | 'late'; pack: number; at: number; x: number; lane: number };

export type Player = {
  points: number;
  /** Dobre paczki z rzędu i kiedy seria zgaśnie. */
  run: number;
  runUntil: number;
  /** Do tego ticku łapa jest zajęta. */
  busyUntil: number;
  /** Do tego ticku otrząsa się po paskudztwie. */
  stunUntil: number;
  stampAt: number;
  reach: Reach | null;
  good: number;
  bad: number;
  dark: number;
  late: number;
  fooled: number;
  best: number;
  gear: boolean;
};

export type GameEvent =
  | { type: 'go' }
  | { type: 'reach'; player: number }
  | { type: 'take'; player: number; pack: number; kind: Kind; points: number; /** Ile z tego dostał ten, kto przykleił serduszko. */ reward: number; times: number; dark: boolean; fake: number; x: number; lane: number }
  /** `late`: o ile ticków wcześniej sięgnął ktoś inny. */
  | { type: 'late'; player: number; by: number; late: number }
  | { type: 'stamp'; player: number; pack: number }
  | { type: 'scan'; pack: number; good: boolean }
  /** Druga zmiana: taśma przyspiesza. */
  | { type: 'shift' }
  | { type: 'last' }
  | { type: 'end' }
  | { type: 'over' };

export type PocztaState = {
  tick: number;
  phase: 'ready' | 'play' | 'end' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  players: Player[];
  packs: Pack[];
  next: number;
  /** Ile paczki już się uzbierało do wyjechania i gdzie ostatnio która jechała. */
  due: number;
  lane: number;
  way: 1 | -1;
  /** Ile razy szybciej niż na początku jedzie teraz taśma. Zero, gdy stoi. */
  pace: number;
  /** Ile taśma już przejechała, żeby widok mógł ją przesuwać. */
  rolled: number;
  events: GameEvent[];
};

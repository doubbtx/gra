/** Klik i numer haka, pod którym się łapie. */
export type Input = { grab: boolean; hook: number };

export type Kind = 'stick' | 'gold' | 'grenade' | 'extra';
/** Rzecz na łuku. `at` to tick, w którym magnes ją puści. `extra` wisi tylko u tych, którym dołożył ją rywal. */
export type Item = { hook: number; kind: Kind; at: number };

/** Co się stało z rzeczą: jeszcze nic, złapana, upuszczona, wybuchła w ręce. */
export type Fate = 'none' | 'got' | 'lost' | 'boom';

export type Player = {
  points: number;
  /** Punkty tylko z tej serii. */
  round: number;
  /** Los każdej rzeczy z łuku i punkty za nią, w kolejności z `items`. */
  fates: Fate[];
  worth: number[];
  /** Do tego ticku dłoń jest zaciśnięta, a `stunned` mówi, że po granacie. */
  lockUntil: number;
  stunned: boolean;
  /** Ostatni hak, po który sięgnął, i kiedy. */
  hook: number;
  grabAt: number;
  extra: boolean;
  /** Do tabeli. */
  caught: number;
  high: number;
  gold: number;
  full: number;
  empty: number;
  booms: number;
  /** Najszybsze złapanie, w tickach. Zero, gdy nic jeszcze nie złapał. */
  fastest: number;
  gear: boolean;
};

export type GameEvent =
  | { type: 'round'; round: number }
  | { type: 'go' }
  /** Magnes puszcza. Przy `extra` leci tylko u tych, którzy to mają. */
  | { type: 'drop'; item: number; hook: number; kind: Kind }
  | { type: 'twitch'; hook: number }
  /** Ktoś wyciąga rękę. Co złapał, mówi zdarzenie obok. */
  | { type: 'reach'; player: number; hook: number }
  | { type: 'catch'; player: number; item: number; hook: number; points: number; high: number; first: boolean; ticks: number }
  | { type: 'empty'; player: number; hook: number }
  | { type: 'boom'; player: number; item: number; hook: number; points: number }
  | { type: 'lost'; player: number; item: number; hook: number }
  | { type: 'full'; player: number; points: number }
  | { type: 'score'; full: number[] }
  | { type: 'over' };

export type PalkiState = {
  tick: number;
  phase: 'intro' | 'play' | 'show' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  round: number;
  items: Item[];
  twitches: { hook: number; at: number }[];
  /** Kto pierwszy złapał złotą w tej serii, albo -1. */
  goldBy: number;
  /** Kto w poprzedniej serii miał komplet. Prowadzący dostają za to granat. */
  senders: number[];
  players: Player[];
  rng: number;
  events: GameEvent[];
};

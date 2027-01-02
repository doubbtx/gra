export type Input = {
  /** Które karty ma wybrane: suma bitów, najniższy to pierwsza od lewej. */
  touch: number;
  /** Nad którą kartą trzyma rękę, od 1. Zero to żadna. */
  over: number;
  lay: boolean;
  call: boolean;
  kick: boolean;
  whom: number;
};

/** Ruch: zakryte karty jednej osoby. `bare` to numer tej, która leży odkryta, albo -1. */
export type Lay = { player: number; cards: number[]; tick: number; took: number; bare: number };

export type Player = {
  /** Karty od lewej. -1 to miejsce po położonej. */
  hand: number[];
  touch: number;
  over: number;
  /** Karty z ręki, które widzą wszyscy, i do kiedy. */
  bare: { slot: number; until: number }[];
  /** Do tego ticku boli go kostka. */
  numb: number;
  kicks: number;
  /** Ile razy już pociągał i która komora jest pełna. Bębna nikt nie kręci od nowa. */
  pulls: number;
  bullet: number;
  out: boolean;
  points: number;
  caught: number;
  hits: number;
  wrong: number;
  /** Fałszywe karty, które przeszły. */
  lies: number;
  kicked: number;
  ace: boolean;
  /** Ile pierwszych rozdań przesiedzi w latrynie i czy właśnie tam jest. */
  sick: number;
  away: boolean;
  /** Tick, w którym ostatnio przespał kolejkę. */
  napped: number;
  /** Czy zgłasza „Ściema!” do ostatniego ruchu i ile razy miał rację. */
  doubt: boolean;
  nose: number;
};

export type Check = { by: number; on: number; lie: boolean; loser: number; dead: boolean };

/** Każde zdarzenie mówi, przy którym stole się stało. -1 to zdarzenie dla wszystkich. */
export type GameEvent = { table: number } & (
  | { type: 'start' }
  | { type: 'deal' }
  | { type: 'touch'; player: number }
  | { type: 'lay'; player: number; count: number }
  | { type: 'call'; player: number; on: number }
  | { type: 'flip'; card: number }
  | { type: 'verdict'; lie: boolean; on: number; by: number }
  | { type: 'gun'; player: number }
  | { type: 'dark'; player: number }
  | { type: 'click'; player: number }
  | { type: 'shot'; player: number }
  | { type: 'kick'; player: number; on: number; hand: boolean }
  | { type: 'nap'; player: number }
  | { type: 'doubt'; player: number; on: boolean }
  /** Policzone rozdanie: karty są w `past` tego stołu. */
  | { type: 'settle' }
  /** Dzwonek na przesiadkę, a potem nowe miejsca. */
  | { type: 'bell' }
  | { type: 'seats' }
  | { type: 'last' }
  | { type: 'over' }
);

/** Jeden stół. Każdy gra własne rozdania i własnym tempem. */
export type Table = {
  /** Kto przy nim siedzi, w kolejności ruchów. */
  seats: number[];
  /** `done` to koniec kart przed przesiadką: leżą odkryte i czeka się na resztę stołów. */
  phase: 'deal' | 'turn' | 'check' | 'done';
  phaseAt: number;
  phaseEndsAt: number;
  deal: number;
  /** O jakim stopniu teraz mówią wszyscy. */
  rank: number;
  /** Ile kart jest w tym rozdaniu i ile z nich pasuje. */
  deck: number;
  good: number;
  /** Czyj ruch. -1, gdy nikt już nie ma kart albo zadzwonił dzwonek. */
  turn: number;
  pile: Lay[];
  /** Poprzednie rozdanie: karty odkrywa się dopiero po nim i wtedy widać, kto kłamał. `gains` to punkty każdego za to rozdanie. */
  past: { rank: number; pile: Lay[]; gains: number[] } | null;
  check: Check | null;
};

export type LiarState = {
  tick: number;
  phase: 'play' | 'over';
  /** To samo co `endsAt`, tylko pod nazwą, której szuka sieć. */
  phaseEndsAt: number;
  endsAt: number;
  events: GameEvent[];
  rng: number;
  /** Kiedy zadzwoni dzwonek i czy już zadzwonił, więc stoły tylko kończą, co zaczęły. */
  bellAt: number;
  closing: boolean;
  tables: Table[];
  /** Kto przy którym stole siedział w kolejnych częściach partii. */
  seated: number[][];
  players: Player[];
};

/** To, co widać od jednego stołu. Czytają to boty, widok i napisy. */
export type Seen = Omit<Table, 'phase'> & Pick<LiarState, 'tick' | 'endsAt' | 'bellAt' | 'closing' | 'players'> & { phase: Table['phase'] | 'over' };

export type Input = {
  /** Skok, a przy korbie zawrócenie osi. */
  jump: boolean;
  /** Trzymane kucanie. Przy korbie samo wciśnięcie przestawia wysokość najbliższego szlabanu. */
  duck: boolean;
};

export type Arm = {
  id: number;
  /** Miejsce na osi, ułamek obrotu. */
  at: number;
  /** Nisko, czyli do skakania. */
  low: boolean;
  /** Od tego ticku uderza. Wcześniej wysuwa się z podłogi. */
  from: number;
  /** Kiedy zmieni wysokość, albo 0. */
  swapAt: number;
  /** Kto ostatnio przestawił to ramię i do kiedy to jego zasługa. */
  by: number;
  byUntil: number;
};

export type Player = {
  in: boolean;
  /** Odbicie i lądowanie. W powietrzu, dopóki `tick < landAt`. */
  jumpAt: number;
  landAt: number;
  /** Kiedy ostatnio wciśnięty był skok, żeby zdążyć go wykonać po lądowaniu. */
  wantAt: number;
  duck: boolean;
  duckAt: number;
  outAt: number;
  /** Kto odpadł, od tego ticku może kręcić korbą. */
  crankAt: number;
  points: number;
  /** Punkty z tej rundy. */
  gain: number;
  close: number;
  passed: number;
  cranked: number;
  rounds: number;
  /** Kask ze sklepu: jeszcze cały. */
  helmet: boolean;
};

export type GameEvent =
  | { type: 'round'; round: number }
  | { type: 'go' }
  | { type: 'jump'; player: number }
  | { type: 'land'; player: number; slam: boolean }
  | { type: 'pass'; player: number; arm: number; low: boolean; close: boolean }
  /** `off`: o ile ticków za późno był ruch, a -1, gdy go wcale nie było. */
  | { type: 'hit'; player: number; arm: number; low: boolean; by: number; way: 1 | -1; off: number }
  | { type: 'helmet'; player: number }
  | { type: 'arm'; arm: number }
  | { type: 'warn'; trick: 'flip' | 'lift' | 'jerk'; arm: number; by: number }
  | { type: 'trick'; trick: 'flip' | 'lift' | 'jerk'; arm: number; by: number }
  | { type: 'score'; gains: number[]; last: number }
  | { type: 'over' };

export type SzlabanState = {
  tick: number;
  phase: 'ready' | 'play' | 'show' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  round: number;
  players: Player[];
  /** Obrót osi, kierunek i obecna prędkość jako część pełnej. */
  angle: number;
  way: 1 | -1;
  power: number;
  arms: Arm[];
  /** Zawrócenie: kiedy, czyje i do kiedy to jego zasługa. */
  flipAt: number;
  flipBy: number;
  flipUntil: number;
  jerkAt: number;
  jerkUntil: number;
  /** Kiedy szlaban sam coś wymyśli i od kiedy wolno następną sztuczkę. */
  trickAt: number;
  freeAt: number;
  events: GameEvent[];
};

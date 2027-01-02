export type Input = {
  /** Trzymane: głowa wystaje. */
  up: boolean;
  hit: boolean;
  aim: number;
  decoy: boolean;
};

export type Player = {
  points: number;
  /** Ile wystaje z dziury: 0 schowany, 1 cały. */
  out: number;
  /** Pula, która przepadnie od łopaty, i od ilu ticków rośnie. */
  pot: number;
  ripe: number;
  /** Łopata w drodze: na kogo i kiedy spadnie. */
  target: number;
  swingAt: number;
  landAt: number;
  /** Do tego ticku musi stać na widoku, bo machnął. */
  openUntil: number;
  stunUntil: number;
  decoyAt: number;
  /** Od którego ticku można znowu wystawić hełm. */
  nextDecoy: number;
  /** Raz na partię łopata odbija się od garnka. */
  helmet: boolean;
  hits: number;
  bonked: number;
  fooled: number;
  /** Największa schowana pula. */
  best: number;
};

export type GameEvent =
  | { type: 'go' }
  /** `dropped`: ile pogubił po drodze, bo uciekał przed łopatą. */
  | { type: 'bank'; player: number; points: number; dropped: number }
  | { type: 'scoop'; player: number; target: number; points: number }
  | { type: 'swing'; player: number; target: number }
  | { type: 'bonk'; player: number; target: number; stolen: number; lost: number }
  /** `late`: o ile ticków wcześniej ofiara zdążyła się schować, albo -1, gdy nikogo tam nie było. */
  | { type: 'miss'; player: number; target: number; late: number }
  | { type: 'fooled'; player: number; target: number }
  | { type: 'helmet'; player: number; target: number }
  | { type: 'decoy'; player: number }
  | { type: 'last' }
  | { type: 'end' }
  | { type: 'over' };

export type LopataState = {
  tick: number;
  phase: 'ready' | 'play' | 'end' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  players: Player[];
  /** Kiedy kto ostatnio zniknął pod ziemią, żeby powiedzieć bijącemu, ile zabrakło. */
  hidAt: number[];
  /** Zgubione punkty leżą przy dziurze, dopóki nie spadnie na nią łopata. */
  spill: number[];
  events: GameEvent[];
};

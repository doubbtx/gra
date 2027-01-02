/** Kierunek lotu wskazany myszą to `x`, `y`, `z`. Same zera znaczą „leć, jak lecisz”. */
export type Input = { x: number; y: number; z: number; gas: number; fire: boolean; roll: boolean; drop: boolean };

/** `fly` leci, `wreck` spada i jeszcze trochę steruje, a `gone` czeka na nowy samolot. */
export type How = 'fly' | 'wreck' | 'gone';

export type Player = {
  x: number;
  y: number;
  z: number;
  /** Przód samolotu, długości jeden. */
  fx: number;
  fy: number;
  fz: number;
  /** Skręt w tym ticku, prostopadły do przodu. */
  tx: number;
  ty: number;
  tz: number;
  /** Przechył na bok: dodatni w prawo. To tangens kąta, bo symulacja nie zna sinusów. */
  bank: number;
  v: number;
  how: How;
  /** Tick, w którym zaczął się obecny `how`. */
  since: number;
  /** Który to już samolot. */
  plane: number;
  hp: number[];
  /** Do tego ticku nikt go nie trafi: świeżo wystartował. */
  safe: number;
  heat: number;
  /** Tick, w którym zacięty karabin znowu działa. */
  jammed: number;
  /** Tick, w którym zaczęła się ostatnia beczka, i jej strona. */
  rolled: number;
  rollSide: number;
  bag: boolean;
  /** Do tego ticku ma mąkę na szybie. */
  blind: number;
  /** Kto i kiedy ostatnio go trafił. */
  by: number;
  byAt: number;
  fixed: number;
  cut: number;
  cooler: boolean;
  points: number;
  downs: number;
  parts: number;
  rams: number;
  falls: number;
};

export type Shot = { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number; left: number };
export type Puff = { x: number; y: number; z: number; owner: number; until: number };

export type GameEvent =
  | { type: 'start' }
  | { type: 'over' }
  | { type: 'shot'; player: number }
  | { type: 'jam'; player: number }
  | { type: 'hurt'; player: number; by: number; part: number }
  | { type: 'off'; player: number; by: number; part: number }
  /** Zestrzelony, ale jeszcze spada. `by` to -1, gdy sam sobie winien. */
  | { type: 'down'; player: number; by: number }
  | { type: 'ram'; player: number; whom: number }
  | { type: 'crash'; player: number }
  | { type: 'spawn'; player: number }
  | { type: 'roll'; player: number }
  | { type: 'bag'; player: number }
  | { type: 'drop'; player: number }
  | { type: 'blind'; player: number; by: number }
  | { type: 'fix'; player: number; part: number };

export type PlanesState = {
  tick: number;
  phase: 'ready' | 'play' | 'over';
  phaseEndsAt: number;
  rng: number;
  players: Player[];
  shots: Shot[];
  puffs: Puff[];
  /** Tick, w którym nad kuchnią znowu wisi worek. */
  flour: number[];
  events: GameEvent[];
};

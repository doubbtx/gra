import type { MarkKind } from '../data/rules.ts';

export type Input = {
  /** W którą stronę mapy pchnąć działo. Północ to ujemne `moveY`. */
  moveX: number;
  moveY: number;
  /** Dokąd kręcić korbami: kierunek lufy (długości 1) i odległość w kratkach. */
  dirX: number;
  dirY: number;
  reach: number;
  act: boolean;
  trick: boolean;
  soft: boolean;
};
export type Phase = 'ready' | 'fight' | 'calm' | 'files' | 'over';
export type Point = { readonly x: number; readonly y: number };
export type Mark = Point & { readonly kind: MarkKind };
export type Player = {
  x: number;
  y: number;
  /** Stanowisko, z którego się wyszło, i to, na które się pcha. -1, gdy działo stoi. */
  from: number;
  to: number;
  /** Kierunek lufy, długości 1, i odległość celu. */
  dx: number;
  dy: number;
  reach: number;
  /** Ile ticków ładowania zostało. Dopóki się ładuje, działa nie da się ruszyć. */
  load: number;
  crackers: number;
  crackAt: number;
  sneezeAt: number;
  rolled: number;
  felt: boolean;
  sick: number;
  /** Tick, w którym przyjedzie nowe działo. 0, gdy działo jest całe. */
  backAt: number;
  points: number;
  kills: number;
  downs: number;
  shots: number;
  fooled: number;
  sneezes: number;
};
/** Błysk. `glowX` i `glowY` to miejsce, w którym go widać, a huk idzie z prawdziwego. */
export type Flash = { readonly id: number; readonly by: number; readonly kind: 'shot' | 'cracker' | 'sneeze'; readonly x: number; readonly y: number; readonly glowX: number; readonly glowY: number; readonly at: number };
export type Flight = { readonly id: number; readonly by: number; readonly what: 'shell' | 'cracker'; readonly x: number; readonly y: number; readonly toX: number; readonly toY: number; readonly at: number; readonly land: number; readonly lure: number };
/** Wpis do akt: strzał, który już spadł. `on` to rozwalony, a `lure` to ten, na czyją petardę strzelający się nabrał. */
export type Shot = { readonly by: number; readonly x: number; readonly y: number; readonly toX: number; readonly toY: number; readonly at: number; readonly land: number; readonly on: number; readonly onX: number; readonly onY: number; readonly lure: number };
/** Gdzie kto był. Między dwoma wpisami z `up` działo jedzie prosto. Po wpisie bez `up` nie ma go aż do następnego. */
export type Step = { readonly id: number; readonly at: number; readonly x: number; readonly y: number; readonly up: boolean };
export type Lure = { readonly by: number; readonly x: number; readonly y: number; readonly at: number; readonly fooled: readonly number[] };

export type GameEvent =
  | { type: 'ready' }
  | { type: 'go' }
  | { type: 'calm' }
  | { type: 'files' }
  | { type: 'verdict' }
  | { type: 'over' }
  | { type: 'shot'; by: number }
  | { type: 'flash'; id: number; by: number; kind: Flash['kind'] }
  | { type: 'throw'; by: number }
  | { type: 'push'; by: number }
  | { type: 'stop'; by: number }
  | { type: 'squeak'; by: number; x: number; y: number }
  | { type: 'sneeze'; by: number }
  /** Pocisk spadł. Nikt nie dowiaduje się, czy trafił: mówi o tym dopiero telefon. */
  | { type: 'land'; by: number; x: number; y: number }
  | { type: 'silent'; on: number; by: number }
  | { type: 'back'; player: number };

export type FogState = {
  tick: number;
  phase: Phase;
  phaseAt: number;
  phaseEndsAt: number;
  rng: number;
  w: number;
  h: number;
  /** Tick, w którym padła komenda „Ognia!”. */
  fightAt: number;
  spots: readonly Point[];
  marks: readonly Mark[];
  players: Player[];
  flights: Flight[];
  flashes: Flash[];
  serial: number;
  /** Akta. Te trzy listy tylko rosną i nikt nie zmienia w nich wpisów, więc kopia stanu bierze je bez kopiowania. */
  shots: readonly Shot[];
  steps: readonly Step[];
  lures: readonly Lure[];
  events: GameEvent[];
};

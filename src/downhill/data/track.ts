/**
 * Odcinki trasy. Każdy to lista łuków i lista rzeczy na drodze. `x` jest w ułamkach połowy szerokości, od -1 do 1,
 * a `y` w metrach od początku odcinka. Połowa odcinków wychodzi w lustrze, więc bok nie ma znaczenia.
 */
export type Kind = 'bale' | 'rock' | 'crate' | 'bar' | 'ramp' | 'gap' | 'plank' | 'truck' | 'cow' | 'train' | 'wall' | 'side';
export type Piece = { kind: Kind; y: number; x?: number; w?: number; long?: number; v?: number; up?: number };
export type PartKey = 'start' | 'meadow' | 'gates' | 'bends' | 'fork' | 'column' | 'bridge' | 'cows' | 'train' | 'market' | 'tunnel' | 'quarry' | 'goal';
export type Part = {
  key: PartKey;
  long: number;
  /** Łuki: ile metrów i jak ostro (1 podzielone przez promień, w prawo na plus). Reszta jest prosta. */
  bends: readonly (readonly [long: number, bend: number])[];
  drop: number;
  /** Połowa szerokości drogi. */
  half: number;
  /** Po której stronie nie ma płotu, tylko przepaść. */
  open?: -1 | 1;
  /** Rozjazd: od którego do którego metra i ile razy krócej jest po prawej. */
  fork?: readonly [from: number, to: number, rate: number];
  things: readonly Piece[];
};

const R = (radius: number) => 1 / radius;

export const START: Part = { key: 'start', long: 110, bends: [[60, 0], [50, R(260)]], drop: 0.13, half: 7.5, things: [{ kind: 'crate', y: 92, x: -0.5 }, { kind: 'crate', y: 92, x: 0.5 }] };
export const GOAL: Part = { key: 'goal', long: 120, bends: [[40, -R(220)], [80, 0]], drop: 0.11, half: 7.5, things: [{ kind: 'bale', y: 42, x: -0.6 }, { kind: 'bale', y: 42, x: 0.6 }, { kind: 'bale', y: 62, x: 0 }] };

export const PARTS: readonly Part[] = [
  {
    key: 'meadow', long: 150, drop: 0.09, half: 7.5, bends: [[50, R(150)], [60, -R(120)], [40, R(200)]],
    things: [
      { kind: 'side', y: 10, x: 1 },
      { kind: 'bale', y: 25, x: -0.55 }, { kind: 'bale', y: 25, x: 0.2 }, { kind: 'rock', y: 52, x: 0.55 }, { kind: 'bale', y: 52, x: -0.15 },
      { kind: 'crate', y: 78, x: -0.75 }, { kind: 'rock', y: 78, x: -0.35 }, { kind: 'bale', y: 80, x: 0.5 }, { kind: 'rock', y: 108, x: 0 }, { kind: 'bale', y: 112, x: 0.7 }, { kind: 'bale', y: 130, x: -0.5 },
    ],
  },
  {
    key: 'gates', long: 170, drop: 0.1, half: 7, bends: [[60, 0], [50, R(170)], [60, 0]],
    things: [
      { kind: 'bar', y: 38, x: -0.5, w: 0.5 }, { kind: 'crate', y: 50, x: -0.5 }, { kind: 'bar', y: 84, x: 0.5, w: 0.5 }, { kind: 'rock', y: 84, x: -0.7 },
      { kind: 'bar', y: 134, x: 0, w: 1 }, { kind: 'crate', y: 148, x: -0.4 }, { kind: 'crate', y: 148, x: 0.4 }, { kind: 'side', y: 120, x: -1 },
    ],
  },
  {
    key: 'bends', long: 190, drop: 0.12, half: 6.5, open: 1, bends: [[20, 0], [50, -R(52)], [15, 0], [55, R(50)], [15, 0], [35, -R(60)]],
    things: [{ kind: 'rock', y: 48, x: -0.55 }, { kind: 'bale', y: 78, x: 0.1 }, { kind: 'rock', y: 112, x: 0.1 }, { kind: 'crate', y: 112, x: 0.72 }, { kind: 'bale', y: 145, x: -0.5 }],
  },
  {
    // Po lewej dookoła, po prawej krócej, ale przez szlaban i skocznię nad dziurą.
    key: 'fork', long: 190, drop: 0.1, half: 8.5, bends: [[40, 0], [60, R(190)], [60, -R(190)], [30, 0]], fork: [44, 160, 1.16],
    things: [
      { kind: 'wall', y: 44, x: 0, w: 0.14, long: 116 },
      { kind: 'bale', y: 74, x: -0.75 }, { kind: 'bale', y: 100, x: -0.35 }, { kind: 'bale', y: 128, x: -0.7 }, { kind: 'crate', y: 128, x: -0.35 },
      { kind: 'bar', y: 72, x: 0.57, w: 0.43 }, { kind: 'ramp', y: 110, x: 0.57, w: 0.3, up: 1.4 }, { kind: 'gap', y: 111, x: 0.57, w: 0.43, long: 9 }, { kind: 'rock', y: 142, x: 0.4 },
    ],
  },
  {
    // Kolumna ciężarówek. Jedna ma opuszczoną klapę, więc wjeżdża się po niej na dach.
    key: 'column', long: 210, drop: 0.09, half: 7.5, bends: [[70, 0], [70, R(230)], [70, 0]],
    things: [
      { kind: 'truck', y: 50, x: -0.62, v: 7, long: 120 }, { kind: 'truck', y: 62, x: 0.05, v: 7, long: 120, up: 1 }, { kind: 'truck', y: 50, x: 0.7, v: 7, long: 120 },
      { kind: 'truck', y: 84, x: -0.35, v: 7, long: 120, up: 1 }, { kind: 'truck', y: 84, x: 0.42, v: 7, long: 120 }, { kind: 'side', y: 30, x: 1 },
    ],
  },
  {
    // Zerwany most: dwie skocznie i wąska kładka.
    key: 'bridge', long: 150, drop: 0.1, half: 7.5, bends: [[50, 0], [100, 0]],
    things: [
      { kind: 'bale', y: 30, x: 0.1 }, { kind: 'ramp', y: 70, x: -0.55, w: 0.24, up: 1.5 }, { kind: 'ramp', y: 70, x: 0.15, w: 0.2, up: 1.5 }, { kind: 'gap', y: 72, x: 0, w: 1, long: 11 }, { kind: 'plank', y: 72, x: 0.78, w: 0.17, long: 11 },
      { kind: 'crate', y: 104, x: -0.55 }, { kind: 'rock', y: 110, x: 0.6 }, { kind: 'bale', y: 126, x: -0.1 },
    ],
  },
  {
    key: 'cows', long: 150, drop: 0.08, half: 7.5, bends: [[60, -R(200)], [90, R(260)]],
    things: [
      { kind: 'cow', y: 40, x: 0, w: 0.8, v: 2.4 }, { kind: 'cow', y: 62, x: -0.2, w: 0.7, v: 3.1 }, { kind: 'cow', y: 84, x: 0.2, w: 0.75, v: 2.2 }, { kind: 'cow', y: 108, x: 0, w: 0.85, v: 3.6 },
      { kind: 'crate', y: 84, x: 0 }, { kind: 'bale', y: 128, x: -0.6 }, { kind: 'side', y: 16, x: -1 },
    ],
  },
  {
    // Przejazd: pociąg co chwilę, a po prawej skocznia nad torami.
    key: 'train', long: 160, drop: 0.1, half: 7, bends: [[30, 0], [40, R(170)], [90, 0]],
    things: [{ kind: 'rock', y: 42, x: -0.3 }, { kind: 'bale', y: 60, x: 0.35 }, { kind: 'ramp', y: 92, x: 0.6, w: 0.24, up: 1.9 }, { kind: 'train', y: 98, v: 330, long: 150 }, { kind: 'bale', y: 128, x: -0.2 }, { kind: 'crate', y: 134, x: 0.55 }],
  },
  {
    key: 'market', long: 160, drop: 0.11, half: 5.6, bends: [[40, 0], [30, R(70)], [40, 0], [30, -R(70)], [20, 0]],
    things: [
      { kind: 'bale', y: 22, x: -0.6 }, { kind: 'bale', y: 24, x: 0.62 }, { kind: 'crate', y: 46, x: 0.7 }, { kind: 'rock', y: 58, x: -0.25 }, { kind: 'bar', y: 84, x: 0.35, w: 0.65 },
      { kind: 'bale', y: 104, x: 0.1 }, { kind: 'bale', y: 122, x: -0.6 }, { kind: 'rock', y: 138, x: 0.5 }, { kind: 'side', y: 96, x: 1 },
    ],
  },
  {
    key: 'tunnel', long: 150, drop: 0.11, half: 5.8, bends: [[40, R(140)], [60, 0], [50, -R(140)]],
    things: [{ kind: 'rock', y: 34, x: 0 }, { kind: 'rock', y: 60, x: -0.6 }, { kind: 'rock', y: 60, x: 0.6 }, { kind: 'crate', y: 74, x: 0 }, { kind: 'bar', y: 92, x: -0.4, w: 0.6 }, { kind: 'rock', y: 118, x: 0.1 }],
  },
  {
    // Kamieniołom: po lewej przepaść, a środkiem idą skocznie jedna za drugą.
    key: 'quarry', long: 180, drop: 0.13, half: 7, open: -1, bends: [[40, 0], [60, R(90)], [30, 0], [50, -R(110)]],
    things: [
      { kind: 'ramp', y: 30, x: 0, w: 0.3, up: 1.1 }, { kind: 'crate', y: 48, x: 0 }, { kind: 'rock', y: 48, x: -0.6 }, { kind: 'rock', y: 76, x: 0.5 }, { kind: 'bale', y: 92, x: -0.2 },
      { kind: 'ramp', y: 122, x: 0.45, w: 0.26, up: 1.2 }, { kind: 'rock', y: 136, x: 0.45 }, { kind: 'rock', y: 136, x: -0.25 }, { kind: 'crate', y: 158, x: -0.5 },
    ],
  },
];
/** Tyle odcinków ma jeden zjazd, bez startu i mety. */
export const PARTS_PER_RACE = 8;

import type { Crate, Floor, Point } from '../sim/types.ts';

/**
 * Kierunki od środka magazynu dla pięciu do ośmiu graczy. Parzyste prowadzą do palet, nieparzyste między nie.
 * Pierwsza paleta jest na dole ekranu, u człowieka. Wpisane na sztywno, bo symulacja nie liczy sinusów.
 */
const DIRECTIONS: Record<number, readonly (readonly [number, number])[]> = {
  5: [[0, 1], [-0.587785, 0.809017], [-0.951057, 0.309017], [-0.951057, -0.309017], [-0.587785, -0.809017], [0, -1], [0.587785, -0.809017], [0.951057, -0.309017], [0.951057, 0.309017], [0.587785, 0.809017]],
  6: [[0, 1], [-0.5, 0.866025], [-0.866025, 0.5], [-1, 0], [-0.866025, -0.5], [-0.5, -0.866025], [0, -1], [0.5, -0.866025], [0.866025, -0.5], [1, 0], [0.866025, 0.5], [0.5, 0.866025]],
  7: [[0, 1], [-0.433884, 0.900969], [-0.781831, 0.62349], [-0.974928, 0.222521], [-0.974928, -0.222521], [-0.781831, -0.62349], [-0.433884, -0.900969], [0, -1], [0.433884, -0.900969], [0.781831, -0.62349], [0.974928, -0.222521], [0.974928, 0.222521], [0.781831, 0.62349], [0.433884, 0.900969]],
  8: [[0, 1], [-0.382683, 0.92388], [-0.707107, 0.707107], [-0.92388, 0.382683], [-1, 0], [-0.92388, -0.382683], [-0.707107, -0.707107], [-0.382683, -0.92388], [0, -1], [0.382683, -0.92388], [0.707107, -0.707107], [0.92388, -0.382683], [1, 0], [0.92388, 0.382683], [0.707107, 0.707107], [0.382683, 0.92388]],
};

/** O ile obraca się kierunek przy innej liczbie graczy: cosinus i sinus. Następne kierunki wychodzą z kolejnych obrotów. */
const TURNS: Record<number, readonly [number, number]> = {
  3: [0.5, 0.866025],
  4: [0.707107, 0.707107],
  9: [0.939693, 0.34202],
  10: [0.951057, 0.309017],
  11: [0.959493, 0.281733],
  12: [0.965926, 0.258819],
  13: [0.970942, 0.239316],
  14: [0.974928, 0.222521],
  15: [0.978148, 0.207912],
  16: [0.980785, 0.19509],
};
function directionsFor(players: number): readonly (readonly [number, number])[] | undefined {
  const turn = TURNS[players];
  if (!turn) return DIRECTIONS[players];
  const list: [number, number][] = [[0, 1]];
  const [cos, sin] = turn;
  while (list.length < players * 2) {
    const [x, y] = list.at(-1)!;
    list.push([x * cos - y * sin, x * sin + y * cos]);
  }
  return list;
}

/** Powyżej ośmiu graczy magazyn rośnie o tyle na każdego. Więcej nie, bo postacie robiłyby się na ekranie za małe. */
const WIDER = 30;
/** Skrzynie dalej niż tyle od środka odsuwają się razem ze ścianą, a bliższe tylko trochę. */
const OUTER = 238;

/**
 * Skrzynie jednego gracza: kierunek (0 to jego paleta, 1 to granica z sąsiadem), odległość od środka i przesunięcie w bok.
 * `wave` to numer dostawy z RULES.deliveries.
 */
const SPOTS: readonly { toward: 0 | 1; out: number; side: number; kind: Crate['kind']; wave: number }[] = [
  { toward: 0, out: 300, side: -58, kind: 'box', wave: 0 },
  { toward: 0, out: 300, side: 58, kind: 'box', wave: 0 },
  { toward: 0, out: 238, side: 0, kind: 'box', wave: 0 },
  { toward: 1, out: 300, side: 0, kind: 'box', wave: 0 },
  { toward: 1, out: 130, side: 0, kind: 'heavy', wave: 0 },
  { toward: 0, out: 252, side: -44, kind: 'box', wave: 1 },
  { toward: 0, out: 252, side: 44, kind: 'box', wave: 1 },
  { toward: 1, out: 372, side: 0, kind: 'box', wave: 1 },
  { toward: 0, out: 82, side: 0, kind: 'heavy', wave: 1 },
  { toward: 1, out: 240, side: 0, kind: 'box', wave: 2 },
  { toward: 0, out: 330, side: 0, kind: 'box', wave: 2 },
  { toward: 1, out: 436, side: 0, kind: 'box', wave: 2 },
  { toward: 1, out: 184, side: 0, kind: 'heavy', wave: 2 },
];

/** Magazyn jest okrągły i dla każdego gracza wygląda tak samo, więc żadna paleta nie jest lepsza. */
export function floorFor(players: number): Floor {
  const directions = directionsFor(players);
  const more = Math.max(0, players - 8) * WIDER;
  const far = (out: number) => (out < OUTER ? (out * (OUTER + more)) / OUTER : out + more);
  if (!directions) throw new Error(`Nieobsługiwana liczba graczy: ${players}`);
  const at = (direction: number, distance: number, side = 0): Point => {
    const [x, y] = directions[direction]!;
    const out = far(distance);
    return { x: x * out - y * side, y: y * out + x * side };
  };
  const ids = Array.from({ length: players }, (_, i) => i * 2);
  return {
    radius: far(560),
    docks: ids.map((d) => at(d, 484)),
    pillars: ids.map((d) => ({ ...at(d, 162), r: 24 })),
    crates: ids.flatMap((d) => SPOTS.map((s) => ({ ...at(d + s.toward, s.out, s.side), kind: s.kind, wave: s.wave }))),
  };
}

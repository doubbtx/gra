import type { Crate, Floor, Point } from '../sim/types.ts';

/**
 * Kierunki od środka magazynu dla 5, 6, 7 i 8 graczy. Parzyste prowadzą do palet, nieparzyste między nie.
 * Pierwsza paleta jest na dole ekranu, u człowieka. Wpisane na sztywno, bo symulacja nie liczy sinusów.
 */
const DIRECTIONS: Record<number, readonly (readonly [number, number])[]> = {
  5: [[0, 1], [-0.587785, 0.809017], [-0.951057, 0.309017], [-0.951057, -0.309017], [-0.587785, -0.809017], [0, -1], [0.587785, -0.809017], [0.951057, -0.309017], [0.951057, 0.309017], [0.587785, 0.809017]],
  6: [[0, 1], [-0.5, 0.866025], [-0.866025, 0.5], [-1, 0], [-0.866025, -0.5], [-0.5, -0.866025], [0, -1], [0.5, -0.866025], [0.866025, -0.5], [1, 0], [0.866025, 0.5], [0.5, 0.866025]],
  7: [[0, 1], [-0.433884, 0.900969], [-0.781831, 0.62349], [-0.974928, 0.222521], [-0.974928, -0.222521], [-0.781831, -0.62349], [-0.433884, -0.900969], [0, -1], [0.433884, -0.900969], [0.781831, -0.62349], [0.974928, -0.222521], [0.974928, 0.222521], [0.781831, 0.62349], [0.433884, 0.900969]],
  8: [[0, 1], [-0.382683, 0.92388], [-0.707107, 0.707107], [-0.92388, 0.382683], [-1, 0], [-0.92388, -0.382683], [-0.707107, -0.707107], [-0.382683, -0.92388], [0, -1], [0.382683, -0.92388], [0.707107, -0.707107], [0.92388, -0.382683], [1, 0], [0.92388, 0.382683], [0.707107, 0.707107], [0.382683, 0.92388]],
};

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
  const directions = DIRECTIONS[players];
  if (!directions) throw new Error(`Nieobsługiwana liczba graczy: ${players}`);
  const at = (direction: number, out: number, side = 0): Point => {
    const [x, y] = directions[direction]!;
    return { x: x * out - y * side, y: y * out + x * side };
  };
  const ids = Array.from({ length: players }, (_, i) => i * 2);
  return {
    radius: 560,
    docks: ids.map((d) => at(d, 484)),
    pillars: ids.map((d) => ({ ...at(d, 162), r: 24 })),
    crates: ids.flatMap((d) => SPOTS.map((s) => ({ ...at(d + s.toward, s.out, s.side), kind: s.kind, wave: s.wave }))),
  };
}

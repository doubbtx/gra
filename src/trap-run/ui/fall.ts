import type { TrapKind } from '../sim/types.ts';

// Same liczby, bez three.js, żeby dało się to sprawdzić testem.

/** Upadek po pułapce albo pchnięciu. Czas w tickach, więc pauza i wolny komputer niczego nie rozjadą. */
export type Fall = { how: TrapKind | 'shove'; since: number; /** Ile leci, zanim spadnie. */ air: number; until: number };

/** Generał na torze jest trochę mniejszy niż w Jednym naboju, żeby brzuch zgadzał się z miejscem, które zajmuje w zasadach. */
export const BODY_SCALE = 0.9;
/** Środek ciała, wokół którego generał się przewraca, w metrach nad podeszwami. */
export const CENTRE = 0.95 * BODY_SCALE;
/** Obrys ciała z boku: kule na osi ciała, licząc od jego środka. */
const OUTLINE = [[-0.95, 0], [0, 0.62], [0.62, 0.45], [1.15, 0.32]].map(([at, r]) => [at! * BODY_SCALE, r! * BODY_SCALE] as const);
/** Tyle ticków trwa wstawanie. */
const RISE = 14;
const LYING = -Math.PI / 2;

const ease = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, long: number) => (long > 0 ? Math.min(1, Math.max(0, t / long)) : 1);

/** Najniższe miejsce ciała przechylonego o `tilt`, licząc od jego środka. */
export function reach(tilt: number): number {
  return Math.max(...OUTLINE.map(([at, r]) => r - at * Math.cos(tilt)));
}

/** Przechył w przód (plus) albo na plecy (minus). `calm` wyłącza salto. */
export function tiltOf(fall: Fall, tick: number, calm: boolean): number {
  const t = tick - fall.since;
  const long = fall.until - fall.since;
  if (t >= long) return 0;
  if (fall.how === 'shove') return 0.34 * Math.sin(Math.PI * part(t, long));
  const rise = Math.min(RISE, Math.max(1, long - fall.air));
  const left = long - t;
  if (left < rise) return LYING * ease(left / rise);
  // Mina wyrzuca wysoko, więc starcza czasu na pełne salto. Zawsze kończy się na plecach, w chwili zetknięcia z ziemią.
  const turns = fall.how === 'mine' && !calm ? 1 : 0;
  return (LYING - turns * 2 * Math.PI) * (turns ? part(t, fall.air) : ease(part(t, Math.max(9, fall.air))));
}

/** Wysokość środka ciała nad torem. W powietrzu leci tak jak w zasadach, ale nigdy nie wchodzi pod śnieg. */
export function centreOf(tilt: number, z: number): number {
  return z > 0 ? Math.max(z + CENTRE, reach(tilt)) : z + reach(tilt);
}

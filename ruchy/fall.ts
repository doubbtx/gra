import { turnUp, type Motion } from '../src/ui/moves.ts';

// Same liczby, bez three.js, żeby dało się to sprawdzić testem. Zostały po usuniętym Torze pułapek jako wzór dla kolejnych gier.

export const TICKS_PER_SECOND = 60;
/** Skok i upadek, na których ogląda się ruchy: 44 jednostki to metr, a czas jest w tickach. */
export const RULES = { gravity: 0.44, jumpSpeed: 7.9, landingTicks: 13, iceStunTicks: 52 };

/** Upadek po pułapce albo pchnięciu. Czas w tickach, więc pauza i wolny komputer niczego nie rozjadą. */
export type Fall = { how: 'ice' | 'mine' | 'shove'; since: number; /** Ile leci, zanim spadnie. */ air: number; until: number };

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
  // Przy obrocie ziemi dotyka też dolna krawędź szerokiego munduru.
  const coat = BODY_SCALE * (0.46 * Math.cos(tilt) + 0.66 * Math.abs(Math.sin(tilt)));
  return Math.max(coat, ...OUTLINE.map(([at, r]) => r - at * Math.cos(tilt)));
}

/** Fazę skoku odtwarzamy z prędkości po ostatnim kroku symulacji.
 * Przy skoku w rytmie lądowanie i kolejne wybicie mogą wypaść w jednym ticku. */
export function jumpMotion(vz: number, z: number, landed: number, alpha: number): Motion | undefined {
  if (z > 0 || vz > 0) {
    const elapsed = (RULES.jumpSpeed - vz) / RULES.gravity;
    return { kind: 'jump', at: part(Math.max(0, elapsed - 1 + alpha), 1 + 2 * RULES.jumpSpeed / RULES.gravity) };
  }
  if (landed >= 0 && landed <= RULES.landingTicks) return { kind: 'land', at: part(landed + alpha, RULES.landingTicks) };
  return undefined;
}

const riseTicks = (fall: Fall) => Math.min(RISE, Math.max(1, fall.until - fall.since - fall.air));

export function fallMotion(fall: Fall, tick: number): Motion | undefined {
  if (fall.how === 'shove' || tick >= fall.until) return undefined;
  const left = fall.until - tick;
  const rise = riseTicks(fall);
  return left < rise ? { kind: 'rise', at: 1 - left / rise }
    : { kind: 'fall', at: part(tick - fall.since, Math.max(9, fall.air)) };
}

/** Przechył w przód (plus) albo na plecy (minus). `calm` wyłącza salto. */
export function tiltOf(fall: Fall, tick: number, calm: boolean): number {
  const t = tick - fall.since;
  const long = fall.until - fall.since;
  if (t >= long) return 0;
  if (fall.how === 'shove') return 0.34 * Math.sin(Math.PI * part(t, long));
  const rise = riseTicks(fall);
  const left = long - t;
  if (left < rise) return LYING * (calm ? ease(left / rise) : 1 - turnUp(1 - left / rise));
  // Mina wyrzuca wysoko, więc starcza czasu na pełne salto. Zawsze kończy się na plecach, w chwili zetknięcia z ziemią.
  const turns = fall.how === 'mine' && !calm ? 1 : 0;
  return (LYING - turns * 2 * Math.PI) * (turns ? part(t, fall.air) : ease(part(t, Math.max(9, fall.air))));
}

/** Wysokość środka ciała nad torem. W powietrzu leci tak jak w zasadach, ale nigdy nie wchodzi pod śnieg. */
export function centreOf(tilt: number, z: number): number {
  return z > 0 ? Math.max(z + CENTRE, reach(tilt)) : z + reach(tilt);
}

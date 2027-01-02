import { RULES, UNITS } from '../data/rules.ts';

// Wymiary rzeczy na ekranie, w metrach. Biorą się z zasad, żeby to, co widać, zgadzało się z tym, co się liczy.

/** Generał w magazynie jest trochę mniejszy niż w Jednym naboju, żeby jego brzuch miał `playerRadius`. */
export const BODY_SCALE = 0.9;
export const CRATE = (RULES.crateHalf * 2) / UNITS;
export const DOCK = RULES.dockRadius / UNITS;
/** Środek stojącego i leżącego generała nad podłogą. Wokół niego pada. */
export const CENTRE = 1 * BODY_SCALE;
export const LYING = 0.6 * BODY_SCALE;

/** Pchnięcie: obie ręce wydłużają się jak w kreskówce, aż dłonie dojdą tak daleko przed środek ciała, w metrach modelu. */
export const SHOVE_FAR = 1.04;
/** Ile dokłada pochylony tułów i powiększona dłoń. */
const SHOVE_MORE = 0.4;
/** Jak daleko od środka ciała sięga dłoń w najdalszym punkcie pchnięcia. */
export const handReach = (): number => (SHOVE_FAR + SHOVE_MORE) * BODY_SCALE;

/** Skrzynię nosi się nad głową, bo trzymaną przed brzuchem zasłaniałoby ciało. Miejsce jej środka względem stóp. */
export const CARRY = { up: 2.28, forward: 0.12 };
/** To samo miejsce w modelu generała: skrzynia leży na obu dłoniach. */
export const HOLD = { y: 2.05, z: CARRY.forward / BODY_SCALE, half: CRATE / 2 / BODY_SCALE - 0.06 };
/** Tektura stoi odchylona do tyłu, żeby z góry było widać, kto na niej jest. */
export const LEAN = -0.3;

import { RULES, UNITS } from '../data/rules.ts';

// Wymiary rzeczy na ekranie, w metrach. Biorą się z zasad, żeby to, co widać, zgadzało się z tym, co się liczy.

/** Generał w magazynie jest trochę mniejszy niż w Jednym naboju, żeby jego brzuch miał `playerRadius`. */
export const BODY_SCALE = 0.9;
export const CRATE = (RULES.crateHalf * 2) / UNITS;
export const DOCK = RULES.dockRadius / UNITS;
/** Środek stojącego i leżącego generała nad podłogą. Wokół niego pada. */
export const CENTRE = 1 * BODY_SCALE;
export const LYING = 0.6 * BODY_SCALE;

/** Pchnięcie: ręka obraca się w barku i wydłuża jak w kreskówce. `out` to 0 przy ciele i 1 w pełnym wyciągnięciu. */
export const SHOVE_TURN = -1.05;
export const shoveStretch = (out: number) => 1 + out * 1.05;
/** Dłoń względem barku i jej promień, z modelu generała. */
const HAND = { y: 0.74 - 1.23, z: 0.34 + 0.08 };
const HAND_RADIUS = 0.135;
/** Jak daleko od środka ciała sięga dłoń w najdalszym punkcie pchnięcia. */
export const handReach = (): number => ((HAND.y * Math.sin(SHOVE_TURN) + HAND.z * Math.cos(SHOVE_TURN)) * shoveStretch(1) + HAND_RADIUS) * BODY_SCALE;

/** Skrzynię nosi się nad głową, bo trzymaną przed brzuchem zasłaniałoby ciało. Miejsce jej środka względem stóp. */
export const CARRY = { up: 2.28, forward: 0.12, turn: -2.35 };
/** Tektura stoi odchylona do tyłu, żeby z góry było widać, kto na niej jest. */
export const LEAN = -0.3;

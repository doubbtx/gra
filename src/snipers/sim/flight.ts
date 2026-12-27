import { GROUND, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import type { SniperState, Target } from './types.ts';

const DT = 1 / TICKS_PER_SECOND;
const { bullet } = RULES;

/** Zmienia prędkość pocisku o jeden tick: powietrze hamuje go i ciągnie z wiatrem, a ziemia przyciąga. */
export function slow(b: { vx: number; vy: number; vz: number }, wind: number): void {
  const drag = bullet.drag * b.vy * DT;
  b.vy -= drag * b.vy;
  b.vx += drag * (wind * bullet.wind - b.vx);
  b.vz -= drag * b.vz + bullet.gravity * DT;
}

/** Lot pocisku wystrzelonego poziomo przy wietrze o sile 1: co tick odległość, ile opadł i ile go zniosło. */
const FLIGHT: { y: number; drop: number; drift: number }[] = [{ y: 0, drop: 0, drift: 0 }];
for (const b = { vx: 0, vy: bullet.speed as number, vz: 0 }; FLIGHT.at(-1)!.y < bullet.range; ) {
  slow(b, 1);
  const { y, drop, drift } = FLIGHT.at(-1)!;
  FLIGHT.push({ y: y + b.vy * DT, drop: drop - b.vz * DT, drift: drift + b.vx * DT });
}
/** Który to tick lotu, z ułamkiem, gdy pocisk mija tę odległość. */
export function ticksTo(y: number): number {
  const next = FLIGHT.findIndex((f) => f.y >= y);
  if (next <= 0) return next < 0 ? FLIGHT.length - 1 : 0;
  const from = FLIGHT[next - 1]!.y;
  return next - 1 + (y - from) / (FLIGHT[next]!.y - from);
}
const between = (y: number, key: 'drop' | 'drift'): number => {
  const ticks = ticksTo(y);
  const from = Math.min(FLIGHT.length - 2, Math.floor(ticks));
  return FLIGHT[from]![key] + (FLIGHT[from + 1]![key] - FLIGHT[from]![key]) * (ticks - from);
};

/** Wysokość ziemi w tej odległości od strzelców. */
export function groundAt(y: number): number {
  const next = GROUND.findIndex(([far]) => far > y);
  if (next === 0) return GROUND[0]![1];
  if (next < 0) return GROUND.at(-1)![1];
  const [from, low] = GROUND[next - 1]!;
  const [to, high] = GROUND[next]!;
  const t = (y - from) / (to - from);
  // Pół na pół prosty stok i łagodny próg. Sam próg zasłaniałby łąkę tuż za sobą.
  return low + ((high - low) * (t + t * t * (3 - 2 * t))) / 2;
}

/** O ile opada pocisk, zanim doleci na tę odległość. */
export const dropAt = (y: number): number => between(y, 'drop');

/** O ile taki wiatr zniesie go w bok. */
export const driftAt = (y: number, wind: number): number => between(y, 'drift') * wind;

/** Luneta patrzy o tyle niżej niż lufa, żeby pocisk trafiał w krzyż na odległości `zero`. */
export const ZERO = dropAt(bullet.zero) / bullet.zero;

/** Gdzie na linii strzelców leży gracz. */
export const laneOf = (player: number, players: number): number => (player - (players - 1) / 2) * RULES.lane;

/** Dokąd patrzeć, żeby trafić, gdy wiatr i odległość są takie, jak się wydaje. */
export function aimFor(target: Pick<Target, 'x' | 'y' | 'z' | 'vx'>, lane: number, wind: number, far = target.y): { x: number; z: number } {
  return {
    x: (target.x + target.vx * ticksTo(far) * DT - lane - driftAt(far, wind)) / target.y,
    z: (target.z - RULES.eye + dropAt(far)) / target.y - ZERO,
  };
}

/** Łagodna fala od -1 do 1. Zastępuje sinus, który w różnych przeglądarkach może się minimalnie różnić. */
function wave(tick: number, period: number): number {
  const t = (((tick % period) + period) % period) / period;
  const up = t < 0.5 ? t * 2 : 2 - t * 2;
  return up * up * (3 - 2 * up) * 2 - 1;
}

/** O ile luneta jest teraz odchylona od miejsca, w które celuje gracz. */
export function swayOf(state: Pick<SniperState, 'tick' | 'players'>, player: number): { x: number; z: number } {
  const { shake } = state.players[player]!;
  const t = state.tick + player * 97;
  return {
    x: (shake / 1000) * (0.7 * wave(t, 330) + 0.3 * wave(t + 40, 141)),
    z: (shake / 1000) * (0.7 * wave(t + 90, 231) + 0.3 * wave(t, 97)),
  };
}

/** Gdzie jest teraz środek krowy. */
export const cowAt = (state: Pick<SniperState, 'tick' | 'cows'>, cow: number): number => {
  const { cows } = RULES;
  return state.cows.way * (((state.tick - state.cows.since) / TICKS_PER_SECOND) * cows.speed - cows.start - cow * cows.gap);
};
/** Tyle ticków mija, zanim ostatnia krowa zejdzie z drogi. */
export const COW_TICKS = Math.ceil(((2 * RULES.cows.start + (RULES.cows.count - 1) * RULES.cows.gap) / RULES.cows.speed) * TICKS_PER_SECOND);
export const cowsWalk = (state: Pick<SniperState, 'tick' | 'cows'>): boolean => state.cows.by >= 0 && state.tick < state.cows.since + COW_TICKS;
export const inSmoke = (state: Pick<SniperState, 'tick' | 'smoke'>, player: number): boolean => state.tick < state.smoke.until[player]!;

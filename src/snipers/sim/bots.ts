import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { aimFor, cowAt, cowsWalk, inSmoke, laneOf, swayOf } from './flight.ts';
import { IDLE_INPUT, isUp, pointsOf } from './snipers.ts';
import type { Input, SniperState } from './types.ts';

export type BotSkill = {
  /** O ile myli się ręka, w tysięcznych. */
  hand: number;
  /** O jaką część myli się w ocenie wiatru i odległości. */
  wind: number;
  range: number;
  /** Ile ticków zajmuje przejście na nowy cel i dokładne wycelowanie. */
  travel: number;
  settle: number;
  /** Ile z pomyłki zostaje po zobaczeniu, gdzie poszło pudło. */
  learn: number;
  /** Jak chętnie strzela do beczki i dzwonu. */
  spite: number;
  /** Jak często czeka, aż krowa zejdzie z lunety. */
  patience: number;
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  target: number;
  /** Kiedy cel wstał. Gdy się zmieni, cel jest już gdzie indziej. */
  upAt: number;
  fireAt: number;
  x: number;
  z: number;
  /** Pomyłki przy tym celu: ręka w bok i w pionie, wiatr i odległość. */
  off: { x: number; z: number; wind: number; range: number };
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, target: -1, upAt: 0, fireAt: 0, x: 0, z: 0, off: { x: 0, z: 0, wind: 0, range: 0 } });

/** Liczba od -1 do 1, najczęściej blisko zera. */
const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/** Ile punktów warto spodziewać się po tym celu, gdy się tak celuje. */
function worth(mind: BotMind, state: SniperState, index: number): number {
  const t = state.targets[index]!;
  const { w, h } = RULES.size[t.kind];
  const { skill } = mind;
  // Większe pomyłki przy dalszym celu: ręka, wiatr i to, ile opadnie pocisk.
  const side = skill.hand + (skill.wind * 3 * t.y) / 90 / 4 + Math.abs(t.vx) * 0.8;
  const height = skill.hand + (skill.range * t.y) / 24;
  const chance = Math.min(1, ((1000 * w) / t.y / side) * 0.9) * Math.min(1, ((1000 * h) / t.y / height) * 0.9);
  const points = t.kind === 'barrel' || t.kind === 'bell' ? skill.spite * 14 : pointsOf(t);
  return points * chance * (0.55 + 0.9 * nextRandom(mind));
}

function pick(mind: BotMind, state: SniperState): void {
  let best = -1;
  let most = 0;
  state.targets.forEach((t, i) => {
    if (!isUp(state, t)) return;
    const value = worth(mind, state, i);
    if (value <= most) return;
    most = value;
    best = i;
  });
  const { skill } = mind;
  mind.target = best;
  if (best < 0) return;
  mind.upAt = state.targets[best]!.upAt;
  mind.off = { x: slip(mind) * skill.hand * 1.6, z: slip(mind) * skill.hand * 1.6, wind: slip(mind) * skill.wind * 1.6, range: slip(mind) * skill.range * 1.6 };
  mind.fireAt = state.tick + skill.travel + Math.round(skill.settle * (0.7 + 0.6 * nextRandom(mind)));
}

export function botInput(mind: BotMind, state: SniperState, id: number): Input {
  if (state.phase !== 'shoot') return { ...IDLE_INPUT, x: mind.x, z: mind.z };
  const p = state.players[id]!;
  const { skill, off } = mind;
  let target = state.targets[mind.target];
  if (!target || !isUp(state, target) || target.upAt !== mind.upAt) {
    pick(mind, state);
    target = state.targets[mind.target];
    if (!target) return { ...IDLE_INPUT, x: mind.x, z: mind.z };
  }
  const lane = laneOf(id, state.players.length);
  const want = aimFor(target, lane, state.wind.now * (1 + off.wind * (p.gauge ? 0.6 : 1)), target.y * (1 + off.range));
  const sway = swayOf(state, id);
  // Dobra ręka nadąża za bujaniem lunety, ale nie do końca.
  const goal = { x: want.x + off.x / 1000 - sway.x * 0.5, z: want.z + off.z / 1000 - sway.z * 0.5 };
  const left = Math.max(1, mind.fireAt - skill.settle * 0.5 - state.tick);
  const pace = Math.min(1, 3 / left);
  mind.x += (goal.x - mind.x) * pace;
  mind.z += (goal.z - mind.z) * pace;

  const ready = state.tick >= p.readyAt && state.tick >= mind.fireAt;
  const input: Input = { x: mind.x, z: mind.z, hold: !p.winded && mind.fireAt - state.tick < 45 && p.readyAt - state.tick < 45, fire: false };
  if (!ready || Math.abs(goal.x - mind.x) > 0.001 || Math.abs(goal.z - mind.z) > 0.001) return input;
  if (inSmoke(state, id)) {
    // Przez dziury w dymie czasem coś widać.
    if (nextRandom(mind) > 0.012) return input;
  }
  if (state.cows.by !== id && cowsWalk(state)) {
    const x = lane + mind.x * RULES.cows.far;
    const blocked = Array.from({ length: RULES.cows.count }, (_, i) => cowAt(state, i)).some((cow) => Math.abs(cow - x) < RULES.cows.halfLength + 0.15);
    if (blocked && nextRandom(mind) < 0.98 + 0.019 * skill.patience) return input;
  }
  input.fire = true;
  // Po pudle widać, gdzie poszło, więc drugi strzał jest lepszy. Trafiony cel i tak zniknie.
  mind.off = { x: slip(mind) * skill.hand * 1.6 * skill.learn + off.x * 0.3, z: slip(mind) * skill.hand * 1.6 * skill.learn + off.z * 0.3, wind: off.wind * skill.learn, range: off.range * skill.learn };
  mind.fireAt = state.tick + Math.round(skill.settle * (0.7 + 0.6 * nextRandom(mind))) + Math.round((target.y / RULES.bullet.speed) * 60);
  return input;
}

import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { aimFor, cowAt, cowsWalk, flightOf, heldBy, inSmoke, isRearming, laneOf, swayOf } from './flight.ts';
import { IDLE_INPUT, isUp, pointsOf } from './snipers.ts';
import type { Input, SniperState } from './types.ts';

export type BotSkill = {
  /** O ile myli się ręka, w tysięcznych. */
  hand: number;
  /** O jaką część myli się w ocenie wiatru i odległości. */
  wind: number;
  range: number;
  /** O jaką część myli się na początku co do tego, jak nowa broń opada i jak znosi ją wiatr. */
  feel: number;
  /** Ile ticków zajmuje przejście na nowy cel i dokładne wycelowanie. */
  travel: number;
  settle: number;
  /** Ile z pomyłki zostaje po zobaczeniu, gdzie poszedł pocisk. Tak samo poznaje się broń. */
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
  /** Którą broń już ma w rękach i jak bardzo myli się co do niej. `bend` to część krzywizny lufy, o której jeszcze nie wie. */
  slot: number;
  feel: { drop: number; wind: number; bend: number };
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, target: -1, upAt: 0, fireAt: 0, x: 0, z: 0, off: { x: 0, z: 0, wind: 0, range: 0 }, slot: -1, feel: { drop: 0, wind: 0, bend: 1 } });

/** Liczba od -1 do 1, najczęściej blisko zera. */
const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

/** Ile punktów warto spodziewać się po tym celu, gdy się tak celuje. */
function worth(mind: BotMind, state: SniperState, index: number): number {
  const t = state.targets[index]!;
  const { w, h } = RULES.size[t.kind];
  const { skill, feel } = mind;
  const { gun, bend } = heldBy(state);
  const flight = flightOf(gun);
  const mil = 1000 / t.y;
  const drop = flight.dropAt(t.y) * mil;
  const drift = flight.driftAt(t.y, 1) * mil;
  // Większe pomyłki przy dalszym celu: ręka, wiatr, to, ile opadnie pocisk, i to, jak daleko odjedzie cel.
  const side = skill.hand + skill.wind * 2.4 * drift + Math.abs(feel.wind * state.wind.now) * drift + Math.abs(bend.x * feel.bend) + Math.abs(t.vx) * skill.wind * 0.014 * flight.ticksTo(t.y) * mil;
  const height = skill.hand + (skill.range * 1.3 + Math.abs(feel.drop)) * drop + Math.abs(bend.z * feel.bend);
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
  const { skill, off, feel } = mind;
  const { gun, bend } = heldBy(state);
  if (mind.slot !== state.slot) {
    mind.slot = state.slot;
    Object.assign(feel, { drop: slip(mind) * skill.feel, wind: slip(mind) * skill.feel, bend: 1 });
    // Celuje dopiero z nową bronią w rękach. Inaczej wszyscy strzelaliby w tym samym ticku.
    mind.fireAt = Math.max(mind.fireAt, state.armedAt + Math.round(skill.settle * (0.7 + 0.6 * nextRandom(mind))));
  }
  let target = state.targets[mind.target];
  if (!target || !isUp(state, target) || target.upAt !== mind.upAt) {
    pick(mind, state);
    target = state.targets[mind.target];
    if (!target) return { ...IDLE_INPUT, x: mind.x, z: mind.z };
  }
  const lane = laneOf(id, state.players.length);
  const want = aimFor(target, lane, {
    gun,
    bend: { x: bend.x * (1 - feel.bend), z: bend.z * (1 - feel.bend) },
    wind: state.wind.now * (1 + off.wind * (p.gauge ? 0.6 : 1)) * (1 + feel.wind),
    far: target.y * (1 + off.range),
    drop: 1 + feel.drop,
    lead: 1 + off.wind * 0.8,
  });
  const sway = swayOf(state, id);
  // Dobra ręka nadąża za bujaniem lunety, ale nie do końca.
  const goal = { x: want.x + off.x / 1000 - sway.x * 0.5, z: want.z + off.z / 1000 - sway.z * 0.5 };
  const left = Math.max(1, mind.fireAt - skill.settle * 0.5 - state.tick);
  const pace = Math.min(1, 3 / left);
  mind.x += (goal.x - mind.x) * pace;
  mind.z += (goal.z - mind.z) * pace;

  const ready = state.tick >= p.readyAt && state.tick >= mind.fireAt && !isRearming(state);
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
  // Po pudle widać, gdzie poszło, więc drugi strzał jest lepszy. Trafiony cel i tak zniknie, ale to, co wiadomo o broni, zostaje.
  for (const key of ['drop', 'wind', 'bend'] as const) feel[key] *= skill.learn;
  mind.off = { x: slip(mind) * skill.hand * 1.6 * skill.learn + off.x * 0.3, z: slip(mind) * skill.hand * 1.6 * skill.learn + off.z * 0.3, wind: off.wind * skill.learn, range: off.range * skill.learn };
  mind.fireAt = state.tick + Math.round(skill.settle * (0.7 + 0.6 * nextRandom(mind))) + Math.round(flightOf(gun).ticksTo(target.y));
  return input;
}

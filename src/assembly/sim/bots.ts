import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { angleFor, BULLET, canFire, fits, IDLE_INPUT, isAlive, isArmed, isBuilding, isDark, isHidden, isWhole, moveOf, slideAt, typeOf } from './assembly.ts';
import type { AssemblyState, Input, Work } from './types.ts';

type Range = readonly [min: number, max: number];
export type BotSkill = { pace: Range; slip: number; memory: number; hands: number; trigger: Range; wary: number; slam: number };
export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  /** Od tego ticku robi następny ruch. */
  at: number;
  /** Czy pamięta, co jest pod plamą, i czy w tej rundzie w ogóle walnie w stół. */
  sure: boolean;
  slams: boolean;
  /** Kogo się boi, czy go zauważył i w jakim ticku się schowa. */
  fear: number;
  duckAt: number;
  /** Dokąd dociśnie sprężynę i o ile spóźni się z zamkiem. */
  goal: number;
  work: number;
  target: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, round: -1, at: 0, sure: true, slams: true, fear: -1, duckAt: -1, goal: 0, work: -1, target: -1 });

const seconds = (mind: BotMind, [min, max]: Range): number => Math.round((min + nextRandom(mind) * (max - min)) * TICKS_PER_SECOND);
const below = (mind: BotMind, count: number): number => Math.min(count - 1, Math.floor(nextRandom(mind) * count));

/** Jak blisko końca jest gracz: od 0 do 1, a uzbrojony ma więcej. */
export const progressOf = (state: AssemblyState, id: number): number => (isArmed(state.players[id]!) ? 2 : state.players[id]!.bench.on.length / (state.size + 1));

export function botInput(mind: BotMind, state: AssemblyState, id: number): Input {
  const p = state.players[id]!;
  if (state.phase !== 'build') return IDLE_INPUT;
  if (mind.round !== state.round) {
    const { skill } = mind;
    Object.assign(mind, { round: state.round, sure: nextRandom(mind) < skill.memory, slams: nextRandom(mind) < skill.slam, fear: -1, duckAt: -1, work: -1, target: -1, at: state.tick + seconds(mind, skill.pace) });
  }
  if (!isAlive(p)) return state.tick < p.flickAt + 20 ? IDLE_INPUT : { ...IDLE_INPUT, aim: chooseTarget(mind, state, id), fire: nextRandom(mind) < 0.05 };
  const duck = scared(mind, state, id);
  if (duck || p.down) return { ...IDLE_INPUT, duck, aim: mind.target };
  if (isArmed(p)) return shoot(mind, state, id);
  if (!isBuilding(p) || state.tick < p.readyAt) return IDLE_INPUT;
  if (p.bench.work) return fasten(mind, state, id, p.bench.work);
  mind.work = -1;
  if (state.tick < mind.at) return IDLE_INPUT;
  if (p.slam && mind.slams && worthSlam(state, id)) return { ...IDLE_INPUT, slam: true };
  mind.at = state.tick + seconds(mind, mind.skill.pace) + (isDark(state) ? 25 : 0);
  return build(mind, state, id);
}

/** Chowa się, gdy zobaczy, że ktoś do niego celuje. Pod stołem nie wytrzyma długo, więc czeka, aż lufa się podniesie. */
function scared(mind: BotMind, state: AssemblyState, id: number): boolean {
  const p = state.players[id]!;
  const gunman = state.players.findIndex((o, other) => other !== id && isArmed(o) && o.aim === id && state.tick > o.armedAt + RULES.aim.raise * 0.5);
  if (gunman < 0) {
    mind.fear = -1;
    return false;
  }
  if (mind.fear !== gunman) {
    mind.fear = gunman;
    mind.duckAt = nextRandom(mind) < mind.skill.wary ? state.tick + 10 + below(mind, 24) : -1;
  }
  return mind.duckAt >= 0 && state.tick >= mind.duckAt && !p.winded;
}

/** Najpierw ten, kto też ma nabój, potem ten, kto prowadzi albo zaraz skończy. */
function chooseTarget(mind: BotMind, state: AssemblyState, id: number): number {
  let best = -1;
  let most = -1;
  state.players.forEach((p, other) => {
    if (other === id || !isAlive(p)) return;
    const worth = progressOf(state, other) * 2 + p.points * 0.5 + nextRandom(mind) * 2 - (isHidden(p) ? 3 : 0) + (p.armedAt >= 0 && p.spentAt >= 0 ? -1 : 0) + 10;
    if (worth > most) [best, most] = [other, worth];
  });
  return best;
}

function shoot(mind: BotMind, state: AssemblyState, id: number): Input {
  const p = state.players[id]!;
  const current = state.players[mind.target];
  if (!current || !isAlive(current) || mind.target === id) {
    mind.target = chooseTarget(mind, state, id);
    mind.at = state.tick + Math.max(0, p.armedAt + RULES.aim.raise - state.tick) + seconds(mind, mind.skill.trigger);
  }
  const target = state.players[mind.target];
  // Kto wlazł pod stół, ten zaraz wyjdzie. Lepszy bot woli wtedy poszukać kogoś innego.
  if (target && isHidden(target) && nextRandom(mind) < 0.03 * mind.skill.wary) mind.target = chooseTarget(mind, state, id);
  const last = state.tick >= p.armedAt + RULES.aim.raise + RULES.aim.ticks - 12;
  const fire = canFire(state, p) && !!target && (last || (state.tick >= mind.at && (!target.down || nextRandom(mind) < 0.03)));
  return { ...IDLE_INPUT, aim: mind.target, fire };
}

/** Walnąć opłaca się wtedy, gdy obok ktoś jest dalej, a samemu nie jest się tuż przed końcem. */
function worthSlam(state: AssemblyState, id: number): boolean {
  const count = state.players.length;
  const own = progressOf(state, id);
  let ahead = 0;
  for (let by = 1; by <= RULES.slam.reach; by++) for (const other of [(id + by) % count, (id - by + count) % count]) {
    if (other !== id && isBuilding(state.players[other]!) && !!state.players[other]!.bench.work && progressOf(state, other) >= Math.max(own, 0.4)) ahead++;
  }
  return ahead >= 1 && own < 0.8;
}

function build(mind: BotMind, state: AssemblyState, id: number): Input {
  const { bench } = state.players[id]!;
  const slips = nextRandom(mind) < mind.skill.slip;
  if (bench.held < 0) {
    if (isWhole(state, bench)) return { ...IDLE_INPUT, pick: true, part: BULLET };
    const part = slips ? below(mind, state.parts.length) : nextPart(mind, state, id);
    return part < 0 || bench.on.includes(part) ? IDLE_INPUT : { ...IDLE_INPUT, pick: true, part };
  }
  if (bench.held === BULLET) return { ...IDLE_INPUT, put: true };
  const part = state.parts[bench.held]!;
  // Zabrał nie to, co trzeba: czasem to zauważy, a czasem spróbuje wcisnąć na siłę.
  if (!fits(state, bench, bench.held) && !slips) return { ...IDLE_INPUT, drop: true };
  const turn = bench.turns[bench.held]!;
  if (turn && !slips) return turn === 1 ? { ...IDLE_INPUT, left: true } : { ...IDLE_INPUT, right: true };
  return { ...IDLE_INPUT, put: true, stack: typeOf(part).stack };
}

/** Następna część, która wejdzie. Gdy są dwie podobne, a instrukcja jest poplamiona, bot musi pamiętać rysunek. */
function nextPart(mind: BotMind, state: AssemblyState, id: number): number {
  const { bench } = state.players[id]!;
  const ready = state.parts.flatMap((part, i) => (!part.fake && !bench.on.includes(i) && fits(state, bench, i) ? [i] : []));
  if (!ready.length) return -1;
  const real = ready[below(mind, ready.length)]!;
  const twin = state.parts.findIndex((part) => part.fake && part.type === state.parts[real]!.type);
  if (twin < 0) return real;
  if (!state.stain.includes(real) || mind.sure) return nextRandom(mind) < mind.skill.slip * 0.3 ? twin : real;
  return nextRandom(mind) < 0.5 ? twin : real;
}

function fasten(mind: BotMind, state: AssemblyState, id: number, work: Work): Input {
  const { hands } = mind.skill;
  const { spring, slide, fist, screw } = RULES;
  if (mind.work !== work.since) {
    mind.work = work.since;
    // Im pewniejsza ręka, tym bliżej środka.
    const spread = (1 - hands) * (nextRandom(mind) + nextRandom(mind) - 1);
    mind.goal = spread;
    mind.at = state.tick + 14 + below(mind, 20);
  }
  if (state.tick < mind.at) return IDLE_INPUT;
  switch (moveOf(state.parts[work.part]!)) {
    case 'screw':
      return { ...IDLE_INPUT, crank: screw.most * (0.35 + 0.35 * hands) * (angleFor(state, state.players[id]!) > screw.angle ? 0.9 : 1) };
    case 'spring': {
      const goal = (spring.from + spring.to) / 2 + mind.goal * 0.5;
      if (work.amount < goal) return { ...IDLE_INPUT, press: true };
      mind.goal *= 0.5;
      mind.at = state.tick + 20;
      return IDLE_INPUT;
    }
    case 'slide': {
      if (state.tick < work.at + slide.miss) return IDLE_INPUT;
      const at = slideAt(state.tick, work);
      if (Math.abs(at - mind.goal * 0.9) > 0.06) return IDLE_INPUT;
      mind.goal *= 0.5;
      return { ...IDLE_INPUT, hit: true };
    }
    case 'fist': {
      const wait = nextRandom(mind) < 0.012 * (1 - hands) ? 0 : fist.gap + 2 + Math.round((1 - hands) * 14);
      return state.tick - work.at >= wait ? { ...IDLE_INPUT, hit: true } : IDLE_INPUT;
    }
  }
}

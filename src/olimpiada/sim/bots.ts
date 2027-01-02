import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { DIVE, FENCE, HAMMER, HORSE, SKI, type SportKey, VAULT, WALK, WAY } from '../data/rules.ts';
import { clockOf, IDLE_INPUT, sportOf } from './olimpiada.ts';
import { judgeOf, landAt } from './sports.ts';
import type { Body, Input, OlimpiadaState } from './types.ts';

type Keys = Partial<Input>;
export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Co naciśnie i kiedy, zaplanowane wcześniej. `key` mówi, do czego był ten plan, żeby nie planować dwa razy. */
  due: number;
  keys: Keys;
  key: number;
  /** Do którego ticku trzyma klawisz. */
  hold: number;
  /** Gdzie ma mysz i dokąd ją prowadzi. */
  aim: number;
  want: number;
  /** Ostatni klawisz w biegu na zmianę. */
  foot: -1 | 1;
  nextAt: number;
};
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, due: -1, keys: {}, key: -1, hold: -1, aim: 0, want: 0, foot: 1, nextAt: 0 });

/** Losowa pomyłka wokół zera: zwykle mała, czasem do trzech razy większa niż `size`. */
const miss = (mind: BotMind, size: number): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind) - 1.5) * 2 * size;
const wrong = (mind: BotMind, often = 1): boolean => nextRandom(mind) < mind.skill.slip * often;
const foot = (side: number): Keys => ({ left: side < 0, right: side > 0 });

/** Czy po `every` ticków wypada następne uderzenie. */
function due(mind: BotMind, t: number, every: number): boolean {
  if (t < mind.nextAt) return false;
  mind.nextAt = t + Math.max(4, Math.round(every + miss(mind, 1.1)));
  return true;
}
/** Nogi na zmianę, co `every` ticków. */
function mash(mind: BotMind, t: number, every: number): Keys {
  if (!due(mind, t, every)) return {};
  if (!wrong(mind)) mind.foot = mind.foot < 0 ? 1 : -1;
  return foot(mind.foot);
}
/** Jedno naciśnięcie w zaplanowanej chwili. Plan powstaje raz na `key`. */
function plan(mind: BotMind, key: number, at: number, keys: Keys): void {
  if (mind.key === key) return;
  Object.assign(mind, { key, due: Math.round(at + miss(mind, mind.skill.aim)), keys });
}
function act(mind: BotMind, t: number): Keys {
  if (mind.due < 0 || t < mind.due) return {};
  mind.due = -1;
  return mind.keys;
}
/** Wahadło: patrzy, dokąd się przechyla, i odpycha w drugą stronę, z opóźnieniem. */
const lean = (body: Body, ahead: number): number => body.a + body.b * ahead;

const PLAYS: Record<SportKey, (mind: BotMind, body: Body, t: number, course: readonly number[]) => Keys> = {
  sprint: (mind, _b, t) => mash(mind, t, mind.skill.mash),
  walk(mind, body, t, course) {
    const { left, warn } = judgeOf(course, t);
    const from = course.findIndex((to, i) => i % 3 === 1 && t < to);
    if (mind.key !== from) Object.assign(mind, { key: from, want: miss(mind, mind.skill.aim) });
    // Widzi, jak szybko opada gazeta, i zostawia sobie tyle, żeby zdążyć zwolnić. Lepszy ryzykuje dłużej.
    const stop = Math.min(warn - mind.skill.react, 15 + mind.skill.react * 0.5 + mind.want);
    return { hold: left > Math.max(stop, 0) && body.x < WALK.length };
  },
  horse(mind, body, t, course) {
    const [at, wide] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at !== undefined && !body.stage && mind.key !== body.n) {
      const long = wrong(mind) ? 1 - wide! : wide!;
      const middle = (at + (wide ? HORSE.wide / 2 : 0) - body.x) / Math.max(body.v, HORSE.pace * 0.8);
      const wait = middle - HORSE.hops[long]! / 2;
      if (wait < 14) {
        plan(mind, body.n, t + Math.max(0, wait), { act: true });
        mind.hold = Math.max(t, mind.due) + (long ? 24 : 5);
      }
    }
    return { ...act(mind, t), hold: mind.due < 0 && t <= mind.hold };
  },
  vault(mind, body, t) {
    if (body.stage === 0) {
      const way = VAULT.runway - body.x;
      if (way < VAULT.zone * 0.9) {
        plan(mind, body.tries.length, t + Math.max(0, (way - 0.25) / Math.max(body.v, 0.05) - mind.skill.aim * 1.6), { act: true });
        const keys = act(mind, t);
        if (keys.act) return { ...keys, hold: true };
      }
      return way < 0.8 ? {} : mash(mind, t, mind.skill.mash);
    }
    if (body.stage === 1 && body.since === t) mind.hold = Math.round(t + VAULT.bend * VAULT.best + miss(mind, mind.skill.aim));
    return { hold: body.stage === 1 && t < mind.hold };
  },
  hammer(mind, body, t) {
    if (body.stage) return {};
    const since = t - body.since;
    if (since < 20) {
      mind.hold = 0;
      return {};
    }
    // Kręci równo, coraz szybciej. Po rozpędzeniu puszcza, gdy kocioł mija przód.
    const top = HAMMER.fast * (1.28 - mind.skill.mash * 0.035);
    const speed = Math.min(top, 0.012 + since * 0.0005);
    if (!mind.hold && since > 190 + mind.skill.mash * 8 && Math.abs(body.v) > top * 0.9) mind.hold = Math.round(t + (Math.ceil(body.a + speed * 8) - body.a) / speed + miss(mind, mind.skill.aim * 0.8));
    mind.aim += speed + miss(mind, 0.002);
    mind.aim -= Math.floor(mind.aim);
    return { hold: !mind.hold || t < mind.hold, aim: mind.aim };
  },
  lift(mind, body, t) {
    if (body.stage === 0) return { act: due(mind, t, mind.skill.mash * 1.1) };
    if (body.stage === 2 || t < mind.nextAt) return {};
    const way = lean(body, 14);
    if (Math.abs(way) < 0.16) return {};
    mind.nextAt = t + Math.round(mind.skill.react * 0.62 + Math.abs(miss(mind, 2)));
    return foot(-way);
  },
  bike(mind, body, t, course) {
    // Zmianę terenu widać z daleka, ale ręce przestawiają się dopiero po chwili.
    const want = landAt(course, body.x - mind.skill.react * body.v * 0.7) + 1;
    const keys: Keys = { holdUp: true };
    if (body.n && want !== body.n && t >= mind.nextAt) {
      mind.nextAt = t + Math.round(mind.skill.react * 0.45 + Math.abs(miss(mind, 2)));
      const up = want > body.n !== wrong(mind, 2);
      Object.assign(keys, { higher: up, lower: !up });
    }
    return keys;
  },
  ski(mind, body, t) {
    if (body.stage === 0) {
      mind.aim = 0;
      plan(mind, body.tries.length * 2, body.since + SKI.inrun, { act: true });
      return act(mind, t);
    }
    if (body.stage !== 1) return {};
    const left = SKI.flight - (t - body.since);
    if (left <= SKI.land + 2) {
      plan(mind, body.tries.length * 2 + 1, t + left - SKI.ideal, { act: true });
      return { ...act(mind, t), aim: mind.aim };
    }
    if (t >= mind.nextAt) {
      mind.nextAt = t + Math.round(mind.skill.react * 0.7);
      mind.want = Math.max(-1, Math.min(1, -body.b / SKI.reach + miss(mind, mind.skill.aim * 0.03)));
    }
    mind.aim += (mind.want - mind.aim) * 0.2;
    return { aim: mind.aim };
  },
  swim(mind, body, t, course) {
    const [at, way] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at !== undefined && mind.key !== body.n) {
      const real = wrong(mind) ? WAY.left + WAY.right - Math.min(way!, WAY.right) : way!;
      plan(mind, body.n, at - mind.skill.aim * 0.2, real === WAY.up ? { up: true } : foot(real === WAY.left ? -1 : 1));
    }
    return act(mind, t);
  },
  dive(mind, body, t) {
    if (body.stage !== 1) return {};
    // Zna na pamięć, kiedy puścić, żeby wyszły trzy salta, a potem poprawia tym, co widzi.
    const left = DIVE.fall - (t - body.since);
    const drift = (v: number) => left * DIVE.open + (v - DIVE.open) / DIVE.turn;
    const want = (mind.skill.react < 17 ? 3.5 : 2.5) + miss(mind, mind.skill.aim * 0.008);
    return { holdDown: body.a + drift(body.v) + mind.skill.aim * 0.006 < want && left > 4 };
  },
  ribbon(mind, body, t, course) {
    const [at, way] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at !== undefined && mind.key !== body.n) plan(mind, body.n, at, { act: true, spot: wrong(mind, 2) ? 1 + (way! % 4) : way! });
    return act(mind, t);
  },
  fence(mind, body, t, course) {
    const [at, dummy, white] = [course[body.n * 3], course[body.n * 3 + 1]!, course[body.n * 3 + 2]!];
    if (at !== undefined && t >= at && mind.key !== body.n) {
      const fooled = white >= 0 && wrong(mind, dummy < 0 ? 6 : 3);
      if (dummy < 0 && !fooled) mind.key = body.n;
      // Najpierw trzeba zauważyć, a potem jeszcze dojechać myszą.
      else plan(mind, body.n, at + mind.skill.react * 1.9, { act: true, spot: fooled ? white : wrong(mind, 2) ? -1 : dummy });
      if (mind.due >= 0) mind.due = Math.max(mind.due, at + FENCE.human - 2);
    }
    return act(mind, t);
  },
};

export function botInput(mind: BotMind, state: OlimpiadaState, id: number): Input {
  const { skill } = mind;
  if (state.phase !== 'play') {
    Object.assign(mind, { due: -1, key: -1, hold: -1, aim: 0, want: 0, nextAt: 0 });
    return IDLE_INPUT;
  }
  const t = clockOf(state);
  if (skill.style === 'idle') return IDLE_INPUT;
  if (skill.style === 'holder') return { ...IDLE_INPUT, left: t === 1, act: t === 1, holdUp: true, holdDown: true, hold: true };
  if (skill.style === 'masher') {
    // Wali we wszystko naraz i macha myszą na oślep.
    const hit = due(mind, t, skill.mash);
    if (hit) mind.foot = mind.foot < 0 ? 1 : -1;
    const spot = Math.floor(nextRandom(mind) * 6);
    return { ...IDLE_INPUT, ...(hit && { ...foot(mind.foot), act: true, spot }), hold: t % 8 < 4, aim: nextRandom(mind) };
  }
  // Na strzał też trzeba zareagować.
  const { body } = state.players[id]!;
  if (t < skill.react * 0.7 || body.done) return IDLE_INPUT;
  return { ...IDLE_INPUT, ...PLAYS[sportOf(state)](mind, body, t, state.course) };
}

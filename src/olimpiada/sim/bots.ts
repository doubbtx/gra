import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { BIKE, DIVE, FENCE, HAMMER, HORSE, SKI, type SportKey, VAULT, WALK } from '../data/rules.ts';
import { clockOf, IDLE_INPUT, sportOf } from './olimpiada.ts';
import { judgeIn, landAt } from './sports.ts';
import type { Body, Input, OlimpiadaState, Side } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Kiedy i czym naciśnie, zaplanowane wcześniej. `key` mówi, do czego był ten plan, żeby nie planować dwa razy. */
  due: number;
  side: Side;
  key: number;
  hold: Side;
  /** Ostatni klawisz w biegu na zmianę. */
  foot: Side;
  nextAt: number;
};
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, due: -1, side: 0, key: -1, hold: 0, foot: 1, nextAt: 0 });

/** Losowa pomyłka wokół zera: zwykle mała, czasem do trzech razy większa niż `size`. */
const miss = (mind: BotMind, size: number): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind) - 1.5) * 2 * size;
const press = (side: Side): Input => ({ left: side < 0, right: side > 0, holdLeft: side < 0, holdRight: side > 0 });

/** Na zmianę, co `every` ticków. */
function mash(mind: BotMind, t: number, every: number): Input {
  if (t < mind.nextAt) return IDLE_INPUT;
  mind.nextAt = t + Math.max(4, Math.round(every + miss(mind, 1.1)));
  if (nextRandom(mind) >= mind.skill.slip) mind.foot = mind.foot < 0 ? 1 : -1;
  return press(mind.foot);
}
/** Jedno naciśnięcie w zaplanowanej chwili. Plan powstaje raz na `key`. */
function plan(mind: BotMind, key: number, at: number, side: Side): void {
  if (mind.key === key) return;
  Object.assign(mind, { key, due: Math.round(at + miss(mind, mind.skill.aim)), side });
}
function act(mind: BotMind, t: number): Input {
  if (mind.due < 0 || t < mind.due) return IDLE_INPUT;
  mind.due = -1;
  return press(mind.side);
}
/** Wahadło: patrzy, dokąd się przechyla, i odpycha w drugą stronę, z opóźnieniem. */
const lean = (body: Body, ahead: number): number => body.a + body.b * ahead;

const PLAYS: Record<SportKey, (mind: BotMind, body: Body, t: number, course: readonly number[]) => Input> = {
  sprint: (mind, _b, t) => mash(mind, t, mind.skill.mash),
  walk(mind, body, t, course) {
    const left = judgeIn(course, t);
    // Zwalnia, gdy sędzia opuszcza gazetę: widzi to `warn` ticków wcześniej, a reaguje po swojemu.
    const seen = left <= WALK.warn - mind.skill.react;
    if (seen && left > 0) return IDLE_INPUT;
    if (!left) return body.v < WALK.legal * 0.55 ? mash(mind, t, 26 + mind.skill.aim) : IDLE_INPUT;
    return mash(mind, t, mind.skill.mash);
  },
  horse(mind, body, t, course) {
    const [at, wide] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at === undefined || body.stage) return act(mind, t);
    const long = nextRandom(mind) < mind.skill.slip ? 1 - wide! : wide!;
    const middle = (at + (wide ? HORSE.wide / 2 : 0) - body.x) / Math.max(body.v, HORSE.pace * 0.8);
    const wait = middle - HORSE.hops[long]! / 2;
    if (mind.key !== body.n && wait < 14) plan(mind, body.n, t + Math.max(0, wait), long ? 1 : -1);
    return act(mind, t);
  },
  vault(mind, body, t) {
    if (body.stage === 0) return body.x > VAULT.runway - 0.4 ? IDLE_INPUT : mash(mind, t, mind.skill.mash);
    if (body.stage === 1) plan(mind, body.tries.length, body.since + VAULT.bend * VAULT.best, 1);
    return body.stage === 1 ? act(mind, t) : IDLE_INPUT;
  },
  hammer(mind, body, t) {
    if (body.stage) return IDLE_INPUT;
    const lap = Math.floor(body.a);
    const ready = body.v >= HAMMER.fast * 0.97 || t - body.since > HAMMER.dizzy - 130;
    const aim = ready ? Math.ceil(body.a) : lap + (body.a - lap > HAMMER.tap ? 1 : 0) + HAMMER.tap;
    plan(mind, body.tries.length * 100 + aim * 2, t + (aim - body.a) / Math.max(body.v, 0.005), ready ? 1 : -1);
    return act(mind, t);
  },
  lift(mind, body, t) {
    if (body.stage === 0) return mash(mind, t, mind.skill.mash);
    if (body.stage === 2 || t < mind.nextAt) return IDLE_INPUT;
    const way = lean(body, 14);
    if (Math.abs(way) < 0.16) return IDLE_INPUT;
    mind.nextAt = t + Math.round(mind.skill.react * 0.62 + Math.abs(miss(mind, 2)));
    return press(way > 0 ? -1 : 1);
  },
  bike(mind, body, t, course) {
    // Zmianę terenu widać z daleka, ale ręce przestawiają się dopiero po chwili.
    const land = BIKE.lands[landAt(course, body.x - mind.skill.react * body.v * 0.8)]!;
    return mash(mind, t, Math.max(land.beat * 0.62, land.beat + miss(mind, mind.skill.aim * 0.4)));
  },
  ski(mind, body, t) {
    if (body.stage === 0) {
      plan(mind, body.tries.length * 2, body.since + SKI.inrun, 1);
      return act(mind, t);
    }
    if (body.stage !== 1) return IDLE_INPUT;
    const left = SKI.flight - (t - body.since);
    if (left <= SKI.land + 2) {
      plan(mind, body.tries.length * 2 + 1, t + left - SKI.ideal, -1);
      return act(mind, t);
    }
    if (t >= mind.nextAt) {
      const way = lean(body, 20);
      const next: Side = Math.abs(way) < 0.1 ? 0 : way > 0 ? -1 : 1;
      if (next !== mind.hold) {
        mind.hold = next;
        mind.nextAt = t + Math.round(mind.skill.react * 0.6);
        if (next) return press(next);
      }
    }
    return { left: false, right: false, holdLeft: mind.hold < 0, holdRight: mind.hold > 0 };
  },
  swim(mind, body, t, course) {
    const at = course[body.n];
    if (at !== undefined && mind.key !== body.n) plan(mind, body.n, at - mind.skill.aim * 0.2, (body.n % 2 ? 1 : -1) * (nextRandom(mind) < mind.skill.slip ? -1 : 1) as Side);
    return act(mind, t);
  },
  dive(mind, body, t) {
    if (body.stage !== 1) return IDLE_INPUT;
    // Zna na pamięć, kiedy puścić, żeby wyszły trzy salta, a potem poprawia tym, co widzi.
    const left = DIVE.fall - (t - body.since);
    const drift = (v: number) => left * DIVE.open + (v - DIVE.open) / DIVE.turn;
    const want = (mind.skill.react < 17 ? 3.5 : 2.5) + miss(mind, mind.skill.aim * 0.008);
    const tuck = body.a + drift(body.v) + mind.skill.aim * 0.006 < want && left > 4;
    return { left: tuck && !mind.hold, right: false, holdLeft: tuck, holdRight: !!(mind.hold = tuck ? 1 : 0) && false };
  },
  ribbon(mind, body, t, course) {
    const at = course[body.n * 2];
    if (at !== undefined && mind.key !== body.n) plan(mind, body.n, at, (course[body.n * 2 + 1]! * (nextRandom(mind) < mind.skill.slip ? -1 : 1)) as Side);
    return act(mind, t);
  },
  fence(mind, body, t, course) {
    const [at, side] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at !== undefined && t >= at && mind.key !== body.n) {
      const fooled = !side && nextRandom(mind) < mind.skill.slip * 6;
      if (!side && !fooled) mind.key = body.n;
      else plan(mind, body.n, at + mind.skill.react + 2, ((side || 1) * (nextRandom(mind) < mind.skill.slip * 2 ? -1 : 1)) as Side);
      if (mind.due >= 0) mind.due = Math.max(mind.due, at + FENCE.human);
    }
    return act(mind, t);
  },
};

export function botInput(mind: BotMind, state: OlimpiadaState, id: number): Input {
  const { skill } = mind;
  if (state.phase !== 'play') {
    Object.assign(mind, { due: -1, key: -1, hold: 0, nextAt: 0 });
    return IDLE_INPUT;
  }
  const t = clockOf(state);
  if (skill.style === 'idle') return IDLE_INPUT;
  if (skill.style === 'holder') return { left: t === 1, right: false, holdLeft: true, holdRight: false };
  if (skill.style === 'masher') return mash(mind, t, skill.mash);
  // Na strzał też trzeba zareagować.
  if (t < skill.react * 0.7) return IDLE_INPUT;
  const { body } = state.players[id]!;
  return body.done ? IDLE_INPUT : PLAYS[sportOf(state)](mind, body, t, state.course);
}

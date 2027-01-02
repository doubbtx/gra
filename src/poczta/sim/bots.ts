import { nextRandom } from '../../sim/rng.ts';
import type { BotSkill } from '../data/bots.ts';
import { KINDS, RULES } from '../data/rules.ts';
import { canStamp, IDLE_INPUT, isFree, isOpen, timesOf } from './poczta.ts';
import type { Input, Pack, PocztaState } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Na którą paczkę się zdecydował, po co i kiedy kliknie. */
  pack: number;
  stamp: boolean;
  when: number;
  /** Czy teraz bierze w ciemno, czy czeka na prześwietlenie. */
  daring: boolean;
  /** Własna liczba do przeczuć, żeby każdy bot mylił się co do innych paczek. */
  own: number;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { rng: seed, skill, pack: 0, stamp: false, when: 0, daring: false, own: 0 };
  for (let i = 0; i < 3; i++) mind.own = Math.floor(nextRandom(mind) * 1e9);
  return mind;
}

/** Zdanie bota o paczce przed prześwietleniem. Zawsze takie samo dla tej samej paczki, więc nie zmienia go co tick. */
const hunch = (mind: BotMind, pack: Pack, salt: number): number => {
  const roll = { rng: (pack.id * 7919 + salt * 104729 + mind.own) >>> 0 };
  nextRandom(roll);
  return nextRandom(roll);
};

/** Ile bot spodziewa się dostać za paczkę. */
function worth(mind: BotMind, state: PocztaState, id: number, pack: Pack): number {
  const { skill } = mind;
  const kind = KINDS[pack.kind];
  if (pack.seenAt) return state.tick - pack.seenAt < skill.look / 3 ? -9 : kind.good ? kind.points : -9;
  if (!mind.daring || state.tick - pack.born < skill.look) return -9;
  if (pack.fake === id) return kind.good ? kind.points + RULES.dark : -9;
  const sure = pack.fake >= 0 ? hunch(mind, pack, 2) >= skill.naive : !pack.plain && hunch(mind, pack, 1) >= skill.blind;
  if (sure) return kind.good ? kind.points + RULES.dark : -9;
  // Nie ma pewności: gładka paczka kusi, a pomylona wygląda na dobrą.
  return pack.plain ? (hunch(mind, pack, 3) < 0.25 ? 1.5 : -9) : pack.fake >= 0 ? 4 : kind.good ? -9 : 5;
}

export function botInput(mind: BotMind, state: PocztaState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || !isFree(state, p)) {
    mind.pack = 0;
    return IDLE_INPUT;
  }
  if (mind.pack && state.tick + 1 >= mind.when) {
    const { pack, stamp } = mind;
    mind.pack = 0;
    return stamp ? { ...IDLE_INPUT, stamp: true, mark: pack } : { ...IDLE_INPUT, grab: true, pick: pack };
  }
  const aimed = state.packs.find((it) => it.id === mind.pack);
  // Widzi, że ktoś już sięgnął, więc czasem zdąży cofnąć rękę.
  if (mind.pack && (!aimed || (aimed.by >= 0 && state.tick - (aimed.takeAt - RULES.grab.fly) > 6))) mind.pack = 0;
  if (mind.pack) return IDLE_INPUT;
  const open = state.packs.filter((pack) => isOpen(pack) && pack.by < 0 && (state.way > 0 ? pack.x < 0.9 : pack.x > 0.1));
  const wait = () => state.tick + Math.round(skill.hand[0] + nextRandom(mind) * (skill.hand[1] - skill.hand[0]));
  if (skill.way === 'masher') {
    const any = open[Math.floor(nextRandom(mind) * open.length)];
    if (any) Object.assign(mind, { pack: any.id, stamp: false, when: wait() });
    return IDLE_INPUT;
  }
  if (canStamp(state, p) && nextRandom(mind) < skill.stamp / 90) {
    const trap = open.find((pack) => !pack.seenAt && pack.fake < 0 && !KINDS[pack.kind].good && !pack.plain && state.tick - pack.born > skill.look && Math.abs(pack.x - RULES.scan) > 0.18);
    if (trap) {
      Object.assign(mind, { pack: trap.id, stamp: true, when: wait() });
      return IDLE_INPUT;
    }
  }
  if (nextRandom(mind) < 0.03) mind.daring = nextRandom(mind) < skill.dare;
  let [best, most] = [0, 0.5];
  for (const pack of open) {
    // Bierze to, co warte najwięcej, ale z lekkim rozrzutem, żeby nie wszyscy rzucali się na to samo.
    const value = worth(mind, state, id, pack) * (0.7 + hunch(mind, pack, 5) * 0.6) * (1 + 0.1 * timesOf(p));
    if (value > most) [most, best] = [value, pack.id];
  }
  if (best) Object.assign(mind, { pack: best, stamp: false, when: wait() });
  return IDLE_INPUT;
}

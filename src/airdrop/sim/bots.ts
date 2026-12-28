import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { IDLE_INPUT, isTumbling, lateOf, preyOf } from './airdrop.ts';
import type { AirdropState, Can, Input, Player } from './types.ts';

export type BotSkill = {
  /** Na jakiej wysokości zwykle otwiera i o ile różnią się od tego kolejne skoki, w metrach. */
  low: number;
  spread: number;
  /** O jaką część myli się w ocenie wysokości. Z popsutym wysokościomierzem trzy razy bardziej. */
  blur: number;
  /** Jak zdecydowanie leci tam, gdzie chce, od 0 do 1. */
  steer: number;
  /** Szansa na tick, że zaczepi kogoś w zasięgu, i po ilu tickach odkopuje tego, kto trzyma go za linkę. */
  fight: number;
  react: number;
  /** Jak często nurkuje, żeby być przy puszkach przed innymi. */
  rush: number;
  /** Jak często w porę zauważa klucz gęsi pod sobą. */
  wary: number;
  /** Dziwactwa do pomiarów: otwiera od razu, nigdy, nie zbiera, nie zaczepia, tylko zaczepia albo nie przejmuje się gęsiami. */
  trick?: 'coward' | 'stone' | 'blind' | 'calm' | 'bully' | 'tame';
};

export type BotMind = { skill: BotSkill; rng: number; jump: number; goal: number; blur: number; rushes: boolean; heldFor: number; tugs: boolean; wary: boolean[] };

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, jump: -1, goal: 0, blur: 0, rushes: false, heldFor: 0, tugs: false, wary: [] });

/** Liczba od -1 do 1, najczęściej blisko zera. */
const slip = (mind: BotMind): number => nextRandom(mind) + nextRandom(mind) - 1;

export function botInput(mind: BotMind, state: AirdropState, player: number): Input {
  const { skill } = mind;
  const me = state.players[player]!;
  if (mind.jump !== state.jump) {
    mind.jump = state.jump;
    // Co skok pęka gdzie indziej, więc nie da się go nauczyć.
    mind.goal = Math.max(24, skill.low + slip(mind) * skill.spread);
    mind.blur = slip(mind) * skill.blur * (state.gauges[state.jump] === 'fine' ? 1 : 3);
    mind.rushes = nextRandom(mind) < skill.rush;
    mind.heldFor = 0;
    mind.tugs = false;
    mind.wary = state.flocks.map(() => nextRandom(mind) < skill.wary && skill.trick !== 'tame');
  }
  if (state.phase !== 'fall' || (me.how !== 'air' && me.how !== 'chute')) return IDLE_INPUT;
  if (me.how === 'chute') {
    // Nad ziemią przestaje się kręcić, bo inaczej wbije się w nią razem ze spadochronem.
    const far = away(me, state.spot);
    return { ...IDLE_INPUT, ...steer(mind, me, state.spot, 1.2), dive: me.z > 60 && far < me.z * 0.5 };
  }
  if (isTumbling(state, me)) return IDLE_INPUT;

  const seen = me.z * (1 + mind.blur);
  // Kto ma spadochron z atestem, może poczekać o te kilkanaście metrów dłużej.
  const spare = ((RULES.chute.late - lateOf(me)) * RULES.flat.fall) / TICKS_PER_SECOND;
  const goal = skill.trick === 'coward' ? 600 : mind.goal - spare;
  if (skill.trick !== 'stone') {
    const rivals = state.players.filter((p) => p !== me);
    const beaten = rivals.every((p) => p.how !== 'air' && (p.crashed || p.openedAt > me.z + 4));
    // Gdy wszyscy już pękli wyżej, nie ma po co czekać dłużej.
    if (seen <= goal || (beaten && seen < 400 && nextRandom(mind) < 0.08)) return { ...IDLE_INPUT, open: true };
  }

  const holder = state.players.findIndex((p) => p.tugWhom === player);
  mind.heldFor = holder >= 0 ? mind.heldFor + 1 : 0;
  const prey = preyOf(state, player);
  const angry = skill.trick !== 'calm' && prey >= 0;
  // Z gęsią na plecach kopie się każdego, bo ptak przeskoczy na niego.
  const passes = me.goose >= 0 && prey >= 0 && state.players[prey]!.goose < 0 && skill.trick !== 'tame' && nextRandom(mind) < 2 / skill.react;
  const kick = state.tick >= me.kickAt && prey >= 0 && (passes || mind.heldFor > skill.react || (angry && me.tugWhom < 0 && nextRandom(mind) < skill.fight));
  // Linkę szarpie się wysoko. Nisko byłby to prezent, bo złapany otworzyłby najniżej.
  if (me.tugWhom < 0) mind.tugs = angry && me.z > 230 && state.tick >= me.tugAt && nextRandom(mind) < skill.fight * 0.7;
  const tug = mind.tugs && me.z > 180;

  const flock = state.flocks.findIndex((f, i) => mind.wary[i] && me.goose < 0 && me.z > f.z && me.z - f.z < 130 && away(me, f) < 18);
  if (flock >= 0) {
    const f = state.flocks[flock]!;
    const far = away(me, f);
    const [x, y] = far > 0.5 ? [(me.x - f.x) / far, (me.y - f.y) / far] : [1, 0];
    return { x: x * skill.steer, y: y * skill.steer, dive: false, tug: false, open: false, kick };
  }
  const shakes = me.goose >= 0 && me.z > 230 && state.tick - me.goose > skill.react && skill.trick !== 'tame';

  const target = skill.trick === 'bully' ? (victim(state, player) ?? state.spot) : (skill.trick === 'blind' ? undefined : pick(state, me)) ?? state.spot;
  const drop = 'worth' in target ? me.z - (target as Can).z : me.z;
  const far = away(me, target);
  // Nurkuje, gdy do puszki daleko w dół, a blisko w bok. Nad ziemią wraca na płasko, żeby spadochron zdążył.
  const dive = shakes || (mind.rushes && me.z > 260 && drop > 40 && far < drop * 0.16);
  return { ...steer(mind, me, target, 1), dive, tug, open: false, kick };
}

const away = (me: Player, to: { x: number; y: number }): number => {
  const [x, y] = [to.x - me.x, to.y - me.y];
  return Math.sqrt(x * x + y * y);
};

/** Kierunek do celu, z wyhamowaniem tuż przed nim. */
function steer(mind: BotMind, me: Player, to: { x: number; y: number }, ahead: number): { x: number; y: number } {
  const x = to.x - me.x - me.vx * 0.35 * ahead;
  const y = to.y - me.y - me.vy * 0.35 * ahead;
  const far = Math.sqrt(x * x + y * y);
  if (far < 0.8) return { x: 0, y: 0 };
  const push = Math.min(1, far / 7) * mind.skill.steer;
  return { x: (x / far) * push, y: (y / far) * push };
}

/** Najbliższa puszka, do której da się dolecieć. Złota jest warta dłuższej drogi. */
function pick(state: AirdropState, me: Player): Can | undefined {
  let best: Can | undefined;
  let most = 0;
  for (const can of state.cans) {
    const drop = me.z - can.z;
    if (can.by >= 0 || drop < 6) continue;
    const far = Math.max(0, away(me, can) - RULES.cans.reach * 0.5);
    const time = drop / RULES.flat.fall;
    if (far > time * RULES.flat.side * 0.72) continue;
    const value = can.worth / (30 + drop + far);
    if (value > most) [most, best] = [value, can];
  }
  return best;
}

/** Najbliższy spadający rywal, dla bota, który tylko zaczepia. */
function victim(state: AirdropState, player: number): Player | undefined {
  const me = state.players[player]!;
  return state.players.filter((p, id) => id !== player && p.how === 'air').sort((a, b) => away(me, a) + Math.abs(a.z - me.z) - away(me, b) - Math.abs(b.z - me.z))[0];
}

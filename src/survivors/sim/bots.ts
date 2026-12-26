import { nextRandom } from '../../sim/rng.ts';
import { BOAR, BOOTS, FIELD, FOES, GEAR_MOST, HANDS, HORN, MOOSE, RULES, SENT, SLIPPERS, SOUP, TINS } from '../data/rules.ts';
import type { Input, Player, SurvivorsState } from './types.ts';
import { IDLE_INPUT, isBeast } from './watch.ts';

export type BotSkill = {
  /** Co tyle ticków wybiera kierunek na nowo. */
  thinkEvery: number;
  /** Z tej odległości zaczyna uważać na wroga. */
  sight: number;
  /** Ile waży dla niego niebezpieczeństwo. */
  fear: number;
  /** Jak bardzo się myli w ocenie. */
  noise: number;
  /** Jak często wybiera kartę z głową, a nie na chybił trafił. */
  wise: number;
  /** Tyle ticków czyta karty. */
  pickFrom: number;
  pickTo: number;
};

/** Wszystko, co bot pamięta. Też daje się zapisać do JSON. */
export type BotMind = { rng: number; skill: BotSkill; moveX: number; moveY: number; thinkAt: number; pickAt: number; offer: number };

const D = 0.70710678;
/** Osiem kierunków z klawiatury i stanie w miejscu. */
const WAYS = [[0, 0], [1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D], [0, -1], [D, -D]] as const;
/** Na tyle ticków w przód wyobraża sobie, gdzie będzie. */
const AHEAD = 24;
/** Konserwy dalej niż stąd go nie kuszą. */
const TEMPTING = 460;

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed | 0, skill, moveX: 0, moveY: 0, thinkAt: 0, pickAt: 0, offer: 0 });

export function botInput(mind: BotMind, state: SurvivorsState, player: number): Input {
  if (state.phase !== 'play') return IDLE_INPUT;
  const me = state.players[player]!;
  if (state.tick >= mind.thinkAt) {
    mind.thinkAt = state.tick + mind.skill.thinkEvery + Math.floor(nextRandom(mind) * 4);
    if (isBeast(state, me)) chase(mind, state, me);
    else steer(mind, state, me);
  }
  const card = pick(mind, state, me);
  return { moveX: mind.moveX, moveY: mind.moveY, pick1: card === 0, pick2: card === 1, pick3: card === 2 };
}

/** Ocenia dziewięć miejsc, w których może zaraz być: ile tam konserw, a ile kłów. */
function steer(mind: BotMind, state: SurvivorsState, me: Player): void {
  const { foes, tins } = state;
  const { sight, fear, noise } = mind.skill;
  const scared = fear * (me.health <= 2 ? 1.8 : 1) * (state.tick < me.safeUntil ? 0.6 : 1);
  let best = -Infinity;
  for (const [wx, wy] of WAYS) {
    const x = Math.max(RULES.bodyRadius, Math.min(FIELD.width - RULES.bodyRadius, me.x + wx * RULES.walkSpeed * AHEAD));
    const y = Math.max(RULES.bodyRadius, Math.min(FIELD.height - RULES.bodyRadius, me.y + wy * RULES.walkSpeed * AHEAD));
    let score = nextRandom(mind) * noise;
    for (let i = 0; i < tins.x.length; i++) {
      const dx = tins.x[i]! - x;
      const dy = tins.y[i]! - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < TEMPTING * TEMPTING) score += (tins.value[i]! * 60) / (Math.sqrt(d2) + 60);
    }
    for (let i = 0; i < foes.x.length; i++) {
      const kind = foes.kind[i]!;
      const dx = foes.x[i]! - x;
      const dy = foes.y[i]! - y;
      const near = sight + FOES[kind]!.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= near * near) continue;
      const close = 1 - Math.sqrt(d2) / near;
      score -= close * close * scared * (kind === MOOSE ? 14 : kind === BOAR || kind === SENT ? 6 : 3.2);
    }
    for (const other of state.players) {
      if (other === me || !isBeast(state, other)) continue;
      const dx = other.x - x;
      const dy = other.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 200 * 200) score -= (1 - Math.sqrt(d2) / 200) * scared * 6;
    }
    // Z brzegu lasu wychodzą wrogowie, a w kącie nie ma dokąd uciec.
    const edge = Math.min(x, FIELD.width - x, y, FIELD.height - y);
    if (edge < 110) score -= (1 - edge / 110) * 1.6 * fear;
    if (score <= best) continue;
    best = score;
    mind.moveX = wx;
    mind.moveY = wy;
  }
}

/** Jako dzik biegnie na najbliższego, a bogatszego lubi bardziej. */
function chase(mind: BotMind, state: SurvivorsState, me: Player): void {
  let best = -Infinity;
  let target: Player | null = null;
  for (const p of state.players) {
    if (p === me || isBeast(state, p) || p.safeUntil > state.tick + 30) continue;
    const score = -Math.sqrt((p.x - me.x) * (p.x - me.x) + (p.y - me.y) * (p.y - me.y)) + p.points * 2 * mind.skill.wise + nextRandom(mind) * 200 * mind.skill.noise;
    if (score <= best) continue;
    best = score;
    target = p;
  }
  if (!target) return;
  const dx = target.x + target.vx * 10 - me.x;
  const dy = target.y + target.vy * 10 - me.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  mind.moveX = d > 1 ? dx / d : 0;
  mind.moveY = d > 1 ? dy / d : 0;
}

/** Numer karty albo -1, gdy jeszcze czyta. */
function pick(mind: BotMind, state: SurvivorsState, me: Player): number {
  if (!me.offer.length) return -1;
  if (mind.offer !== me.spent + 1) {
    mind.offer = me.spent + 1;
    mind.pickAt = state.tick + mind.skill.pickFrom + Math.floor(nextRandom(mind) * (mind.skill.pickTo - mind.skill.pickFrom + 1));
  }
  if (state.tick < mind.pickAt) return -1;
  // Przez internet wybór dochodzi z opóźnieniem, więc drugi raz naciska dopiero po chwili.
  mind.pickAt = state.tick + 30;
  if (nextRandom(mind) >= mind.skill.wise) return Math.floor(nextRandom(mind) * 3);
  const left = (state.phaseEndsAt - state.tick) / RULES.playTicks;
  const [a, b] = me.offer as [number, number];
  const worth = [gearWorth(me, a, left), gearWorth(me, b, left), RULES.reportReward * 1.5];
  return worth.indexOf(Math.max(...worth));
}

/** Ile mniej więcej konserw da jeszcze to ulepszenie do końca gry. Liczby wyszły z porównania tysięcy partii. */
export function gearWorth(me: Player, gear: number, left: number): number {
  const base = { [SLIPPERS]: 60, [SOUP]: 95, [TINS]: 75, [HORN]: 60, [BOOTS]: 50, [HANDS]: 105 }[gear]!;
  const fresh = me.gear[gear]! / GEAR_MOST[gear]!;
  return base * left * (1 - fresh * 0.35);
}

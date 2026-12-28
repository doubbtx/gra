import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { RULES } from '../data/rules.ts';
import { KINDS } from '../data/things.ts';
import { IDLE_INPUT, isHidden, isIn, likeAt, seekerOf } from './junk.ts';
import { dist, middleOf, nearestOpen, routeTo, sightOf, stashOf } from './stash.ts';
import type { Input, JunkState } from './types.ts';

export type BotSkill = {
  /** Jak szybko obraca się szukający (część różnicy na tick) i o ile metrów się myli. */
  turn: number;
  shaky: number;
  /** Szansa, że zauważy nadliczbowy grat, i jak dokładnie słyszy, skąd dobiega hałas (w metrach). */
  memory: number;
  ears: number;
  /** Od jakiego podejrzenia strzela. */
  sure: number;
  /** Czy chowa się za pospolity grat i obok takich samych. */
  hide: number;
  /** Szansa na tick, że zagwiżdże za plecami kwatermistrza. */
  cheek: number;
  /** Jak często znaleziony zdradza schowanych, zamiast kopać puste graty. */
  snitch: number;
  /** Dziwactwa do pomiarów. */
  trick?: 'idle' | 'mad' | 'shy' | 'loud' | 'runner' | 'rare' | 'snitch' | 'bluff' | 'calm' | 'deaf';
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  phase: string;
  path: Vec[];
  /** Dokąd idzie i kiedy sprawdzi to jeszcze raz. */
  goal: Vec | null;
  thinkAt: number;
  /** Rodzaj grata, za który chce się przebrać. */
  want: number;
  /** Podejrzenia: numer grata, a dla graczy 1000 i numer. */
  doubt: Record<number, number>;
  seen: Record<number, boolean>;
  target: number;
  lag: number;
  off: Vec;
  foot: { thing: number; whom: number } | null;
  lookX: number;
  lookY: number;
};

const WHO = 1000;
const NOTICE = 7.5;

export const createBot = (skill: BotSkill, seed: number): BotMind => ({
  skill, rng: seed | 0, round: -1, phase: '', path: [], goal: null, thinkAt: 0, want: -1, doubt: {}, seen: {}, target: -1, lag: 0, off: { x: 0, y: 0 }, foot: null, lookX: 1, lookY: 0,
});

export function botInput(mind: BotMind, state: JunkState, id: number): Input {
  if (mind.round !== state.round || mind.phase !== state.phase) {
    Object.assign(mind, { round: state.round, phase: state.phase, path: [], goal: null, thinkAt: state.tick, doubt: {}, seen: {}, target: -1, foot: null });
    if (state.phase === 'hide') mind.want = -1;
  }
  const me = state.players[id]!;
  if (mind.skill.trick === 'idle' || state.phase === 'show' || state.phase === 'over' || !isIn(state, id)) return IDLE_INPUT;
  if (id === seekerOf(state)) return seek(mind, state, id);
  if (me.foundAt >= 0) return roam(mind, state, id);
  return state.phase === 'hide' ? hide(mind, state, id) : lurk(mind, state, id);
}

const pick = <T>(mind: BotMind, list: readonly T[]): T => list[Math.floor(nextRandom(mind) * list.length)]!;

/** Idzie po drodze do celu. */
function walk(mind: BotMind, state: JunkState, id: number, near = 0.12): { moveX: number; moveY: number } {
  const me = state.players[id]!;
  while (mind.path.length && dist(me.x, me.y, mind.path[0]!.x, mind.path[0]!.y) < (mind.path.length > 1 ? 0.3 : near)) mind.path.shift();
  const next = mind.path[0];
  if (!next) return { moveX: 0, moveY: 0 };
  const far = dist(me.x, me.y, next.x, next.y);
  return { moveX: (next.x - me.x) / far, moveY: (next.y - me.y) / far };
}

function send(mind: BotMind, state: JunkState, id: number, goal: Vec): void {
  const me = state.players[id]!;
  mind.goal = goal;
  mind.path = routeTo(stashOf(state.stash), me, goal);
}

/** Chowanie: wybiera, czym będzie, podchodzi do wzoru, przebiera się i staje tam, gdzie taki grat pasuje. */
function hide(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const { things } = stashOf(state.stash);
  if (mind.want < 0) {
    const wise = nextRandom(mind) < skill.hide;
    const near = things.map((t, i) => ({ i, t, far: dist(me.x, me.y, t.x, t.y) })).filter(({ t, far }) => far < 9 && t.x > -7);
    const common = near.filter(({ t }) => (skill.trick === 'rare' ? KINDS[t.kind]!.count[1] <= 3 : KINDS[t.kind]!.count[1] >= 8));
    const { t } = pick(mind, wise || skill.trick === 'rare' ? (common.length ? common : near) : near) ?? { t: things[0]! };
    mind.want = t.kind;
    send(mind, state, id, t);
  }
  let [lookX, lookY] = [me.lookX, me.lookY];
  let act = false;
  if (me.kind !== mind.want) {
    const model = things.map((t) => ({ t, far: dist(me.x, me.y, t.x, t.y) })).filter(({ t, far }) => t.kind === mind.want && far < RULES.hider.reach - 0.3).sort((a, b) => a.far - b.far)[0];
    if (model) {
      [lookX, lookY] = [(model.t.x - me.x) / model.far, (model.t.y - me.y) / model.far];
      act = state.tick >= me.readyAt && likeAt(state, id) === mind.want;
    }
  } else if (mind.goal && mind.thinkAt <= state.tick) {
    mind.thinkAt = state.tick + 9999;
    send(mind, state, id, spotFor(mind, state, id));
  }
  return { ...IDLE_INPUT, ...walk(mind, state, id), lookX, lookY, act };
}

/** Wolne miejsce, w którym nikt nie zdziwi się tym gratem: przy innym takim samym albo pod ścianą, daleko od drzwi. */
function spotFor(mind: BotMind, state: JunkState, id: number): Vec {
  const me = state.players[id]!;
  const stash = stashOf(state.stash);
  let best: Vec = me;
  let most = -99;
  for (let i = 0; i < 26; i++) {
    const cell = nearestOpen(stash, { x: me.x + (nextRandom(mind) * 2 - 1) * 6, y: me.y + (nextRandom(mind) * 2 - 1) * 6 });
    if (cell < 0) continue;
    const at = middleOf(cell);
    const close = stash.things.filter((t) => dist(t.x, t.y, at.x, at.y) < 1.5);
    const score = Math.min(2, close.length) + (close.some((t) => t.kind === me.kind) ? 1.5 * mind.skill.hide : 0) + (at.x + RULES.hall.w) * 0.05 + nextRandom(mind) * 2
      - state.players.filter((o, other) => other !== id && isHidden(state, other) && dist(o.x, o.y, at.x, at.y) < 2).length * 2;
    if (score > most) [best, most] = [at, score];
  }
  return best;
}

/** Schowany w trakcie szukania: stoi, a gdy kwatermistrz jest blisko i patrzy gdzie indziej, gwiżdże. */
function lurk(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const seeker = state.players[seekerOf(state)]!;
  const far = dist(me.x, me.y, seeker.x, seeker.y);
  const faced = far > 1e-6 ? ((me.x - seeker.x) * seeker.lookX + (me.y - seeker.y) * seeker.lookY) / far : 1;
  const ready = state.tick >= me.noiseAt + RULES.noise.again;
  let sing = ready && far < RULES.noise.near - 0.3 && faced < 0.35 && nextRandom(mind) < skill.cheek;
  if (skill.trick === 'shy') sing = false;
  if (skill.trick === 'loud') sing = ready && far < RULES.noise.near;
  if (skill.trick === 'runner' && !mind.path.length) send(mind, state, id, spotFor(mind, state, id));
  // Po hałasie w cudzym zasięgu dobrze jest przejść gdzie indziej, ale tylko za plecami.
  const hidden = sightOf(stashOf(state.stash).racks, seeker.x, seeker.y, me.x, me.y) < 1;
  if (!mind.path.length && me.noiseAt === state.tick - 1 && hidden && nextRandom(mind) < 0.35 * skill.hide) send(mind, state, id, spotFor(mind, state, id));
  const go = hidden || skill.trick === 'runner' ? walk(mind, state, id) : {};
  return { ...IDLE_INPUT, ...go, sing };
}

/** Znaleziony kopie graty: czasem pusty, żeby nabrać kwatermistrza, a czasem kolegę. */
function roam(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  if (skill.trick === 'calm') return IDLE_INPUT;
  const seeker = state.players[seekerOf(state)]!;
  const { things } = stashOf(state.stash);
  const at = (foot: { thing: number; whom: number }) => (foot.whom >= 0 ? state.players[foot.whom]! : things[foot.thing]!);
  const gone = mind.foot && (mind.foot.whom >= 0 ? !isHidden(state, mind.foot.whom) : state.gone.includes(mind.foot.thing));
  if (!mind.foot || gone || state.tick >= mind.thinkAt) {
    const honest = skill.trick === 'snitch' ? 1 : skill.trick === 'bluff' ? 0 : skill.snitch;
    const pals = state.players.flatMap((_, whom) => (isHidden(state, whom) ? [{ thing: -1, whom }] : []));
    const junk = things.flatMap((_, thing) => (state.gone.includes(thing) ? [] : [{ thing, whom: -1 }]));
    const list = nextRandom(mind) < honest && pals.length ? pals : junk;
    // Kopie to, co kwatermistrz zobaczy i do czego sam ma blisko.
    mind.foot = list.map((foot) => ({ foot, far: dist(at(foot).x, at(foot).y, seeker.x, seeker.y) + dist(at(foot).x, at(foot).y, me.x, me.y) + nextRandom(mind) * 4 })).sort((a, b) => a.far - b.far)[0]?.foot ?? null;
    mind.thinkAt = state.tick + 210;
    if (mind.foot) send(mind, state, id, at(mind.foot));
  }
  if (!mind.foot) return IDLE_INPUT;
  const { x, y } = at(mind.foot);
  const far = Math.max(0.01, dist(me.x, me.y, x, y));
  const [lookX, lookY] = [(x - me.x) / far, (y - me.y) / far];
  const wide = (mind.foot.whom >= 0 ? KINDS[state.players[mind.foot.whom]!.kind]! : KINDS[things[mind.foot.thing]!.kind]!).r;
  const act = state.tick >= me.readyAt && far - wide < RULES.found.reach - 0.15;
  if (act) mind.thinkAt = state.tick + 45;
  const go = act ? {} : mind.path.length ? walk(mind, state, id, 0.2) : { moveX: lookX, moveY: lookY };
  return { ...IDLE_INPUT, ...go, lookX, lookY, act };
}

/** Szukający: chodzi po magazynie i zbiera podejrzenia z tego, co widać i słychać. */
function seek(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const stash = stashOf(state.stash);
  const spots = [
    ...stash.things.flatMap((t, i) => (state.gone.includes(i) ? [] : [{ key: i, x: t.x, y: t.y, h: KINDS[t.kind]!.h, fake: -1 }])),
    ...state.players.flatMap((p, other) => (isHidden(state, other) ? [{ key: WHO + other, x: p.x, y: p.y, h: KINDS[p.kind]!.h, fake: other }] : [])),
  ];
  const seesAt = (x: number, y: number) => {
    const far = dist(me.x, me.y, x, y);
    return far < 0.8 || (((x - me.x) * mind.lookX + (y - me.y) * mind.lookY) / far > 0.55 && sightOf(stash.racks, me.x, me.y, x, y) === 1);
  };
  const add = (key: number, by: number) => (mind.doubt[key] = Math.min(6, (mind.doubt[key] ?? 0) + by));
  for (const e of state.events) {
    if (e.type === 'noise' && skill.trick !== 'deaf') {
      const p = state.players[e.player]!;
      if (dist(p.x, p.y, me.x, me.y) > 11) continue;
      // Umyślny gwizd jest głośniejszy, więc łatwiej trafić, skąd idzie.
      const ears = skill.ears * (e.own ? 0.6 : 1);
      const heard = { x: p.x + (nextRandom(mind) * 2 - 1) * ears, y: p.y + (nextRandom(mind) * 2 - 1) * ears };
      for (const s of spots) add(s.key, 1.5 / (0.6 + dist(s.x, s.y, heard.x, heard.y)));
    }
    if (e.type === 'kick') {
      const { x, y } = e.whom >= 0 ? state.players[e.whom]! : stash.things[e.thing]!;
      if (seesAt(x, y)) add(e.whom >= 0 ? WHO + e.whom : e.thing, 0.5 + nextRandom(mind) * 1.4);
    }
  }
  for (const s of spots) {
    if (s.fake < 0) continue;
    const p = state.players[s.fake]!;
    const far = dist(s.x, s.y, me.x, me.y);
    if (!seesAt(s.x, s.y)) continue;
    if (p.vx * p.vx + p.vy * p.vy > 0.3) add(s.key, 0.12);
    if (far > NOTICE || mind.seen[s.key]) continue;
    mind.seen[s.key] = true;
    // Rzadki grat łatwiej policzyć ze spisem, a samotny na środku przejścia rzuca się w oczy.
    const count = KINDS[p.kind]!.count[1];
    const close = stash.things.filter((t, i) => !state.gone.includes(i) && dist(t.x, t.y, s.x, s.y) < 1.5);
    const odd = !close.length ? 2.2 : close.some((t) => t.kind === p.kind) ? 0.6 : 1.1;
    if (nextRandom(mind) < skill.memory * odd * (count <= 3 ? 2.2 : count <= 5 ? 1.4 : 1)) add(s.key, 2.2);
  }

  const left = state.phaseEndsAt - state.tick;
  // Pod koniec nie ma już czego oszczędzać.
  const sure = skill.trick === 'mad' ? 0 : left < 180 ? skill.sure * 0.55 : skill.sure;
  if (state.tick >= mind.thinkAt || !spots.some((s) => s.key === mind.target)) {
    mind.thinkAt = state.tick + 24;
    let most = sure * 0.55;
    let best = -1;
    for (const s of spots) {
      const far = dist(s.x, s.y, me.x, me.y);
      const score = (skill.trick === 'mad' ? 2 : (mind.doubt[s.key] ?? 0)) - far * 0.09 - (s.key === mind.target ? -0.3 : 0);
      if (score > most) [best, most] = [s.key, score];
    }
    if (best !== mind.target) {
      mind.target = best;
      mind.off = { x: (nextRandom(mind) * 2 - 1) * skill.shaky, y: (nextRandom(mind) * 2 - 1) * skill.shaky };
      mind.lag = state.tick + 14;
      const spot = spots.find((s) => s.key === best);
      if (spot) send(mind, state, id, spot);
    }
    if (best < 0 && !mind.path.length) {
      // Obchód: za każdym razem w inne miejsce, raczej dalekie.
      const goals = Array.from({ length: 4 }, () => pick(mind, stash.things)).sort((a, b) => dist(b.x, b.y, me.x, me.y) - dist(a.x, a.y, me.x, me.y));
      send(mind, state, id, goals[0]!);
    }
  }
  const target = spots.find((s) => s.key === mind.target);
  const ahead = mind.path[0];
  const aim = target && sightOf(stash.racks, me.x, me.y, target.x, target.y) === 1 ? { x: target.x + mind.off.x, y: target.y + mind.off.y } : (ahead ?? target);
  if (aim) {
    const far = Math.max(0.05, dist(me.x, me.y, aim.x, aim.y));
    const [wx, wy] = [(aim.x - me.x) / far, (aim.y - me.y) / far];
    let [lx, ly] = [mind.lookX + (wx - mind.lookX) * skill.turn, mind.lookY + (wy - mind.lookY) * skill.turn];
    // Gdy cel jest dokładnie za plecami, trzeba się w którąś stronę ruszyć.
    if (lx * wx + ly * wy < -0.9) [lx, ly] = [lx - wy * 0.1, ly + wx * 0.1];
    const long = Math.sqrt(lx * lx + ly * ly) || 1;
    [mind.lookX, mind.lookY] = [lx / long, ly / long];
  }
  let act = false;
  let tilt = -0.12;
  let go = walk(mind, state, id, 0.5);
  if (target) {
    const far = Math.max(0.3, dist(me.x, me.y, target.x, target.y));
    const clear = sightOf(stash.racks, me.x, me.y, target.x, target.y) === 1;
    const on = ((target.x + mind.off.x - me.x) * mind.lookX + (target.y + mind.off.y - me.y) * mind.lookY) / Math.max(0.3, dist(me.x, me.y, target.x + mind.off.x, target.y + mind.off.y));
    tilt = (target.h * 0.55 - RULES.seeker.eye) / far;
    const enough = skill.trick === 'mad' || (mind.doubt[target.key] ?? 0) >= sure;
    act = clear && enough && on > 0.992 && far < 7 && state.tick >= me.readyAt && state.tick >= mind.lag;
    if (act) {
      // Trafi albo nie: w obu razach patrzy na to od nowa.
      mind.doubt[target.key] = (mind.doubt[target.key] ?? 0) * 0.45;
      mind.thinkAt = state.tick + 6;
      mind.off = { x: mind.off.x * 0.4, y: mind.off.y * 0.4 };
    }
    if (clear && far < 2.4) go = { moveX: 0, moveY: 0 };
    if (clear && far < 2.4 && !enough) {
      // Z bliska widać, że to zwykły grat.
      mind.doubt[target.key] = (mind.doubt[target.key] ?? 0) * 0.97;
    }
  }
  return { ...IDLE_INPUT, ...go, lookX: mind.lookX, lookY: mind.lookY, tilt: Math.max(-2, Math.min(1, tilt)), act };
}

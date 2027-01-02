import { nextRandom } from '../../sim/rng.ts';
import type { Vec } from '../../sim/types.ts';
import { RULES } from '../data/rules.ts';
import { DARK, KINDS } from '../data/things.ts';
import { exitBy, IDLE_INPUT, isHidden, isIn, likeAt, palAt, roomOf, seekersOf, seeks } from './junk.ts';
import { countsOf, dist, middleOf, nearestOpen, placeOf, roomOfStash, routeTo, sightOf, stashOf } from './stash.ts';
import type { Input, JunkState } from './types.ts';

/**
 * Jak bot gra. Szukając: `turn` to szybkość obracania, `shaky` drżenie ręki, `memory` jak pamięta, co gdzie stało,
 * `ears` o ile myli się, skąd słyszał hałas, a `sure`, ile podejrzeń potrzebuje do strzału.
 * Kradnąc: `hide` to, jak mądrze staje, `wary`, jak często zauważa, że ktoś na niego patrzy, `cheek` gwizdy, a `kick` kopniaki.
 * `trick` włącza strategię do pomiarów.
 */
export type BotSkill = {
  turn: number; shaky: number; memory: number; ears: number; sure: number; hide: number; wary: number; cheek: number; kick: number;
  trick?: 'idle' | 'statue' | 'greedy' | 'single' | 'runner' | 'loud' | 'kicker' | 'mad' | 'deaf' | 'camper';
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  phase: string;
  path: Vec[];
  goal: Vec | null;
  thinkAt: number;
  /** W co chce się przebrać, albo -1. */
  want: number;
  /** Schowany: do kiedy stoi, bo ktoś patrzy, ile chce zebrać, zanim pójdzie do okna, i czy już do niego idzie. */
  freeze: number;
  greed: number;
  home: boolean;
  /** Szukający: podejrzenia wobec gratów i graczy, i na co już zwrócił uwagę. */
  doubt: Record<number, number>;
  seen: Record<number, boolean>;
  target: number;
  lag: number;
  off: Vec;
  lookX: number;
  lookY: number;
};

/** Gracze i graty mają osobne numery w podejrzeniach. */
const WHO = 1000;
const NOTICE = 7.5;

export const createBot = (skill: BotSkill, seed: number): BotMind => ({
  skill, rng: seed | 0, round: -1, phase: '', path: [], goal: null, thinkAt: 0, want: -1, freeze: 0, greed: 1, home: false, doubt: {}, seen: {}, target: -1, lag: 0, off: { x: 0, y: 0 }, lookX: 1, lookY: 0,
});

export function botInput(mind: BotMind, state: JunkState, id: number): Input {
  const me = state.players[id]!;
  if (mind.round !== state.round || mind.phase !== state.phase) {
    Object.assign(mind, { round: state.round, phase: state.phase, path: [], goal: null, thinkAt: state.tick, doubt: {}, seen: {}, target: -1, freeze: 0, home: false, lookX: 1, lookY: 0 });
    if (state.phase === 'hide') mind.want = -1;
    mind.greed = greedOf(mind, state, id);
  }
  if (mind.skill.trick === 'idle' || state.phase === 'show' || state.phase === 'over' || !isIn(state, id)) return IDLE_INPUT;
  if (seeks(state, id)) return seek(mind, state, id);
  if (me.foundAt >= 0) return IDLE_INPUT;
  return state.phase === 'hide' ? hide(mind, state, id) : sneak(mind, state, id);
}

const pick = <T>(mind: BotMind, list: readonly T[]): T => list[Math.floor(nextRandom(mind) * list.length)]!;
/** Ile rzeczy zbiera, zanim ruszy do okna. */
function greedOf(mind: BotMind, state: JunkState, id: number): number {
  const most = roomOf(state.players[id]!);
  const { trick } = mind.skill;
  return trick === 'greedy' ? most : trick === 'single' ? 1 : 1 + Math.floor(nextRandom(mind) * most);
}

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
  mind.goal = goal;
  mind.path = routeTo(stashOf(state.stash), state.players[id]!, goal);
}

/** Chowanie: wybiera, czym będzie, podchodzi do wzoru, przebiera się i staje niedaleko łupu, tam gdzie taki grat pasuje. */
function hide(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const { things, room } = stashOf(state.stash);
  const counts = countsOf(state.stash);
  if (mind.want < 0) {
    const wise = nextRandom(mind) < skill.hide;
    const near = things.map((t, i) => ({ i, t, far: dist(me.x, me.y, t.x, t.y) })).filter(({ t, far }) => far < 9 && t.x > -room.w + 5);
    const common = near.filter(({ t }) => counts[t.kind]![1] >= 8);
    const { t } = pick(mind, wise && common.length ? common : near) ?? { t: things[0]! };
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
    send(mind, state, id, spotFor(mind, state, id, 6));
  }
  return { ...IDLE_INPUT, ...walk(mind, state, id), lookX, lookY, act };
}

/** Wolne miejsce, w którym nikt nie zdziwi się tym gratem: przy innym takim samym albo pod ścianą, blisko łupu, daleko od drzwi. */
function spotFor(mind: BotMind, state: JunkState, id: number, wide: number): Vec {
  const me = state.players[id]!;
  const stash = stashOf(state.stash);
  let best: Vec = me;
  let most = -99;
  for (let i = 0; i < 22; i++) {
    const cell = nearestOpen(stash, { x: me.x + (nextRandom(mind) * 2 - 1) * wide, y: me.y + (nextRandom(mind) * 2 - 1) * wide });
    if (cell < 0) continue;
    const at = middleOf(stash.room, cell);
    const close = stash.things.filter((t) => dist(t.x, t.y, at.x, at.y) < 1.5);
    const prize = Math.min(9, ...state.loot.map((l) => dist(l.x, l.y, at.x, at.y)));
    const score = Math.min(2, close.length) + (close.some((t) => t.kind === me.kind) ? 1.5 * mind.skill.hide : 0) + (at.x + stash.room.w) * 0.05 - prize * 0.25 + nextRandom(mind) * 2
      - state.players.filter((o, other) => other !== id && isHidden(state, other) && dist(o.x, o.y, at.x, at.y) < 2).length * 2;
    if (score > most) [best, most] = [at, score];
  }
  return best;
}

/** Czy któryś szukający patrzy w stronę tego miejsca i nic mu nie zasłania. */
function watched(state: JunkState, x: number, y: number, long: number): boolean {
  const { racks } = stashOf(state.stash);
  return seekersOf(state).some((boss) => {
    const b = state.players[boss]!;
    const far = dist(b.x, b.y, x, y);
    return far < long && (far < 1 || ((x - b.x) * b.lookX + (y - b.y) * b.lookY) / far > 0.6) && sightOf(racks, b.x, b.y, x, y) === 1;
  });
}

/** Złodziej: idzie po łup i do okna, ale zastyga, gdy ktoś patrzy. Gdy kwatermistrz stoi tyłem i blisko, gwiżdże. */
function sneak(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const { trick } = skill;
  const me = state.players[id]!;
  const bosses = seekersOf(state).map((boss) => state.players[boss]!);
  const near = Math.min(...bosses.map((b) => dist(b.x, b.y, me.x, me.y)));
  const eyed = watched(state, me.x, me.y, placeOf(state.stash) === DARK ? RULES.dark : 13);
  const ready = state.tick >= me.noiseAt + RULES.noise.again;
  const sing = ready && near < RULES.noise.near - 0.3 && !eyed && (trick === 'loud' || nextRandom(mind) < skill.cheek);
  if (trick === 'statue') return { ...IDLE_INPUT, lookX: me.lookX, lookY: me.lookY, sing };

  const pal = palAt(state, id);
  const act = pal >= 0 && state.tick >= me.readyAt && near < 9 && (trick === 'kicker' || nextRandom(mind) < skill.kick);
  const left = state.phaseEndsAt - state.tick;
  const { far } = exitBy(state, me.x, me.y);
  mind.home = me.loot.length > 0 && (me.loot.length >= mind.greed || mind.home || (far + 2) * 26 > left);
  if (!me.loot.length && mind.home === false && state.events.some((e) => e.type === 'out' && e.player === id)) mind.greed = greedOf(mind, state, id);

  if (state.tick >= mind.thinkAt || !mind.path.length) {
    mind.thinkAt = state.tick + 40 + Math.floor(nextRandom(mind) * 40);
    if (mind.home) {
      // Okno, przy którym nikt nie stoi.
      const exits = roomOfStash(state.stash).exits.map((e) => ({ e, score: dist(e.x, e.y, me.x, me.y) + Math.max(0, 5 - Math.min(...bosses.map((b) => dist(b.x, b.y, e.x, e.y)))) * 2.5 * skill.wary })).sort((a, b) => a.score - b.score);
      send(mind, state, id, exits[0]!.e);
    } else {
      const loot = state.loot.filter((l) => state.tick >= l.at - 60).map((l) => ({ l, score: dist(l.x, l.y, me.x, me.y) + Math.max(0, 5 - Math.min(...bosses.map((b) => dist(b.x, b.y, l.x, l.y)))) * 1.5 * skill.wary - (l.kind === 2 ? 4 : 0) })).sort((a, b) => a.score - b.score)[0];
      if (loot) send(mind, state, id, loot.l);
      else if (!mind.path.length) send(mind, state, id, spotFor(mind, state, id, 4));
    }
  }
  // Kto widzi, że na niego patrzą, ten staje. Słaby bot zauważa to później i krócej wytrzymuje.
  if (trick !== 'runner' && eyed) {
    if (state.tick < mind.freeze ? state.tick > mind.freeze - 6 && nextRandom(mind) < skill.wary : nextRandom(mind) < 0.03 + skill.wary * 0.12) mind.freeze = state.tick + 24 + Math.floor(nextRandom(mind) * 30);
  }
  // Gdy zaraz nie wytrzyma, lepiej przejść choć kawałek.
  const urge = me.nextNoise - state.tick < 50 && near > 3;
  const stop = state.tick < mind.freeze && !urge;
  const go = stop ? { moveX: 0, moveY: 0 } : walk(mind, state, id);
  let [lookX, lookY] = go.moveX || go.moveY ? [go.moveX, go.moveY] : [me.lookX, me.lookY];
  if (act) {
    const o = state.players[pal]!;
    const long = Math.max(0.01, dist(o.x, o.y, me.x, me.y));
    [lookX, lookY] = [(o.x - me.x) / long, (o.y - me.y) / long];
  }
  return { ...IDLE_INPUT, ...go, lookX, lookY, act, sing };
}

/** Szukający: chodzi od łupu do okien i zbiera podejrzenia z tego, co widać i słychać. */
function seek(mind: BotMind, state: JunkState, id: number): Input {
  const { skill } = mind;
  const me = state.players[id]!;
  const stash = stashOf(state.stash);
  const reach = placeOf(state.stash) === DARK ? RULES.dark : 14;
  const counts = countsOf(state.stash);
  const spots = [
    ...stash.things.flatMap((t, i) => (state.gone.includes(i) ? [] : [{ key: i, x: t.x, y: t.y, h: KINDS[t.kind]!.h, fake: -1 }])),
    ...state.players.flatMap((p, other) => (isHidden(state, other) ? [{ key: WHO + other, x: p.x, y: p.y, h: KINDS[p.kind]!.h, fake: other }] : [])),
  ];
  const seesAt = (x: number, y: number) => {
    const far = dist(me.x, me.y, x, y);
    return far < 0.8 || (far < reach && ((x - me.x) * mind.lookX + (y - me.y) * mind.lookY) / far > 0.55 && sightOf(stash.racks, me.x, me.y, x, y) === 1);
  };
  const add = (key: number, by: number) => (mind.doubt[key] = Math.min(6, (mind.doubt[key] ?? 0) + by));
  const hear = (x: number, y: number, far: number, by: number, blur: number) => {
    if (skill.trick === 'deaf' || dist(x, y, me.x, me.y) > far) return;
    const heard = { x: x + (nextRandom(mind) * 2 - 1) * skill.ears * blur, y: y + (nextRandom(mind) * 2 - 1) * skill.ears * blur };
    for (const s of spots) add(s.key, by / (0.6 + dist(s.x, s.y, heard.x, heard.y)));
  };
  for (const e of state.events) {
    // Kto wrócił oknem albo się przebrał, o tym nic się jeszcze nie wie.
    if (e.type === 'found' || e.type === 'back' || e.type === 'change') {
      const key = WHO + (e.type === 'found' ? e.whom : e.player);
      delete mind.doubt[key];
      delete mind.seen[key];
    }
    // Umyślny gwizd jest głośniejszy, więc łatwiej trafić, skąd idzie.
    if (e.type === 'noise') hear(state.players[e.player]!.x, state.players[e.player]!.y, 11, 1.5, e.own ? 0.6 : 1);
    if (e.type === 'clink') hear(state.players[e.player]!.x, state.players[e.player]!.y, 6 + e.count, 0.35, 1.2);
    if (e.type === 'kick') hear(state.players[e.whom]!.x, state.players[e.whom]!.y, 10, 1.4, 0.8);
    if (e.type === 'out') hear(stash.room.exits[e.exit]!.x, stash.room.exits[e.exit]!.y, 12, 0.7, 0.8);
  }
  for (const s of spots) {
    if (s.fake < 0 || !seesAt(s.x, s.y)) continue;
    const p = state.players[s.fake]!;
    const far = dist(s.x, s.y, me.x, me.y);
    // Dreptający grat z butami rzuca się w oczy, tym bardziej, im jest bliżej.
    if (p.vx * p.vx + p.vy * p.vy > 0.3) add(s.key, (0.03 + skill.memory * 0.09) * Math.min(1, 4 / Math.max(1, far)));
    if (far > NOTICE || mind.seen[s.key]) continue;
    mind.seen[s.key] = true;
    // Rzadki grat łatwiej policzyć ze spisem, a samotny na środku przejścia rzuca się w oczy.
    const count = counts[p.kind]![1];
    const close = stash.things.filter((t, i) => !state.gone.includes(i) && dist(t.x, t.y, s.x, s.y) < 1.5);
    const odd = !close.length ? 2.2 : close.some((t) => t.kind === p.kind) ? 0.6 : 1.1;
    if (nextRandom(mind) < skill.memory * odd * (count <= 3 ? 2.2 : count <= 5 ? 1.4 : 1)) add(s.key, 2.2);
  }
  // Co się nie rusza, o tym powoli się zapomina.
  if (state.tick % 30 === 0) for (const key in mind.doubt) mind.doubt[key] = mind.doubt[key]! * 0.95;

  const left = state.phaseEndsAt - state.tick;
  // Pod koniec nie ma już czego oszczędzać.
  const sure = skill.trick === 'mad' ? 0 : left < 180 ? skill.sure * 0.6 : skill.sure;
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
    if (best < 0 && !mind.path.length) patrol(mind, state, id);
  }
  const target = spots.find((s) => s.key === mind.target);
  const ahead = mind.path[0];
  const guard = skill.trick === 'camper' && !target && mind.path.length < 2 ? { x: 0, y: 0 } : null;
  const aim = target && sightOf(stash.racks, me.x, me.y, target.x, target.y) === 1 ? { x: target.x + mind.off.x, y: target.y + mind.off.y } : (guard ?? ahead ?? target);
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
    act = clear && enough && on > 0.992 && far < Math.min(7, reach) && state.tick >= me.readyAt && state.tick >= mind.lag;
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

/** Obchód: raz do łupu, raz do okna, a szukający trzymają się z dala od siebie. */
function patrol(mind: BotMind, state: JunkState, id: number): void {
  const me = state.players[id]!;
  const { things, room: { exits } } = stashOf(state.stash);
  if (mind.skill.trick === 'camper') return send(mind, state, id, exits[seekersOf(state).indexOf(id) % exits.length]!);
  const pals = seekersOf(state).filter((other) => other !== id).map((other) => state.players[other]!);
  const goals: Vec[] = [pick(mind, things), pick(mind, things), ...(state.loot.length ? [pick(mind, state.loot), pick(mind, state.loot)] : []), pick(mind, exits)];
  const score = (at: Vec) => dist(at.x, at.y, me.x, me.y) + Math.min(6, ...pals.map((p) => dist(p.x, p.y, at.x, at.y))) * 1.3 + nextRandom(mind) * 6;
  send(mind, state, id, goals.map((at) => ({ at, by: score(at) })).sort((a, b) => b.by - a.by)[0]!.at);
}

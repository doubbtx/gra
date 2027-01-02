import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, LASER, MAGNET, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import type { BotSkill } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { townOf } from '../data/town.ts';
import { isFinishing, isWeak } from './grapple.ts';
import { canDash, facing, gap, has, IDLE_INPUT, isDashing, isFree, isGhost, isSafe, powerOf, twinAt } from './heroes.ts';
import { long, look, type Vec } from './town.ts';
import type { HeroesState, Input, Player } from './types.ts';

export type BotMind = {
  skill: BotSkill;
  rng: number;
  error: Vec;
  shaken: number;
  target: number;
  chosen: number;
  /** Od którego ticku widzi okazję, żeby uderzyć. */
  seen: number;
  /** Czy teraz ładuje mocny cios i do jakiej siły. */
  heavy: boolean;
  until: number;
  /** W którą stronę krąży i kiedy to zmienia. */
  side: number;
  /** Omijanie domu: w górę, do tego ticku. */
  climb: number;
  pick: number;
  picks: number;
  /** Dokąd teraz patrzy. Mysz też nie przeskakuje od razu na cel. */
  way: Vec;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed >>> 0, error: { x: 0, y: 0, z: 0 }, shaken: 0, target: -1, chosen: -999, seen: 0, heavy: false, until: 30, side: 1, climb: 0, pick: 0, picks: 0, way: { x: 0, y: 0, z: 0 } });

function random(mind: BotMind): number {
  mind.rng = (Math.imul(mind.rng, 1664525) + 1013904223) >>> 0;
  return mind.rng / 4294967296;
}

const wayTo = (p: Vec, spot: Vec): Vec => {
  const d = gap(p, spot) || 1;
  return { x: (spot.x - p.x) / d, y: (spot.y - p.y) / d, z: (spot.z - p.z) / d };
};

function choose(state: HeroesState, mind: BotMind, id: number): number {
  const p = state.players[id]!;
  const lead = Math.max(...state.players.map((q) => q.points));
  let best = -1;
  let least = Infinity;
  state.players.forEach((q, other) => {
    if (other === id || q.how === 'gone' || q.how === 'drop' || isSafe(state, q) || (isGhost(state, q) && gap(p, q) > 14)) return;
    // Bliski i poobijany, najlepiej prowadzący albo ten, na kim ma odwet. Kogo już ktoś bije, tego zostawia, bo inaczej wszyscy lecieli w jedno miejsce.
    const cost = gap(p, q) + q.hp * (mind.skill.clever ? 0.45 : 0.15) - (mind.skill.clever && (q.how !== 'fly' || state.tick < q.stun) ? 10 : 0) - (p.foe === other ? 10 : 0) - (lead > 0 && q.points === lead ? 8 : 0) + random(mind) * 16;
    const taken = state.players.filter((o, k) => k !== id && k !== other && o.how === 'fly' && gap(o, q) < 16 && gap(o, q) < gap(p, q)).length;
    if (cost + taken * 22 < least) [best, least] = [other, cost + taken * 22];
  });
  return best;
}

export function botInput(mind: BotMind, state: HeroesState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (state.phase === 'pick') {
    if (p.picked) return IDLE_INPUT;
    if (!mind.pick) [mind.pick, mind.picks] = [1 + Math.floor(random(mind) * 3), state.tick + 60 + Math.floor(random(mind) * 170)];
    return state.tick < mind.picks ? IDLE_INPUT : { ...IDLE_INPUT, pick: mind.pick };
  }
  mind.pick = 0;
  if (state.phase !== 'play' || p.how === 'gone' || skill.odd === 'still') return IDLE_INPUT;

  if (state.tick >= mind.shaken) {
    mind.shaken = state.tick + skill.shake;
    mind.error = { x: (random(mind) * 2 - 1) * skill.error, y: (random(mind) * 2 - 1) * skill.error, z: (random(mind) * 2 - 1) * skill.error };
    if (random(mind) < 0.3) mind.side = -mind.side;
  }
  const { error } = mind;
  const aim = mind.way;
  if (!aim.x && !aim.y && !aim.z) [aim.x, aim.y, aim.z] = [p.ax, p.ay, p.az];
  const order = (way: Vec, rest: Partial<Input> = {}): Input => {
    const size = long(way.x, way.y, way.z) || 1;
    aim.x += (way.x / size + error.x - aim.x) * skill.turn;
    aim.y += (way.y / size + error.y - aim.y) * skill.turn;
    aim.z += (way.z / size + error.z - aim.z) * skill.turn;
    return { ...IDLE_INPUT, ...aim, ...rest };
  };

  const old = state.players[mind.target];
  if (state.tick - mind.chosen > 150 || !old || old.how === 'gone' || old.how === 'drop' || (isGhost(state, old) && gap(p, old) > 16)) {
    mind.target = choose(state, mind, id);
    mind.chosen = state.tick;
  }
  const q = state.players[mind.target];
  const power = powerOf(state, p);

  if (p.how === 'flung' || p.how === 'down') {
    const act = skill.dodge * 0.09;
    return { ...IDLE_INPUT, x: p.ax, y: p.ay, z: p.az, dash: p.how === 'flung' && random(mind) < act, power: skill.odd !== 'plain' && power === REWIND && p.hp < 55 && random(mind) < act };
  }
  if (p.how === 'held') return { ...IDLE_INPUT, x: p.ax, y: p.ay, z: p.az, dash: random(mind) < 0.02 + skill.dodge * 0.07 };
  if (p.how === 'drop') return q ? order(wayTo(p, { ...q, z: p.z }), { go: Math.min(1, long(q.x - p.x, q.y - p.y) / 6) }) : IDLE_INPUT;
  if (!q) return order(wayTo(p, { x: 0, y: 0, z: 14 }), { go: 0.6 });

  if (skill.odd === 'coward') return order({ x: p.x - q.x, y: p.y - q.y, z: 0.1 * long(p.x - q.x, p.y - q.y) }, { go: 1, side: mind.side * 0.6 });
  if (skill.odd === 'camper') return order(wayTo(p, { x: p.x, y: p.y, z: 60 }), { go: p.z < 45 ? 1 : 0 });

  // Unik: ktoś leci na niego z mocnym ciosem albo kończy zamach.
  const threat = state.players.find((o, other) => other !== id && o.how === 'fly' && gap(p, o) < 17 && facing(o, p) > 0.85 && ((state.tick < o.lunge && o.blow > 0) || o.charge > 34 || (state.tick < o.on && powerOf(state, o) === FIST)));
  if (threat && canDash(state, p) && random(mind) < skill.dodge * 0.16) return order(wayTo(p, threat), { side: mind.side, dash: true });

  const spots = townOf(state.town).pots;
  if (skill.clever && p.hp < 45) {
    const pot = spots.findIndex((spot, i) => state.tick >= state.soup[i]! && gap(p, { ...spot, z: 2 }) < 46);
    if (pot >= 0) return order(route(state, mind, p, { ...spots[pot]!, z: 2 }), { go: 1, dash: gap(p, q) < 9 && random(mind) < 0.03, power: power === REWIND && p.hp < 40 && random(mind) < 0.05 });
  }

  // Kogo trzyma, tym celuje w najbliższy dom.
  if (has(state, p, ARMS) || (p.hold >= 0 && !isFinishing(p))) {
    const homes = townOf(state.town).buildings.filter((b, i) => b.h > 2 && state.masks[i]).map((b) => ({ x: b.x, y: b.y, z: 9 })).sort((a, b) => gap(p, a) - gap(p, b));
    const way = wayTo(p, skill.clever || p.hold >= 0 ? homes[0] ?? q : q);
    const ripe = p.grip - state.tick < RULES.grab.most - (skill.clever ? 18 : 34);
    return order(way, { go: 0.4, hit: p.hold >= 0 && ripe && p.ax * way.x + p.ay * way.y + p.az * way.z > 0.9 });
  }
  // Rozdwojonego bierze za tego, kto akurat wpadł mu w oko, więc często za kopię.
  const guess = Math.floor((state.tick + id * 67) / 130) % 3;
  const seen = (guess && twinAt(state, q, guess)) || q;
  const d = gap(p, seen);
  const way = wayTo(p, seen);
  const input = order(d > 13 ? route(state, mind, p, seen) : way, { go: d > 3.4 ? 1 : 0, side: d < 22 ? mind.side * 0.5 : 0 });
  if (!isFree(state, p)) return input;
  if (skill.odd !== 'plain' && usePower(state, mind, p, q, power, d)) return { ...input, power: true, go: power === MAGNET && random(mind) < 0.2 ? -1 : input.go };

  const open = !isSafe(state, q) && !isDashing(state, q);
  const front = facing(p, seen, d);
  if (has(state, p, REGROW)) mind.heavy = false;
  if (mind.heavy) {
    // Ładuje i puszcza, gdy ma rywala przed sobą, a najlepiej z budynkiem za plecami.
    const behind = skill.clever && d < 20 ? look(state, q, way, 26) : null;
    const full = p.charge >= RULES.heavy.least + (behind ? 10 : 26) + (id % 3) * 4;
    if (!p.charge && state.tick > mind.until) mind.heavy = false;
    if (full && open && front > 0.9 && d < RULES.heavy.reach + 1) {
      mind.heavy = false;
      return input;
    }
    return { ...input, heavy: true, go: d > 12 ? 1 : d < 7 ? -1 : 0 };
  }
  const near = open && state.tick >= p.wait && front > 0.86 && d < RULES.jab.reach;
  if (!near) mind.seen = state.tick;
  // Chwyt: na tego, kto ładuje cios, kto ledwo żyje albo stoi za blisko.
  const catches = skill.odd === 'plain' || skill.odd === 'charger' || skill.odd === 'jabber' || state.tick < p.grab || !near || d > RULES.grab.reach - 1 ? 0
    : isWeak(q) ? 0.05 : q.charge > 0 || state.tick < q.stun ? 0.07 : 0.008;
  if (random(mind) < catches * (skill.clever ? 1.4 : 0.7)) return { ...input, grab: true };
  const strong = has(state, p, REGROW) ? 0 : skill.odd === 'charger' ? 1 : skill.odd === 'jabber' ? 0 : skill.heavy;
  // Ogłuszony rywal to okazja na mocny cios, podobnie jak ktoś daleko, kto jeszcze nie patrzy.
  if (state.tick >= p.wait && d < 24 && (state.tick < q.stun - 12 || d > 9 || skill.odd === 'charger') && random(mind) < strong * 0.09) {
    mind.heavy = true;
    mind.until = state.tick + 90;
    return { ...input, heavy: true };
  }
  if (skill.odd === 'charger') return input;
  return { ...input, hit: near && state.tick - mind.seen >= skill.react };
}

/** Kierunek do celu, a gdy stoi na drodze dom, to najpierw górą. */
function route(state: HeroesState, mind: BotMind, p: Player, spot: Vec): Vec {
  const way = wayTo(p, spot);
  if ((state.tick + Math.round(p.swung)) % 6 === 0 && look(state, p, way, Math.min(16, gap(p, spot)))) mind.climb = state.tick + 26;
  return state.tick < mind.climb ? { x: way.x * 0.5, y: way.y * 0.5, z: 0.85 } : way;
}

/** Czy to dobra chwila na moc. */
function usePower(state: HeroesState, mind: BotMind, p: Player, q: Player, power: number, d: number): boolean {
  if (power < 0) return false;
  const front = facing(p, q, d);
  const chance = mind.skill.clever ? 0.12 : 0.05;
  if (power === LASER) return state.tick - p.on <= 1 ? front > 0.9 && d < 60 && p.energy > 1 : p.energy > 45 && d < 45 && d > 7 && front > 0.95 && !isSafe(state, q) && random(mind) < chance;
  if (state.tick < p.ready || state.tick < p.until || isSafe(state, q)) return false;
  const near = state.players.filter((o) => o !== p && !isSafe(state, o) && gap(p, o) < RULES.clap.reach && facing(p, o) > RULES.clap.cone).length;
  // Kim można rzucić zamiast domu.
  const ending = isWeak(q) && d < RULES.finish.close && front > RULES.grab.cone;
  const good =
    power === FIST ? d < 9 && front > 0.8
    : power === CLAP ? (near > 1 && d < 15) || d < 7
    : power === SPEED ? d < 34 && d > 6 && front > 0.95 && !look(state, p, wayAhead(p), Math.min(34, d))
    : power === BLINK ? d < RULES.blink.reach && d > 9 && front > 0.93
    : power === MAGNET ? d < RULES.magnet.reach && d > 8 && front > 0.9
    : power === GHOST ? d < 45
    : power === REWIND ? p.hp < 80 && p.past.length > 3 && p.past[3]! > p.hp + 24
    : power === TOSS ? ending || (d < 38 && d > 7 && front > 0.95 && !look(state, p, wayAhead(p), Math.min(30, d)))
    : power === BALL ? d < 44 && d > 5 && front > 0.94
    : power === ARMS ? d < RULES.arms.reach && front > 0.9
    : power === GIANT ? d < 24
    : power === TWINS ? d < 26
    : power === REGROW ? d < 16 && p.hp < RULES.hp - 12
    : power === THIEF ? d < RULES.thief.reach && front > 0.9 && powerOf(state, q) >= 0 && powerOf(state, q) !== THIEF
    : false;
  return good && random(mind) < chance;
}
const wayAhead = (p: Player): Vec => ({ x: p.ax, y: p.ay, z: p.az });

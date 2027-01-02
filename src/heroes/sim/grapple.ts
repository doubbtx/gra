import { END, ENDS } from '../data/ends.ts';
import { RULES } from '../data/rules.ts';
import { canDash, facing, gap, hurt, isBig, isRunning, isSafe, kindOf, NOBODY, powerOf, recover, throwOff } from './heroes.ts';
import { startPower } from './powers.ts';
import { REWIND } from '../data/powers.ts';
import { long, look, type Vec } from './town.ts';
import type { HeroesState, Input, Player } from './types.ts';

/** Doskok z chwytem ma w `blow` taki numer. */
export const GRAB = -2;

/** Czy właśnie kogoś wykańcza. Wtedy stoi, nie obraca się i nic innego nie robi. */
export const isFinishing = (p: Player): boolean => p.hold >= 0 && p.end >= 0;
/** Czy da się go wykończyć: ma najwyżej ćwierć sił i nikt go właśnie nie trzyma. */
export const isWeak = (q: Player): boolean => q.hp > 0 && q.hp <= RULES.hp * RULES.finish.part && q.how !== 'gone' && q.how !== 'drop' && q.how !== 'held';

function take(state: HeroesState, p: Player, id: number, q: Player, other: number, end: number, ticks: number): void {
  Object.assign(p, { hold: other, end, grip: state.tick + ticks, held: true, lunge: state.tick, blow: 0, charge: 0, vx: 0, vy: 0, vz: 0 });
  if (q.hold >= 0) letGo(state, q);
  if (isRunning(state, q)) q.until = state.tick;
  Object.assign(q, { how: 'held', since: state.tick, tow: id, charge: 0, lunge: 0, stun: 0, on: Math.min(q.on, state.tick), vx: 0, vy: 0, vz: 0 });
}

/** Zaczyna wykończenie. Przez ten czas nikt inny nie ruszy ofiary, ale bijącego można trafić, a wtedy puszcza. */
export function finish(state: HeroesState, p: Player, id: number, other: number, end: number): void {
  const q = state.players[other]!;
  const { ticks } = ENDS[end]!;
  take(state, p, id, q, other, end, ticks);
  q.safe = p.grip + 1;
  state.events.push({ type: 'finish', player: other, by: id, end });
}

/** Doskok z chwytem dosięgnął rywala. */
export function seize(state: HeroesState, p: Player, id: number, q: Player, other: number): void {
  const rule = RULES.grab;
  // Zwykły cios jest szybszy od chwytu, a w locie i w cudzych rękach nie ma kogo łapać.
  const beaten = state.tick < q.lunge && q.blow >= 0 && facing(q, p) > 0.5;
  if (beaten || q.how === 'flung' || q.how === 'held' || isSafe(state, q)) {
    p.stun = state.tick + rule.miss;
    return;
  }
  if (isWeak(q)) return finish(state, p, id, other, facing(q, p) < -0.25 ? END.knee : [END.slam, END.lift, END.whiskers][kindOf(p)]!);
  take(state, p, id, q, other, -1, rule.most);
  q.by = id;
  q.byAt = q.marks[id] = state.tick;
  state.events.push({ type: 'seize', player: other, by: id });
}

/** Puszcza bez rzutu: ktoś go uderzył albo rywal się wyrwał. */
export function letGo(state: HeroesState, p: Player): void {
  const q = state.players[p.hold];
  const spared = isFinishing(p);
  const id = p.hold;
  p.hold = NOBODY;
  if (!q || q.how !== 'held' || state.players[q.tow] !== p) return;
  recover(state, q, id);
  if (spared) q.safe = state.tick + RULES.finish.spare;
}

/** Co robi ten, kto kogoś trzyma. Zwraca, czy ma zajęte ręce. */
export function carry(state: HeroesState, p: Player, id: number, input: Input): boolean {
  if (p.hold < 0) return false;
  const rule = RULES.grab;
  const q = state.players[p.hold]!;
  if (q.how !== 'held' || q.tow !== id) {
    p.hold = NOBODY;
    return false;
  }
  if (p.how !== 'fly' || state.tick < p.stun) {
    letGo(state, p);
    return false;
  }
  if (isFinishing(p)) {
    if (state.tick < p.grip) return true;
    const { end, hold } = p;
    p.hold = NOBODY;
    // Chwila na obejrzenie tego, co się zrobiło. Nikt mu wtedy nie przeszkodzi.
    p.stun = p.wait = p.safe = state.tick + RULES.finish.gloat;
    [q.vx, q.vy, q.vz] = [p.ax, p.ay, p.az];
    hurt(state, hold, id, RULES.hp * 9, end);
    return true;
  }
  const time = state.tick - q.since;
  if (state.tick < p.grip && (time < rule.least || !(input.hit || input.grab))) return true;
  const other = p.hold;
  p.hold = NOBODY;
  p.wait = state.tick + 16;
  state.events.push({ type: 'hurl', player: other, by: id });
  throwOff(state, q, id, { x: p.ax, y: p.ay, z: p.az }, rule.throws * (isBig(state, p) ? RULES.giant.throws : 1));
  hurt(state, other, id, rule.damage);
  return true;
}

/** Jak rusza się bijący w czasie wykończenia. Do ściany dociąga, a poza tym stoi albo leci pionowo. */
export function drift(state: HeroesState, p: Player): Vec {
  const q = state.players[p.hold]!;
  const { wall, push } = RULES.finish;
  const on = p.end === END.wall && !look(state, q, { x: p.ax, y: p.ay, z: p.az }, 1.5) && look(state, q, { x: p.ax, y: p.ay, z: p.az }, wall) ? push : 0;
  return { x: p.ax * on, y: p.ay * on, z: p.az * on + ENDS[p.end]!.rise };
}

/** Trzymany wisi przed tym, kto go trzyma. Wyrywa się zrywem, a z wykończenia nie wyrwie się wcale. */
export function dangle(state: HeroesState, p: Player, id: number, input: Input): void {
  const rule = RULES.grab;
  const by = state.players[p.tow];
  const pressed = input.power && !p.held;
  p.held = input.power;
  if (!by || by.hold !== id || by.how !== 'fly' || gap(p, by) > rule.near + RULES.arms.near + 6) {
    if (by?.hold === id) by.hold = NOBODY;
    return recover(state, p, id);
  }
  const ending = isFinishing(by);
  if (!ending && state.tick - p.since >= rule.escape) {
    const back = pressed && powerOf(state, p) === REWIND;
    if (back) startPower(state, p, id, input);
    else if (input.dash && canDash(state, p)) {
      by.stun = state.tick + rule.loose;
      letGo(state, by);
      p.dashed = state.tick;
      const size = gap(p, by) || 1;
      [p.dx, p.dy, p.dz] = [(p.x - by.x) / size, (p.y - by.y) / size, (p.z - by.z) / size];
      state.events.push({ type: 'free', player: id, by: state.players.indexOf(by) });
    }
    if ((p.how as string) !== 'held') return;
  }
  const near = ending && by.end === END.rubber ? RULES.arms.near : ending && by.end === END.stomp || by.end === END.inside ? 0.3 : rule.near * (isBig(state, by) ? 1.7 : 1);
  const spot = { x: by.x + by.vx + by.ax * near, y: by.y + by.vy + by.ay * near, z: Math.max(RULES.field.ground, by.z + by.vz + by.az * near) };
  [p.vx, p.vy, p.vz] = [(spot.x - p.x) * 0.5, (spot.y - p.y) * 0.5, (spot.z - p.z) * 0.5];
  p.x += p.vx;
  p.y += p.vy;
  p.z += p.vz;
}

/** Zryw w leżącego, który ledwo żyje: ląduje na nim obiema nogami. */
export function stomp(state: HeroesState, p: Player, id: number): void {
  const other = state.players.findIndex((q, i) => i !== id && q.how === 'down' && isWeak(q) && !isSafe(state, q) && long(p.x - q.x, p.y - q.y, p.z - q.z) < RULES.finish.stomp);
  if (other < 0) return;
  const q = state.players[other]!;
  p.dashed = state.tick - RULES.dash.ticks;
  [p.x, p.y, p.z] = [q.x, q.y, q.z + 1];
  finish(state, p, id, other, END.stomp);
}

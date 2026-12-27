import { RULES } from '../data/rules.ts';
import type { Player, RunState, Track } from './types.ts';

/** Nabój leży na swoim miejscu. */
export const LYING = -1;
/** Nabój jest już wystrzelony albo doniesiony na metę. */
export const SPENT = -2;

/** Numer naboju, który niesie gracz, albo -1. */
export const bulletOf = (state: RunState, p: Player) => state.bullets.indexOf(p.id);

/** Łagodna fala od -1 do 1. Zastępuje sinus, który w różnych przeglądarkach może się minimalnie różnić. */
function wave(tick: number, period: number): number {
  const t = (((tick % period) + period) % period) / period;
  const up = t < 0.5 ? t * 2 : 2 - t * 2;
  return up * up * (3 - 2 * up) * 2 - 1;
}

/** Ile razy mocniej niż zwykle buja karabinem: zaraz po położeniu się i potem, gdy zmęczą się ręce. */
function shakeOf(since: number): number {
  const { settle, shaky, tired, worst } = RULES.gun;
  if (since < settle) return shaky + ((1 - shaky) * since) / settle;
  return since < tired ? 1 : Math.min(worst, 1 + (since - tired) / 150);
}

/** Dokąd naprawdę patrzy lufa: w poprzek toru i nad podłogą wieży, w jednostkach toru, razem z bujaniem. */
export function sightOf(state: Pick<RunState, 'tick'>, p: Player): { y: number; z: number } {
  const { sway } = RULES.gun;
  const shake = shakeOf(state.tick - p.kneelAt);
  const t = state.tick + p.id * 71;
  return {
    y: p.aimY + sway.y * shake * (0.68 * wave(t, 167) + 0.32 * wave(t + 40, 71)),
    z: p.aimZ + sway.z * shake * (0.68 * wave(t + 60, 121) + 0.32 * wave(t, 53)),
  };
}

/** Miejsce przy dźwigniach, na którym siedzi sterujący numer `seat` z `seats`. */
export function seatAt(track: Track, seat: number, seats: number): { x: number; y: number } {
  const { tower } = track;
  return { x: tower.x + RULES.gun.seat, y: tower.y + tower.h * (seats > 1 ? 0.32 + seat * 0.36 : 0.5) };
}

/** Czy sterującego da się teraz trafić. */
export const isExposed = (p: Player) => p.side === 'tower' && p.place === 'tower' && p.duck < RULES.duck.hidden;

/** Kto teraz leży przy karabinie. */
export const gunnerOf = (state: RunState): Player | undefined => state.players.find((p) => p.kneelAt >= 0);

/** Czy gracz może się teraz położyć przy karabinie: ma nabój, jest blisko, a karabin jest wolny. */
export function canKneel(state: RunState, p: Player, track: Track): boolean {
  if (state.phase !== 'race' || state.stormAt >= 0 || p.place !== 'track' || p.downUntil || p.z > 0 || state.tick < p.stunnedUntil) return false;
  const [dx, dy] = [p.x - track.gun.x, p.y - track.gun.y];
  return dx * dx + dy * dy < RULES.gun.reach * RULES.gun.reach && bulletOf(state, p) >= 0 && !gunnerOf(state);
}

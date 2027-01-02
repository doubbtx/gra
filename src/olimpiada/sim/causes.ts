import { HAMMER, HORSE, SKI, type SportKey, VAULT } from '../data/rules.ts';
import { around, landAt } from './sports.ts';
import type { Body, GameEvent, Slip } from './types.ts';

/** Co poszło nie tak, dokładniej niż w `Slip`: z tego bierze się podpowiedź. */
export type Cause = 'feet' | 'start' | 'judge' | 'soon' | 'late' | 'short' | 'dig' | 'blunt' | 'dizzy' | 'heavy' | 'light' | 'lean' | 'land' | 'wrong' | 'breath' | 'aim' | 'white' | 'often';

/** `past` to zawodnik tuż przed tickiem `t`, w którym się pomylił, a `body` tuż po nim. */
export function causeOf(sport: SportKey, why: Slip, past: Body, body: Body, t: number, course: readonly number[]): Cause | null {
  if (why === 'early') return 'start';
  if (why === 'card') return 'judge';
  if (why === 'dig' || why === 'blunt' || why === 'white') return why;
  if (why === 'trip') return 'feet';
  if (why === 'gulp') return 'breath';
  // Kto ciął w powietrze i dlatego nie zdążył, ten popełnił jedną pomyłkę, a nie dwie.
  if (why === 'hit') return past.slipAt > course[past.n * 3]! - 60 ? null : 'late';
  if (why === 'rail') {
    // Kto wylądował tuż przed drążkiem, ten skoczył za wcześnie, a nie wcale.
    if (!past.stage) return past.since && t - past.since < 15 ? 'soon' : 'late';
    if (course[past.n * 2 + 1] && past.stage === 1) return 'short';
    return (t - past.since) / HORSE.hops[past.stage - 1]! < 0.5 ? 'late' : 'soon';
  }
  if (why === 'chain') return body.n - 1 > landAt(course, past.x) ? 'heavy' : 'light';
  if (why === 'cage') return Math.abs(around(body.a)) < 0.001 ? null : t - past.since >= HAMMER.dizzy ? 'dizzy' : around(body.a) * body.side < 0 ? 'soon' : 'late';
  if (why === 'bad') return sport === 'vault' ? (body.a < VAULT.best ? 'soon' : 'late') : t - past.since < SKI.inrun ? 'soon' : 'late';
  if (why === 'crash') return Math.abs(body.a) >= 1 ? 'lean' : 'land';
  if (why === 'flop') return ((body.a % 1) + 1) % 1 < 0.5 ? 'soon' : 'late';
  if (why === 'splash' || why === 'tangle') {
    if (body.n > past.n) return 'wrong';
    const [last, next] = [course[past.n * 2 - 2] ?? -Infinity, course[past.n * 2] ?? Infinity];
    return t - last < next - t ? 'late' : 'soon';
  }
  if (why === 'miss') return t < (course[past.n * 3] ?? Infinity) ? 'soon' : 'aim';
  return null;
}

/** Tu są tylko dwie próby, więc po drugiej takiej samej pomyłce podpowiedź już by się nie przydała. */
const SHORT: ReadonlySet<SportKey> = new Set(['vault', 'hammer', 'ski']);
/** Tu dobry ruch znaczy, że ktoś już wie, co robić. */
const LEARNT: ReadonlySet<SportKey> = new Set(['horse', 'swim', 'ribbon', 'fence', 'dive', 'hammer']);

/** Tu można walić na oślep. Tyle pomyłek w takim czasie znaczy, że ktoś tak właśnie robi. */
const BLIND: ReadonlySet<SportKey> = new Set(['swim', 'ribbon', 'fence']);
const OFTEN = { slips: 4, ticks: 110 };

/** Liczy te same pomyłki z rzędu i mówi, kiedy trzeba podpowiedzieć. */
export class Streak {
  private cause: Cause | null = null;
  private many = 0;
  private past: Body | null = null;
  private recent: number[] = [];

  reset(): void {
    Object.assign(this, { cause: null, many: 0, past: null, recent: [] });
  }
  /** Do wywołania raz na tick, po nim. Zwraca powód, gdy ta sama pomyłka zdarzyła się drugi raz z rzędu. */
  watch(sport: SportKey, events: readonly GameEvent[], id: number, body: Body, t: number, course: readonly number[]): Cause | null {
    const { past } = this;
    this.past = { ...body };
    if (!past) return null;
    let tell: Cause | null = null;
    for (const e of events) {
      if (!('player' in e) || e.player !== id) continue;
      if (e.type === 'good' && LEARNT.has(sport)) Object.assign(this, { cause: null, many: 0 });
      if (e.type !== 'slip') continue;
      const cause = causeOf(sport, e.why, past, body, t, course);
      if (!cause) continue;
      this.many = cause === this.cause ? this.many + 1 : 1;
      this.cause = cause;
      if (this.many >= (SHORT.has(sport) ? 1 : 2)) tell = cause;
      this.recent = [...this.recent.filter((at) => t - at < OFTEN.ticks), t];
      if (BLIND.has(sport) && this.recent.length >= OFTEN.slips) tell = 'often';
    }
    return tell;
  }
}

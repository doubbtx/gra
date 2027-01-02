// Rozgrywa partie przez udawane łącze i wypisuje, jak bardzo obraz różni się od prawdy.
// Użycie: node scripts/simulate-net.ts [--games 3] [--only swap] [--players 16]
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { RULES } from '../src/net/games.ts';
import { Referee, RemoteRound, type Frames } from '../src/net/round.ts';
import type { AnyRules, State } from '../src/net/rules.ts';
import { nextRandom } from '../src/sim/rng.ts';

const TICK = 1000 / 60;

/** Łącze, które opóźnia, szarpie, ale jak WebSocket nie gubi i nie przestawia. */
class Wire<T> {
  private readonly queue: { at: number; what: T }[] = [];
  private readonly delay: number;
  private readonly jitter: number;
  private readonly luck: { rng: number };
  constructor(delay: number, jitter: number, seed: number) {
    [this.delay, this.jitter, this.luck] = [delay, jitter, { rng: seed }];
  }
  send(now: number, what: T): void {
    const at = now + this.delay + nextRandom(this.luck) * this.jitter;
    this.queue.push({ at: Math.max(at, this.queue.at(-1)?.at ?? 0), what });
  }
  take(now: number): T[] {
    const ready = [];
    while (this.queue[0] && this.queue[0].at <= now) ready.push(this.queue.shift()!.what);
    return ready;
  }
}

type Sight = { x: number; y: number };
/** Rozgrywa partię: serwer i kilku ludzi, w których imieniu myślą boty patrzące tylko na własny ekran. */
export function play(rules: AnyRules, { players = 8, humans = 3, seed = 5, delay = 40, jitter = 20, hiccup = 0 } = {}) {
  const referee = new Referee<State, Record<string, number | boolean>>(rules, Array.from({ length: players }, (_, i) => i < humans), seed, 'normal');
  let drifts = 0;
  let now = 0;
  const truth: Sight[][] = [];
  const guests = Array.from({ length: humans }, (_, me) => {
    const up = new Wire<{ tick: number; order: number[] }>(delay, jitter, seed * 77 + me);
    const down = new Wire<Frames>(delay, jitter, seed * 99 + me);
    const round = new RemoteRound<State, Record<string, number | boolean>>(rules, { players, seed, me, lead: Math.round((2 * delay) / TICK) }, (tick, order) => up.send(now, { tick, order }), () => drifts++);
    return { me, up, down, round, mind: rules.createBot('hard', seed + me * 13), carry: me * 5, seen: new Map<number, Sight>(), events: new Map<string, number>(), work: [] as number[], jumps: 0, ahead: 0, looks: 0, confirmed: 0, last: null as Sight[] | null };
  });
  const real = new Map<string, number>();
  let carry = 0;
  let first = 1;
  let batch: number[][][] = [];
  while (guests.some((g) => g.round.state.phase !== 'over')) {
    now++;
    assert.ok(now < 400_000, 'partia się nie kończy');
    if (referee.state.phase !== 'over') carry++;
    while (carry >= TICK && referee.state.phase !== 'over') {
      carry -= TICK;
      for (const g of guests) for (const { tick, order } of g.up.take(now)) referee.receive(g.me, tick, order);
      batch.push(referee.advance());
      truth[referee.state.tick] = rules.movers(referee.state).slice(0, players).map(({ x, y }) => ({ x, y }));
      for (const e of referee.state.events) real.set(e.type, (real.get(e.type) ?? 0) + 1);
      if (batch.length < 2 && referee.state.phase !== 'over') continue;
      for (const g of guests) g.down.send(now, { first, orders: batch, margin: referee.margin(g.me) });
      first += batch.length;
      batch = [];
    }
    for (const g of guests) {
      for (const frames of g.down.take(now)) {
        g.confirmed = frames.first + frames.orders.length - 1;
        g.round.receive(frames);
      }
      // Przeglądarka, która na chwilę zamarła.
      if (hiccup && g.me === 1 && now % 9000 < hiccup) continue;
      g.carry += g.round.rate;
      while (g.carry >= TICK) {
        g.carry -= TICK;
        const input = rules.think(g.mind, g.round.state, g.me);
        const since = performance.now();
        const events = g.round.advance(input);
        g.work.push(performance.now() - since);
        for (const e of events) g.events.set(e.type, (g.events.get(e.type) ?? 0) + 1);
        g.ahead += g.round.state.tick - referee.state.tick + (referee.state.tick - g.confirmed);
        g.looks++;
        const at = rules.movers(g.round.state).slice(0, players).map(({ x, y }) => ({ x, y }));
        g.seen.set(g.round.state.tick, at[g.me]!);
        g.last?.forEach((before, i) => {
          const step = Math.max(Math.abs(at[i]!.x - before.x), Math.abs(at[i]!.y - before.y));
          if (step > 25 && step < 100) g.jumps++;
        });
        g.last = at;
      }
    }
  }
  return { referee, guests, truth, real, drifts, seconds: now / 1000, misses: referee.misses, asked: referee.state.tick * humans };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 3;
  const players = Number(process.argv[process.argv.indexOf('--players') + 1]) || 8;
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  if (only && !(only in RULES)) throw new Error(`Nieznana minigra: ${only}`);
  console.log('gra         w jedną stronę  własna postać: średni i 99% błąd  szarpnięcia na minutę  opóźnienie rywali  przegapione rozkazy  liczenie ticku: średnio i 99%');
  for (const [key, rules] of Object.entries(RULES)) {
    if (only && key !== only) continue;
    for (const [delay, jitter] of [[10, 5], [25, 15], [50, 25], [90, 40]] as const) {
      const errors: number[] = [];
      const work: number[] = [];
      let jumps = 0;
      let minutes = 0;
      let missed = 0;
      let orders = 0;
      let ahead = 0;
      let looks = 0;
      for (let seed = 1; seed <= games; seed++) {
        const { guests, truth, seconds, misses, asked } = play(rules, { players, seed, delay, jitter });
        for (const g of guests) work.push(...g.work);
        missed += misses;
        orders += asked;
        for (const g of guests) {
          jumps += g.jumps;
          minutes += seconds / 60;
          ahead += g.ahead;
          looks += g.looks;
          for (const [tick, at] of g.seen) {
            const real = truth[tick]?.[g.me];
            const error = real ? Math.hypot(at.x - real.x, at.y - real.y) : Infinity;
            // Większa różnica to powrót na plac po trafieniu, a nie pomyłka.
            if (error < 110) errors.push(error);
          }
        }
      }
      errors.sort((a, b) => a - b);
      work.sort((a, b) => a - b);
      // W Defiladzie nikt się nie przesuwa, więc nie ma błędu położenia.
      const mean = errors.length ? (errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(1) : '–';
      const worst = errors.length ? errors[Math.floor(errors.length * 0.99)]!.toFixed(0) : '–';
      console.log(`${key.padEnd(11)} ${`${delay}+${jitter} ms`.padEnd(15)} ${mean.padStart(5)} ${worst.padStart(5)}  ${(jumps / minutes).toFixed(1).padStart(24)}  ${((ahead / looks) * TICK).toFixed(0).padStart(20)} ms  ${((missed / orders) * 100).toFixed(1).padStart(10)}%  ${(work.reduce((a, b) => a + b, 0) / work.length).toFixed(2).padStart(15)} ${work[Math.floor(work.length * 0.99)]!.toFixed(2)} ms`);
    }
  }
}

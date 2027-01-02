import { FENCE, RULES, type SportKey, WAY } from '../data/rules.ts';
import { type BotMind, botInput, createBot } from '../sim/bots.ts';
import { clockOf, IDLE_INPUT, sportOf } from '../sim/olimpiada.ts';
import { newBody, PLAY } from '../sim/sports.ts';
import type { GameEvent, Input, OlimpiadaState } from '../sim/types.ts';
import type { Act, Pad } from './keys.ts';
import type { World } from './world.ts';

/** Nikt nie gra tak równo, ale pokaz ma wyglądać dobrze. */
const SKILL = { mash: 7.5, aim: 0.6, react: 13, slip: 0 };
/** Tyle ticków klawisz zostaje wciśnięty na obrazku. */
const TAP = 5;
const TAU = Math.PI * 2;
/** Co ma być widać na końcu pokazu: koniec pierwszej próby, chwila równowagi ze sztangą, sędzia, drugi drążek. Reszta leci od początku. */
const LAST: Partial<Record<SportKey, (e: GameEvent, goods: number) => number | null>> = {
  vault: (e) => (e.type === 'try' ? 22 : null),
  hammer: (e) => (e.type === 'try' ? 22 : null),
  ski: (e) => (e.type === 'try' ? 22 : null),
  dive: (e) => (e.type === 'try' ? 22 : null),
  lift: (e) => (e.type === 'stage' && e.stage === 1 ? 150 : null),
  horse: (e, goods) => (e.type === 'good' && goods === 2 ? 40 : null),
};

/**
 * Pokaz przed konkurencją: bot gra kawałek tego sportu generałem gracza, na tych samych zasadach i z tymi samymi klawiszami na ekranie.
 * Liczy się tylko na obrazku, więc każdy w pokoju widzi siebie, a w meczu nic się nie zmienia.
 */
export class Demo implements Pad {
  readonly held: Record<Act, boolean> = { left: false, right: false, up: false, down: false, act: false, lower: false, higher: false };
  aim = 0;
  swinging = false;
  /** Zdarzenia od ostatniego `follow`. */
  events: GameEvent[] = [];
  private state: OlimpiadaState | null = null;
  private mind: BotMind = createBot(SKILL, 1);
  private me = 0;
  private ends = -1;
  private tapped: Partial<Record<Act, number>> = {};
  private swung = -99;
  /** Mysz we wstążce i w szermierce. We wstążce liczy się w machnięciach od środka. */
  private readonly at = { x: 0, y: 0 };
  private readonly to = { x: 0, y: 0 };

  /** Stan do narysowania zamiast prawdziwego albo null, gdy pokazu nie ma. */
  follow(real: OlimpiadaState, me: number): OlimpiadaState | null {
    this.events = [];
    const starts = real.phaseEndsAt - RULES.demo;
    if (real.phase !== 'dress' || real.tick < starts) return (this.state = null);
    if (!this.state || this.ends !== real.phaseEndsAt || this.me !== me) {
      this.ends = real.phaseEndsAt;
      this.me = me;
      const skip = Math.max(0, this.length(real) - RULES.demo);
      this.begin(real, starts - skip);
      this.run(starts);
      this.events = [];
    }
    this.run(real.tick);
    return this.state;
  }
  private begin(real: OlimpiadaState, at: number): void {
    this.mind = createBot(SKILL, 5);
    this.tapped = {};
    this.swung = -99;
    Object.assign(this.at, { x: 0, y: 0 });
    Object.assign(this.to, { x: 0, y: 0 });
    this.state = { ...real, phase: 'play', tick: at, phaseAt: at, phaseEndsAt: at + 9999, events: [], players: real.players.map((p) => ({ ...p, body: newBody(), gear: false })) };
  }
  /** Ile ticków od startu ma trwać to, co warto zobaczyć. */
  private length(real: OlimpiadaState): number {
    const sport = sportOf(real);
    // W chodzie najważniejsze jest pierwsze spojrzenie sędziego.
    if (sport === 'walk') return real.course[0]! + 110;
    // W szermierce długo czeka się na pierwszą kukłę.
    if (sport === 'fence') return real.course[0]! - 40 + RULES.demo;
    const last = LAST[sport];
    if (!last) return 0;
    this.begin(real, 0);
    let goods = 0;
    for (let t = 1; t < 900; t++) {
      this.events = [];
      this.step();
      for (const e of this.events) {
        if (e.type === 'good') goods++;
        const more = last(e, goods);
        if (more !== null) return t + more;
      }
    }
    return 0;
  }
  private run(to: number): void {
    while (this.state!.tick < to) this.step();
  }
  private step(): void {
    const state = this.state!;
    const sport = sportOf(state);
    const { body, gear } = state.players[this.me]!;
    // Tak jak w meczu: najpierw rozkaz, potem tick.
    const keys: Input = body.done ? IDLE_INPUT : botInput(this.mind, state, this.me);
    state.tick++;
    const t = clockOf(state);
    if (!body.done) PLAY[sport].step({ body, keys, t, id: this.me, gear, course: state.course, emit: (e) => this.events.push(e) });

    const taps = { left: keys.left, right: keys.right, up: keys.up, act: keys.act, lower: keys.lower, higher: keys.higher, down: false };
    const holds = { left: false, right: false, up: keys.holdUp, act: keys.hold, lower: false, higher: false, down: keys.holdDown };
    for (const act of Object.keys(taps) as Act[]) {
      if (taps[act]) this.tapped[act] = state.tick;
      this.held[act] = holds[act] || state.tick - (this.tapped[act] ?? -99) < TAP;
    }
    this.aim = keys.aim;
    if (sport === 'ribbon' && keys.act) {
      this.swung = state.tick;
      this.to.x += Number(keys.spot === WAY.right) - Number(keys.spot === WAY.left);
      this.to.y += Number(keys.spot === WAY.down) - Number(keys.spot === WAY.up);
    }
    if (sport === 'fence') {
      const spot = FENCE.spots[t >= state.course[body.n * 3]! + 3 ? state.course[body.n * 3 + 1]! : -1];
      if (spot) Object.assign(this.to, { x: spot[0], y: spot[1] + 1 });
    }
    this.swinging = state.tick - this.swung < 9;
    const rate = sport === 'ribbon' ? 0.4 : 0.3;
    this.at.x += (this.to.x - this.at.x) * rate;
    this.at.y += (this.to.y - this.at.y) * rate;
  }

  /** Gdzie na ekranie jest mysz. W sportach na klawisze jej nie ma. */
  cursor(world: World): { x: number; y: number } | null {
    if (!this.state) return null;
    const sport = sportOf(this.state);
    const { width, height } = world.size;
    if (sport === 'hammer') {
      const { x, y } = world.belly();
      return { x: x + Math.cos(this.aim * TAU) * 128, y: y - Math.sin(this.aim * TAU) * 128 };
    }
    if (sport === 'ski') return { x: width * (0.5 + this.aim * 0.2), y: height * 0.62 };
    if (sport === 'ribbon') return { x: width / 2 + this.at.x * 90, y: height * 0.48 + this.at.y * 70 };
    return sport === 'fence' ? world.over(this.me, this.at.x, this.at.y) : null;
  }
}

import { MINIGAMES } from '../campaign/data/minigames.ts';
import { CAMPAIGN, DEFAULTS, orderSeconds } from '../campaign/data/rules.ts';
import { botBuy, botPlans, createCampaignBot, finalOrders, remember, type CampaignBot } from '../campaign/sim/bots.ts';
import { applyResult, nextArcade, createCampaign, legalOrders, NO_ORDERS, resolve, shop } from '../campaign/sim/campaign.ts';
import { randomResult } from '../campaign/sim/minigame.ts';
import type { Buy, CampaignState, MinigameResult, Orders } from '../campaign/sim/types.ts';
import type { Difficulty } from '../data/bots.ts';
import { freshSeed, type Past } from './fresh.ts';
import { RULES } from './games.ts';
import { equip } from './kits.ts';
import { fitLook, fitNick, freeGenerals } from './looks.ts';
import type { FromClient, FromServer, Look, Match, Options, Stage } from './messages.ts';
import { Referee } from './round.ts';
import { fingerprint, resultOf, type State } from './rules.ts';

const LEVELS: readonly Difficulty[] = ['easy', 'normal', 'hard'];
const TICK_MS = 1000 / 60;
/** Rozkazy idą po dwa ticki naraz, czyli 30 wiadomości na sekundę. */
const BATCH = 2;
const PRINT_EVERY = 120;

/** Ile sekund pokój czeka najdłużej, gdy ktoś zasnął. Zwykle wszyscy są gotowi dużo wcześniej. */
export const WAITS = {
  /** Losowanie i zasady minigry. Przy pierwszej trzeba wszystko przeczytać. */
  draw: 45,
  /** Otwieranie minigry na wolnym komputerze. */
  load: 25,
  /** Oglądanie wyników minigry. */
  result: 25,
  /** Rozkazy wychodzą same, gdy skończy się czas, a ta chwila jest dla tych, którym się spóźniły. */
  late: 2.5,
  /** Pokaz marszu na mapie. Losowanie nie rusza, zanim się skończy. */
  march: 45,
} as const;
/** Tak długo pusty pokój czeka, aż ktoś wróci. */
const EMPTY_MS = 180_000;
/** Poczekalnia, w której nic się nie dzieje. */
const STALE_MS = 3 * 3_600_000;

type Send = (message: FromServer | number[] | unknown[]) => void;
/** Człowiek w pokoju. Kto wyszedł w trakcie gry, ma `send` puste, a gra za niego bot. */
export type Seat = { key: string; wish: Look; look: Look; nick: string; send: Send | null; ready: boolean; orders: Orders | null; plan: Orders; buy: Buy | null };

type Game = {
  state: CampaignState;
  looks: Look[];
  bots: CampaignBot[];
  luck: { rng: number };
  level: number;
};

/** Jeden pokój: poczekalnia, a potem cała kampania. Nie wie, czym lecą wiadomości, ani nie patrzy na zegar. */
export class Room {
  readonly code: string;
  stage: Stage = 'lobby';
  seats: Seat[] = [];
  private host: Seat | null = null;
  private options: Options = { ...DEFAULTS, players: 8, level: 1 };
  private game: Game | null = null;
  private match: Match | null = null;
  private referee: Referee<State, Record<string, number | boolean>> | null = null;
  private batch: number[][][] = [];
  private carry = 0;
  /** Co ułożyły boty na początku rozkazów, także za tych, którzy mogą wyjść. */
  private plans: Orders[] = [];
  private shopping = new Set<Seat>();
  private opening = Infinity;
  private now: number;
  private deadline = Infinity;
  private emptySince: number;
  private touched: number;
  private readonly random: () => number;
  /** Słowa, pytania i areny z ostatnich partii w tym pokoju. */
  private readonly past: Past = {};

  /** `random` losuje ziarna partii. W testach jest stałe. */
  constructor(code: string, now: number, random: () => number) {
    this.code = code;
    this.now = this.emptySince = this.touched = now;
    this.random = random;
  }

  /** Czy pokój można zamknąć. */
  get dead(): boolean {
    return this.present.length ? this.stage === 'lobby' && this.now - this.touched > STALE_MS : this.now - this.emptySince > EMPTY_MS;
  }

  private get present(): Seat[] {
    return this.seats.filter((s) => s.send);
  }

  /** Miejsce dla nowej osoby albo powrót na swoje. Napis, gdy się nie da. */
  join(look: Look, nick: string, key: string, send: Send, returning: boolean): Seat | 'full' | 'playing' {
    const old = returning ? this.seats.find((s) => s.key === key) : undefined;
    if (old) {
      // Druga karta tego samego gracza przejmuje jego miejsce.
      old.send = send;
      this.referee?.setHuman(this.seats.indexOf(old), true);
      this.update();
      if (this.game) this.resume(old);
      return old;
    }
    if (this.stage !== 'lobby') return 'playing';
    if (this.seats.length >= CAMPAIGN.maxPlayers) return 'full';
    const seat: Seat = { key, wish: look, look: fitLook(look, this.seats.map((s) => s.look)), nick: fitNick(nick, this.seats.map((s) => s.nick)), send, ready: false, orders: null, plan: NO_ORDERS, buy: null };
    this.seats.push(seat);
    this.host ??= seat;
    this.options.players = Math.max(this.options.players, this.seats.length);
    this.update();
    return seat;
  }

  leave(seat: Seat, send: Send): void {
    // To stare połączenie kogoś, kto wrócił już nowym.
    if (seat.send !== send) return;
    seat.send = null;
    seat.ready = false;
    if (this.stage === 'lobby') this.seats = this.seats.filter((s) => s !== seat);
    else this.referee?.setHuman(this.seats.indexOf(seat), false);
    if (this.host === seat) this.host = this.present[0] ?? null;
    if (!this.present.length) this.emptySince = this.now;
    this.update();
    this.hurry();
  }

  /** Rozkaz w minigrze: [tick, ...liczby]. */
  order(seat: Seat, numbers: readonly unknown[]): void {
    if (this.stage === 'match') this.referee?.receive(this.seats.indexOf(seat), numbers[0] as number, numbers.slice(1));
  }

  receive(seat: Seat, message: FromClient): void {
    this.touched = this.now;
    switch (message.t) {
      case 'look':
        if (this.stage !== 'lobby') return;
        seat.wish = message.look;
        seat.look = fitLook(message.look, this.seats.filter((s) => s !== seat).map((s) => s.look));
        return this.update();
      case 'nick':
        if (this.stage !== 'lobby') return;
        seat.nick = fitNick(message.nick, this.seats.filter((s) => s !== seat).map((s) => s.nick));
        return this.update();
      case 'options':
        if (this.stage !== 'lobby' || seat !== this.host) return;
        for (const guest of this.seats) guest.ready = false;
        this.options = { ...message.options, players: Math.max(message.options.players, this.seats.length) };
        return this.update();
      case 'shopping':
        if (this.stage !== 'draw' || this.opening === Infinity) return;
        this.shopping.add(seat);
        if (this.present.every((s) => this.shopping.has(s) || s.ready)) this.openShop();
        return;
      case 'present':
        if (this.stage !== 'lobby') return;
        seat.ready = !seat.ready;
        return this.update();
      case 'start':
        if (this.stage === 'lobby' && seat === this.host) this.begin();
        return;
      case 'lobby':
        if (this.stage === 'over' && seat === this.host) this.toLobby();
        return;
      case 'ready':
        if (this.stage !== 'draw' && this.stage !== 'load' && this.stage !== 'result') return;
        seat.ready = true;
        this.update();
        return this.hurry();
      case 'orders':
        if (this.stage !== 'orders') return;
        seat.orders = seat.plan = message.orders;
        seat.ready = true;
        this.update();
        this.leak(this.seats.indexOf(seat));
        return this.hurry();
      case 'plan':
        if (this.stage !== 'orders' || seat.ready) return;
        seat.plan = message.orders;
        return this.leak(this.seats.indexOf(seat));
      case 'buy':
        if (this.stage === 'draw' && !seat.ready) seat.buy = message.buy;
        return;
      case 'sync':
        if (this.stage === 'match' && this.referee) seat.send?.({ t: 'state', state: this.referee.state });
        return;
      case 'ping':
        seat.send?.({ t: 'pong', at: message.at });
    }
  }

  /** Wołane kilkadziesiąt razy na sekundę. */
  tick(now: number): void {
    const passed = Math.min(250, now - this.now);
    this.now = now;
    if (this.stage === 'match') {
      // Bez ludzi nikt tego meczu nie ogląda, więc czeka na ich powrót.
      if (this.present.length) this.play(passed);
    } else if (now >= this.opening) this.openShop();
    else if (now >= this.deadline) this.advance();
  }

  private openShop(): void {
    this.opening = Infinity;
    const seconds = this.options.shopping;
    this.deadline = this.now + seconds * 1000;
    this.all({ t: 'draw', seconds });
  }

  private all(message: FromServer): void {
    for (const seat of this.seats) seat.send?.(message);
  }

  private update(): void {
    const guests = this.seats.map(({ look, nick, send, ready }) => ({ look, nick, here: send !== null, ready }));
    this.seats.forEach((seat, me) =>
      seat.send?.({ t: 'room', code: this.code, key: seat.key, me, host: this.host ? this.seats.indexOf(this.host) : 0, guests, options: this.options, stage: this.stage }));
  }

  private enter(stage: Stage, seconds: number): void {
    this.shopping.clear();
    this.opening = Infinity;
    this.stage = stage;
    this.deadline = this.now + seconds * 1000;
    for (const seat of this.seats) seat.ready = false;
    this.update();
  }

  /** Gdy wszyscy obecni są gotowi, nie ma na co czekać. */
  private hurry(): void {
    if (this.stage === 'lobby' || this.stage === 'match' || this.stage === 'over') return;
    if (this.present.length && this.present.every((s) => s.ready)) this.advance();
  }

  private advance(): void {
    if (this.stage === 'draw') this.load();
    else if (this.stage === 'load') this.enter('match', Infinity);
    else if (this.stage === 'result') this.askOrders();
    else if (this.stage === 'orders') this.march();
  }

  private seed(): number {
    return Math.floor(this.random() * 2 ** 31);
  }

  private begin(): void {
    const seed = this.seed();
    const looks = this.seats.map((s) => s.look);
    while (looks.length < this.options.players) looks.push(freeGenerals(looks)[0]!);
    this.game = {
      state: createCampaign(looks.length, seed, undefined, this.options),
      looks,
      bots: looks.map((_, id) => createCampaignBot(seed + id * 7919)),
      luck: { rng: seed ^ 0x5bd1e995 },
      level: this.options.level,
    };
    this.enter('draw', WAITS.draw);
    for (const seat of this.seats) this.resume(seat);
  }

  /** Wszystko, czego trzeba, żeby wejść do trwającej kampanii w dowolnej chwili. */
  private resume(seat: Seat): void {
    const { state, looks } = this.game!;
    const seconds = Number.isFinite(this.deadline) ? Math.max(0, (this.deadline - this.now) / 1000) : 0;
    seat.send?.({ t: 'campaign', me: this.seats.indexOf(seat), looks, nicks: looks.map((_, id) => this.seats[id]?.nick ?? ''), state, stage: this.stage, seconds, match: this.match });
    if (this.stage === 'draw' && state.round > 1 && state.shops.length && this.opening === Infinity) seat.send?.({ t: 'draw', seconds });
    if (this.stage === 'match') seat.send?.({ t: 'state', state: this.referee!.state });
    const on = state.players[this.seats.indexOf(seat)]?.spy?.on;
    if (this.stage === 'orders' && on !== undefined) this.leak(on, seat);
  }

  private load(): void {
    const { state, looks, bots, level } = this.game!;
    const buys = bots.map((bot, id) => (this.seats[id]?.send ? this.seats[id]!.buy : botBuy(bot, state, id)));
    for (const seat of this.seats) seat.buy = null;
    shop(state, buys);
    const rules = RULES[MINIGAMES[state.minigame]!.key];
    this.match = { minigame: state.minigame, seed: freshSeed(rules, state.players.length, this.past, () => this.seed()) };
    const humans = looks.map((_, id) => Boolean(this.seats[id]?.send));
    this.referee = new Referee(equip(rules, state.kits), humans, this.match.seed, LEVELS[level]!);
    this.batch = [];
    this.carry = 0;
    this.enter('load', WAITS.load);
    this.all({ t: 'load', match: this.match, buys });
  }

  private play(passed: number): void {
    const referee = this.referee!;
    this.carry += passed;
    while (this.carry >= TICK_MS && referee.state.phase !== 'over') {
      this.carry -= TICK_MS;
      this.batch.push(referee.advance());
      const { tick, phase } = referee.state;
      const over = phase === 'over';
      if (this.batch.length < BATCH && !over) continue;
      this.seats.forEach((seat, id) => seat.send?.([tick - this.batch.length + 1, referee.margin(id), this.batch]));
      this.batch = [];
      if (tick % PRINT_EVERY === 0) this.all({ t: 'print', tick, print: fingerprint(referee.state) });
    }
    if (referee.state.phase !== 'over') return;
    this.finish(resultOf(RULES[MINIGAMES[this.match!.minigame]!.key], referee.state));
  }

  private finish(result: MinigameResult): void {
    this.referee = null;
    this.match = null;
    applyResult(this.game!.state, result);
    this.enter('result', WAITS.result);
    this.all({ t: 'result', ...result });
  }

  private askOrders(): void {
    if (this.options.arcade) {
      const { state } = this.game!;
      nextArcade(state);
      if (state.phase === 'over') this.enter('over', Infinity);
      else this.enter('draw', WAITS.draw);
      for (const seat of this.present) this.resume(seat);
      return;
    }
    const seconds = orderSeconds(this.options, this.game!.state.round);
    for (const seat of this.seats) [seat.orders, seat.plan] = [null, NO_ORDERS];
    const { state, bots } = this.game!;
    this.plans = botPlans(bots, state);
    this.enter('orders', seconds + WAITS.late);
    this.all({ t: 'orders', seconds });
    for (const { id } of state.players) if (!this.seats[id]?.send) this.leak(id);
  }

  /** Pokazuje to, co ten gracz właśnie rysuje, wszystkim, którzy mają u niego szpiega, albo tylko jednemu z nich. */
  private leak(on: number, only?: Seat): void {
    const seat = this.seats[on];
    const orders = seat?.send ? seat.plan : this.plans[on] ?? NO_ORDERS;
    this.seats.forEach((spy, id) => {
      if ((!only || spy === only) && this.game!.state.players[id]?.spy?.on === on) spy.send?.({ t: 'plan', orders });
    });
  }

  private march(): void {
    const { state, bots } = this.game!;
    const given = bots.map((_, id) => {
      const seat = this.seats[id];
      // Kto siedzi w pokoju, ale nic nie wysłał, ten stracił rundę. Za nieobecnych decyduje bot.
      return seat?.send || seat?.orders ? legalOrders(state, id, seat.orders ?? NO_ORDERS) : null;
    });
    const orders = finalOrders(bots, state, this.plans, given);
    resolve(state, orders);
    bots.forEach((bot, id) => remember(bot, state, id));
    const over = state.phase === 'over';
    this.enter(over ? 'over' : 'draw', over ? Infinity : WAITS.march + WAITS.draw);
    if (!over && state.shops.length) this.opening = this.now + WAITS.march * 1000;
    this.all({ t: 'march', orders, seconds: over ? 0 : WAITS.march + WAITS.draw });
  }

  private toLobby(): void {
    this.game = null;
    this.stage = 'lobby';
    this.deadline = Infinity;
    this.seats = this.present;
    for (const seat of this.seats) {
      seat.ready = false;
      seat.look = fitLook(seat.wish, this.seats.slice(0, this.seats.indexOf(seat)).map((s) => s.look));
    }
    this.update();
  }

  /** Wynik bez grania, gdy minigra na serwerze padła. Reszta kampanii idzie dalej. */
  rescue(): void {
    if (!this.game || (this.stage !== 'match' && this.stage !== 'load')) return;
    this.finish(randomResult(this.game.luck, this.game.looks.map(() => 1)));
  }
}

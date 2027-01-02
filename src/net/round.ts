import type { Difficulty } from '../data/bots.ts';
import { addPresses, copy, fingerprint, hold, pack, unpack, type EventOf, type Rules, type State } from './rules.ts';

type Order = Record<string, number | boolean>;

/** Jedna partia minigry tak, jak widzi ją ekran. Nie wie on, czy liczy ją sama przeglądarka, czy serwer. */
export interface Round<S extends State, I> {
  /** Którym graczem jest ten, kto patrzy na ekran. */
  readonly me: number;
  /** Stan do narysowania. Po każdym `advance` może to być inny obiekt. */
  readonly state: S;
  /** Partia trwa dalej, gdy ktoś otworzy menu, bo grają w nią też inni. */
  readonly live: boolean;
  /** Prawda, gdy zgubiliśmy połączenie i czekamy. */
  readonly waiting: boolean;
  /** Tempo zegara. Zwykle blisko jedynki: trochę szybciej, gdy rozkazy dochodzą na serwer za późno. */
  readonly rate: number;
  /** Przesuwa partię o jeden tick i oddaje to, co ma być teraz widać i słychać. Null zamiast rozkazu znaczy, że gracza zastępuje bot. */
  advance(input: I | null): readonly EventOf<S>[];
}

/** Numer ziarna dla bota gracza. Taki sam w przeglądarce i na serwerze. */
export const botSeed = (seed: number, player: number): number => seed + 31 * (player + 1);

/** Partia liczona w całości tutaj: jeden człowiek i boty. */
export class LocalRound<S extends State, I extends Order> implements Round<S, I> {
  readonly me = 0;
  readonly live = false;
  readonly waiting = false;
  readonly rate: number;
  readonly state: S;
  private readonly rules: Rules<S, I>;
  private readonly minds: unknown[];

  constructor(rules: Rules<S, I>, players: number, seed: number, difficulty: Difficulty) {
    this.rules = rules;
    this.rate = rules.tempo ?? 1;
    this.state = rules.create(players, seed);
    this.minds = Array.from({ length: players }, (_, i) => rules.createBot(difficulty, botSeed(seed, i)));
  }

  advance(input: I | null): readonly EventOf<S>[] {
    this.rules.step(this.state, this.minds.map((mind, id) => (input && id === this.me ? input : this.rules.think(mind, this.state, id))));
    return this.state.events as readonly EventOf<S>[];
  }
}

/** Rozkaz w paczce: same liczby bez zer z końca albo 0, gdy jest taki sam jak tick wcześniej. */
export type Packed = readonly number[] | 0;
/** Rozkazy wszystkich graczy na kolejne ticki, zaczynając od `first`. Tyle rozsyła serwer. */
export type Frames = { first: number; orders: readonly (readonly Packed[])[]; margin: number };

/** Skraca paczkę o połowę. Przy szesnastu osobach darmowy serwer inaczej szybko zużyłby miesięczny limit danych. */
export const squeeze = (batch: readonly (readonly (readonly number[])[])[]): Packed[][] =>
  batch.map((orders, i) => orders.map((order, player) => {
    const before = batch[i - 1]?.[player];
    if (before?.every((v, k) => v === order[k])) return 0;
    let length = order.length;
    while (length && !order[length - 1]) length--;
    return order.slice(0, length);
  }));
/** Odwraca `squeeze`. `length` to liczba pól rozkazu. */
export function unsqueeze(batch: Frames['orders'], length: number): number[][][] {
  const full: number[][][] = [];
  for (const orders of batch) {
    const before = full.at(-1);
    full.push(orders.map((order, player) => (order === 0 ? before?.[player] ?? [] : Array.from({ length }, (_, k) => order[k] ?? 0))));
  }
  return full;
}

/** O tyle ticków wcześniej rozkaz ma być na serwerze, żeby zmieścić się mimo nierównego łącza. */
const SPARE = 3;
/** Bez wieści z serwera obraz zatrzymuje się po takim czasie, zamiast zgadywać dalej. */
const LOST = 60;
/** Kto ogląda, ma na ekranie obraz sprzed tylu ticków, żeby nierówne łącze go nie szarpało. */
const CUSHION = 6;
/** Dalej niż tyle nikt nie przebiega w jednym ticku, więc to przeniesienie, a nie poprawka do wygładzenia. */
const JUMP = 110;

/**
 * Partia liczona przez serwer. Przeglądarka trzyma dwa stany: pewny, z rozkazów potwierdzonych przez serwer,
 * i przewidziany, który wyprzedza go o czas podróży wiadomości. Na ekranie widać przewidziany, więc własny ruch
 * nie ma opóźnienia. Gdy przyjdą prawdziwe rozkazy rywali, przewidywanie liczy się od nowa, a różnicę wygładzamy.
 */
export class RemoteRound<S extends State, I extends Order> implements Round<S, I> {
  readonly live = true;
  readonly me: number;
  /** Ten ekran tylko ogląda gracza `me`. Nic nie wysyła i niczego nie zgaduje. */
  private readonly watch: boolean;
  state: S;
  waiting = false;
  /** O ile trzeba przyspieszyć albo zwolnić, żeby rozkazy dochodziły na czas. */
  private drift = 1;
  get rate(): number {
    return this.drift * (this.rules.tempo ?? 1);
  }
  private readonly rules: Rules<S, I>;
  private readonly copy: (state: S) => S;
  private readonly send: (tick: number, order: number[]) => void;
  private readonly onDrift: () => void;
  private lead: number;
  private sure: S;
  private ahead: S;
  private inbox: number[][][] = [];
  /** Ostatni znany rozkaz każdego gracza. Zgadujemy, że robi dalej to samo. */
  private last: I[];
  /** Własne rozkazy, których serwer jeszcze nie potwierdził. */
  private pending: { tick: number; input: I }[] = [];
  private shift: { x: number; y: number }[];
  /** Własne zdarzenia pokazane z wyprzedzeniem, żeby nie pokazać ich drugi raz. */
  private early: { type: string; tick: number }[] = [];
  private readonly prints = new Map<number, number>();

  constructor(rules: Rules<S, I>, setup: { players: number; seed: number; me: number; lead: number; watch?: boolean }, send: (tick: number, order: number[]) => void, onDrift: () => void = () => {}) {
    this.rules = rules;
    this.copy = rules.copy ?? copy;
    this.me = setup.me;
    this.watch = setup.watch ?? false;
    this.lead = setup.lead + SPARE;
    this.send = send;
    this.onDrift = onDrift;
    this.sure = rules.create(setup.players, setup.seed);
    this.ahead = this.copy(this.sure);
    this.state = this.sure;
    this.last = this.sure ? Array.from({ length: setup.players }, () => rules.idle) : [];
    this.shift = rules.movers(this.sure).map(() => ({ x: 0, y: 0 }));
  }

  /** Rozkazy z serwera. Przychodzą po kolei, bo połączenie tego pilnuje. */
  receive({ first, orders, margin }: Frames): void {
    const expected = this.sure.tick + this.inbox.length + 1;
    // Po powrocie do gry część rozkazów może przyjść drugi raz.
    this.inbox.push(...unsqueeze(orders, Object.keys(this.rules.fields).length).slice(Math.max(0, expected - first)));
    // Za mały zapas: zegar przyspiesza o ułamek, za duży: zwalnia.
    this.drift = Math.max(0.94, Math.min(1.06, 1 + (SPARE - margin) * 0.008));
  }

  /** Skrót stanu z serwera po danym ticku. */
  check(tick: number, print: number): void {
    if (tick > this.sure.tick) this.prints.set(tick, print);
  }

  /** Cały stan z serwera, gdy wróciliśmy do gry albo coś się rozjechało. */
  restore(state: S): void {
    this.sure = state;
    this.inbox = [];
    this.pending = [];
    this.prints.clear();
    this.ahead = this.copy(state);
    this.shift = this.rules.movers(state).map(() => ({ x: 0, y: 0 }));
  }

  /** Odtwarza to, co już się stało na serwerze, z równym tempem. */
  private replay(): readonly EventOf<S>[] {
    const events: EventOf<S>[] = [];
    const late = this.inbox.length;
    this.drift = Math.max(0.94, Math.min(1.06, 1 + (late - CUSHION) * 0.01));
    for (const orders of this.inbox.splice(0, late > LOST ? late - CUSHION : 1)) this.confirm(orders, events);
    this.silence = late ? 0 : this.silence + 1;
    this.waiting = this.sure.tick > 0 && this.sure.phase !== 'over' && this.silence > LOST;
    this.ahead = this.sure;
    if (this.sure.phase === 'over') this.state = this.sure;
    else this.show();
    return events;
  }
  private silence = 0;

  advance(input: I | null): readonly EventOf<S>[] {
    if (this.watch) return this.replay();
    const { rules, me } = this;
    const events: EventOf<S>[] = [];
    const fresh = this.inbox.length > 0;
    for (const orders of this.inbox) this.confirm(orders, events);
    this.inbox = [];

    if (this.sure.phase === 'over') {
      this.state = this.sure;
      return events;
    }
    // Zanim serwer ruszy, nie ma czego przewidywać.
    if (this.sure.tick === 0) return events;
    this.waiting = this.ahead.tick - this.sure.tick > LOST;
    if (this.waiting && !fresh) return events;

    const seen = rules.movers(this.ahead).map(({ x, y }) => ({ x, y }));
    if (fresh) {
      this.ahead = this.copy(this.sure);
      this.pending = this.pending.filter((p) => p.tick > this.sure.tick);
      for (const p of this.pending) this.predict(p.input);
      // Na początku i po powrocie z innej karty jesteśmy daleko z tyłu. Doganiamy jednym skokiem.
      if (this.ahead.tick < this.sure.tick + this.lead - 12) {
        while (this.ahead.tick < this.sure.tick + this.lead && this.ahead.phase !== 'over') {
          const idle = hold(rules.fields, this.last[me]!);
          this.pending.push({ tick: this.ahead.tick + 1, input: idle });
          this.predict(idle);
        }
      } else this.smooth(seen);
    }
    for (const s of this.shift) {
      s.x *= 0.86;
      s.y *= 0.86;
    }

    // Przewidywany koniec już był, czekamy na prawdziwy.
    if (this.ahead.phase === 'over') {
      this.show();
      return events;
    }
    // Liczymy na tym samym zaokrąglonym rozkazie, który dostanie serwer.
    const order = pack(rules.fields, input ?? rules.idle);
    const mine = unpack<I>(rules.fields, order)!;
    const tick = this.ahead.tick + 1;
    this.send(tick, order);
    this.pending.push({ tick, input: mine });
    this.predict(mine);
    for (const e of this.ahead.events as readonly EventOf<S>[]) {
      if (!rules.mine(e, this.ahead, me)) continue;
      this.early.push({ type: e.type, tick });
      events.push(e);
    }
    this.show();
    return events;
  }

  private confirm(orders: number[][], events: EventOf<S>[]): void {
    const { rules, me } = this;
    const inputs = orders.map((numbers) => unpack<I>(rules.fields, numbers) ?? rules.idle);
    rules.step(this.sure, inputs);
    this.last = inputs;
    const { tick } = this.sure;
    this.early = this.early.filter((e) => e.tick > tick - 30);
    for (const e of this.sure.events as readonly EventOf<S>[]) {
      const shown = rules.mine(e, this.sure, me) ? this.early.findIndex((s) => s.type === e.type && Math.abs(s.tick - tick) < 15) : -1;
      if (shown >= 0) this.early.splice(shown, 1);
      else events.push(e);
    }
    const print = this.prints.get(tick);
    if (print === undefined) return;
    this.prints.delete(tick);
    if (print !== fingerprint(this.sure)) this.onDrift();
  }

  private predict(mine: I): void {
    this.rules.step(this.ahead, this.last.map((input, id) => (id === this.me ? mine : hold(this.rules.fields, input))));
  }

  /** To, co przed chwilą było widać, minus to, co wyszło po poprawce. Ta różnica zniknie w kilka klatek. */
  private smooth(seen: { x: number; y: number }[]): void {
    this.rules.movers(this.ahead).forEach((now, i) => {
      const s = this.shift[i]!;
      const x = s.x + seen[i]!.x - now.x;
      const y = s.y + seen[i]!.y - now.y;
      const far = Math.abs(x) > JUMP || Math.abs(y) > JUMP;
      this.shift[i] = far ? { x: 0, y: 0 } : { x, y };
    });
  }

  private show(): void {
    const { ahead, sure } = this;
    const view = { ...this.rules.view(ahead, sure) };
    if (ahead.phase !== sure.phase) {
      // Koniec odliczania i koniec partii ogłasza serwer.
      view.phase = sure.phase;
      view.phaseEndsAt = sure.phaseEndsAt;
      view.tick = Math.min(ahead.tick, sure.phaseEndsAt - 1);
    }
    this.rules.movers(view).forEach((spot, i) => {
      spot.x += this.shift[i]!.x;
      spot.y += this.shift[i]!.y;
    });
    this.state = view;
  }
}

/** Dalej w przyszłość rozkazów nie przyjmujemy. */
const FUTURE = 120;
/** Po tylu tickach bez rozkazu gracz staje w miejscu, zamiast biec dalej w tę samą stronę. */
const SILENT = 30;

/** Sędzia po stronie serwera. Zbiera rozkazy, w miejsce nieobecnych wstawia boty i liczy partię, która się liczy. */
export class Referee<S extends State, I extends Order> {
  readonly state: S;
  /** Ile razy rozkaz gracza nie doszedł na czas. */
  misses = 0;
  readonly rules: Rules<S, I>;
  private readonly minds: unknown[];
  private readonly seats: { human: boolean; queue: Map<number, I>; last: I; late: I; silent: number; margin: number }[];

  constructor(rules: Rules<S, I>, humans: readonly boolean[], seed: number, difficulty: Difficulty) {
    this.rules = rules;
    this.state = rules.create(humans.length, seed);
    this.minds = humans.map((_, i) => rules.createBot(difficulty, botSeed(seed, i)));
    this.seats = humans.map((human) => ({ human, queue: new Map(), last: rules.idle, late: rules.idle, silent: 0, margin: Infinity }));
  }

  /** Kto wyszedł, tego zastępuje bot, a po powrocie gracz przejmuje swojego generała. */
  setHuman(player: number, human: boolean): void {
    const seat = this.seats[player]!;
    seat.human = human;
    seat.queue.clear();
    seat.last = seat.late = this.rules.idle;
  }

  receive(player: number, tick: number, numbers: unknown): void {
    const seat = this.seats[player];
    const input = unpack<I>(this.rules.fields, numbers);
    if (!seat?.human || !input || !Number.isInteger(tick)) return;
    const next = this.state.tick + 1;
    seat.margin = Math.min(seat.margin, tick - next);
    if (tick < next) seat.late = addPresses(this.rules.fields, seat.late, input);
    else if (tick < next + FUTURE) seat.queue.set(tick, input);
  }

  /** O ile ticków za wcześnie doszedł najbardziej spóźniony rozkaz od ostatniego pytania. */
  margin(player: number): number {
    const seat = this.seats[player]!;
    const { margin } = seat;
    seat.margin = Infinity;
    return margin === Infinity ? 0 : Math.max(-20, Math.min(20, margin));
  }

  /** Liczy jeden tick i oddaje rozkazy, które weszły w życie. */
  advance(): number[][] {
    const tick = this.state.tick + 1;
    const orders = this.seats.map((seat, id) => {
      let input: I;
      if (!seat.human) input = this.rules.think(this.minds[id], this.state, id);
      else {
        const sent = seat.queue.get(tick);
        if (!sent) this.misses++;
        seat.silent = sent ? 0 : seat.silent + 1;
        input = sent ?? (seat.silent > SILENT ? this.rules.idle : hold(this.rules.fields, seat.last));
        seat.last = input;
        input = addPresses(this.rules.fields, input, seat.late);
        seat.late = this.rules.idle;
        seat.queue.delete(tick);
      }
      return pack(this.rules.fields, input);
    });
    this.rules.step(this.state, orders.map((numbers) => unpack<I>(this.rules.fields, numbers)!));
    return orders;
  }
}

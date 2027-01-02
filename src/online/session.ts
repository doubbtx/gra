import { Reactions, isGesture, type Signal } from './reactions.ts';
import type { Buy, Orders } from '../campaign/sim/types.ts';
import { isCode, isKey, type FromClient, type FromServer, type Look, type Match, type Options, type Refusal } from '../net/messages.ts';
import { RemoteRound, type Frames, type Round } from '../net/round.ts';
import type { Rules, State } from '../net/rules.ts';

/** Numer zasad, wpisany przy budowaniu. Serwer wpuszcza tylko strony z takimi samymi zasadami jak jego. */
declare const __RULES__: number;

/** Adres serwera pokoi. Bez niego przycisku do grania ze znajomymi po prostu nie ma. */
export const SERVER: string | undefined = import.meta.env.VITE_ROOMS || (import.meta.env.DEV ? 'ws://localhost:8787' : undefined);

export type RoomInfo = Extract<FromServer, { t: 'room' }> & { reactions?: boolean };
/** Kolejne kroki kampanii. Mapa bierze je po jednym, bo każdy pokazuje, zanim przejdzie do następnego. */
export type Step = Extract<FromServer, { t: 'campaign' | 'load' | 'result' | 'orders' | 'march' }>;
type Order = Record<string, number | boolean>;

const HASH = /^#pokoj=(\w+)$/;
const RETRY_MS = [500, 1000, 2000, 4000, 4000, 8000, 8000, 15000, 15000, 30000];
/** Darmowy serwer zasypia, gdy nikt nie gra. Tyle czekamy, aż wstanie, a po chwili mówimy, na co. */
const WAKE_MS = 90_000;
const DOZING_MS = 4000;

/** Kod pokoju z adresu strony albo null. */
export function codeInLink(hash: string): string | null {
  const code = HASH.exec(hash)?.[1]?.toUpperCase();
  return isCode(code) ? code : null;
}
export const linkTo = (code: string): string => `${location.origin}${location.pathname}#pokoj=${code}`;

const keyName = (code: string) => `klucz-pokoju:${code}`;
/** Czy ta karta siedziała już w tym pokoju, na przykład przed odświeżeniem strony. */
export const wasIn = (code: string): boolean => savedKey(code) !== undefined;
function savedKey(code: string): string | undefined {
  try {
    const key = sessionStorage.getItem(keyName(code));
    return isKey(key) ? key : undefined;
  } catch {
    return undefined;
  }
}

/** Mecz, który właśnie idzie na serwerze. Wiadomości mogą przyjść, zanim minigra się otworzy, więc czekają. */
class Live {
  readonly match: Match;
  private readonly me: number;
  private readonly players: number;
  private readonly watch: boolean;
  private readonly send: (message: unknown) => void;
  private round: RemoteRound<State, Order> | null = null;
  private snapshot: State | null = null;
  private frames: Frames[] = [];
  private prints: [number, number][] = [];
  lead = 4;

  constructor(match: Match, me: number, players: number, watch: boolean, send: (message: unknown) => void) {
    [this.match, this.me, this.players, this.watch, this.send] = [match, me, players, watch, send];
  }

  open<S extends State, I extends Order>(rules: Rules<S, I>): Round<S, I> {
    const setup = { players: this.players, seed: this.match.seed, me: this.me, lead: this.lead, watch: this.watch };
    const round = new RemoteRound<S, I>(rules, setup, (tick, order) => this.send([tick, ...order]), () => this.send({ t: 'sync' }));
    if (this.snapshot) round.restore(this.snapshot as S);
    for (const frames of this.frames) round.receive(frames);
    for (const [tick, print] of this.prints) round.check(tick, print);
    this.round = round as unknown as RemoteRound<State, Order>;
    this.frames = [];
    this.prints = [];
    return round;
  }
  receive(frames: Frames): void {
    if (this.round) this.round.receive(frames);
    else this.frames.push(frames);
  }
  restore(state: State): void {
    if (this.round) return this.round.restore(state);
    this.snapshot = state;
    this.frames = [];
    this.prints = [];
  }
  check(tick: number, print: number): void {
    if (this.round) this.round.check(tick, print);
    else this.prints.push([tick, print]);
  }
  get waiting(): boolean {
    return this.round?.waiting ?? false;
  }
}

/** Połączenie z pokojem. Samo wraca po zerwaniu i pamięta swoje miejsce. */
export class Session {
  room: RoomInfo | null = null;
  readonly reactions = new Reactions((gesture) => {
    if (this.room?.reactions === true) this.raw({ t: 'reaction', gesture });
  });
  live: Live | null = null;
  /** Zmiana w pokoju: ktoś wszedł, wyszedł, jest gotowy. */
  onRoom: (room: RoomInfo) => void = () => {};
  onRefused: (why: Refusal | 'offline') => void = () => {};
  /** Prawda, gdy straciliśmy połączenie i próbujemy wrócić. */
  onLost: (lost: boolean) => void = () => {};
  /** Serwer długo nie odpowiada, bo pewnie dopiero wstaje. */
  onDozing: () => void = () => {};
  /** Czeka następny krok, więc to, co trwa na ekranie, powinno się pospieszyć. */
  onQueued: (step: Step) => void = () => {};
  private socket: WebSocket | null = null;
  private look: Look;
  private nick: string;
  private code: string | null;
  private closed = false;
  private failures = 0;
  private readonly since = performance.now();
  private readonly dozing = setTimeout(() => !this.room && !this.closed && this.onDozing(), DOZING_MS);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private players = 0;
  private me = 0;
  private rtt = 80;
  private pinger: ReturnType<typeof setInterval> | undefined;
  private readonly steps: Step[] = [];
  private wake: (() => void) | null = null;

  constructor(look: Look, nick: string, code: string | null) {
    this.look = look;
    this.nick = nick;
    this.code = code;
    this.connect();
  }

  private connect(): void {
    const socket = new WebSocket(SERVER!);
    this.socket = socket;
    socket.onopen = () => {
      const key = this.code ? savedKey(this.code) : undefined;
      this.say({ t: 'hello', version: __RULES__, look: this.look, nick: this.nick, ...(this.code ? { code: this.code } : {}), ...(key ? { key } : {}) });
      this.say({ t: 'ping', at: performance.now() });
    };
    socket.onmessage = (e) => this.hear(JSON.parse(String(e.data)) as FromServer | [number, number, Frames['orders']]);
    socket.onclose = () => {
      clearInterval(this.pinger);
      if (this.closed || this.socket !== socket) return;
      const wait = RETRY_MS[this.failures++];
      if (wait === undefined || (!this.room && performance.now() - this.since > WAKE_MS)) {
        this.closed = true;
        this.finish();
        return this.onRefused('offline');
      }
      if (this.room) this.onLost(true);
      this.timer = setTimeout(() => this.connect(), wait);
    };
    this.pinger = setInterval(() => this.say({ t: 'ping', at: performance.now() }), 5000);
  }

  private hear(m: FromServer | Signal | [number, number, Frames['orders']]): void {
    if (Array.isArray(m)) return this.live?.receive({ first: m[0], margin: m[1], orders: m[2] });
    switch (m.t) {
      case 'reaction': {
        const room = this.room;
        if (room && (room.stage === 'lobby' || room.stage === 'result') &&
            Number.isInteger(m.player) && room.guests[m.player]?.here && m.player !== room.me && isGesture(m.gesture)) {
          this.reactions.start(m.player, m.gesture, performance.now());
        }
        return;
      }
      case 'no':
        this.close();
        return this.onRefused(m.why);
      case 'room':
        this.failures = 0;
        this.code = m.code;
        if (!this.room) history.replaceState(null, '', `#pokoj=${m.code}`);
        if (m.stage !== this.room?.stage || m.guests.length !== this.room?.guests.length) this.reactions.clear();
        this.room = m;
        try {
          sessionStorage.setItem(keyName(m.code), m.key);
        } catch {
          // Bez pamięci przeglądarki po odświeżeniu strony nie wróci się na swoje miejsce.
        }
        this.onLost(false);
        return this.onRoom(m);
      case 'draw':
        this.shopUntil = performance.now() + m.seconds * 1000;
        return;
      case 'pong':
        this.rtt += (performance.now() - m.at - this.rtt) * 0.4;
        return;
      case 'state':
        return this.live?.restore(m.state as State);
      case 'print':
        return this.live?.check(m.tick, m.print);
      case 'campaign':
        this.me = m.me;
        this.players = m.looks.length;
        if (m.match && this.live?.match.seed !== m.match.seed) this.begin(m.match);
        if (!m.match) this.live = null;
        return this.push(m);
      case 'load':
        this.shopUntil = 0;
        this.begin(m.match);
        return this.push(m);
      case 'plan':
        this.peek = m.orders;
        return;
      case 'result':
      case 'orders':
      case 'march':
        if (m.t !== 'result') this.peek = [];
        return this.push(m);
      default:
        return;
    }
  }

  private begin(match: Match): void {
    this.live = new Live(match, this.me, this.players, this.watching, (message) => this.raw(message));
    this.live.lead = Math.min(24, Math.round(this.rtt / (1000 / 60)));
  }

  private push(step: Step): void {
    this.steps.push(step);
    this.onQueued(step);
    this.wake?.();
  }

  /** Następny krok kampanii. Null, gdy pokój się skończył. */
  async next(): Promise<Step | null> {
    while (!this.steps.length) {
      if (this.closed) return null;
      await new Promise<void>((done) => (this.wake = done));
    }
    return this.steps.shift()!;
  }
  /** Dla mnie nie ma miejsca, więc tylko oglądam. */
  get watching(): boolean {
    return (this.room?.place ?? 0) > 0;
  }
  /** Czy czeka już coś nowszego. */
  get behind(): boolean {
    return this.steps.length > 0;
  }

  private raw(message: unknown): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }
  private say(message: FromClient): void {
    this.raw(message);
  }
  shopUntil = 0;
  shopping = (): void => this.say({ t: 'shopping' });
  present = (): void => this.say({ t: 'present' });
  ready = (): void => this.say({ t: 'ready' });
  start = (): void => this.say({ t: 'start' });
  lobby = (): void => this.say({ t: 'lobby' });
  buy = (buy: Buy | null): void => this.say({ t: 'buy', buy });
  bet = (on: number): void => this.say({ t: 'bet', on });
  /** Co rysuje ten, u kogo siedzi mój szpieg. */
  peek: Orders = [];
  plan = (orders: Orders): void => this.say({ t: 'plan', orders });
  orders = (orders: Orders): void => this.say({ t: 'orders', orders });
  options = (options: Options): void => this.say({ t: 'options', options });
  rename(nick: string): void {
    this.nick = nick;
    this.say({ t: 'nick', nick });
  }
  wear(look: Look): void {
    this.look = look;
    this.say({ t: 'look', look });
  }

  private finish(): void {
    this.wake?.();
  }
  /** Wychodzi z pokoju na dobre. */
  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    clearTimeout(this.dozing);
    clearInterval(this.pinger);
    if (codeInLink(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    this.socket?.close();
    this.finish();
  }
}

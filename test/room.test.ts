import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';
import { applyResult, resolve, shop } from '../src/campaign/sim/campaign.ts';
import { botOrders, createCampaignBot } from '../src/campaign/sim/bots.ts';
import type { Buy, CampaignState, Orders } from '../src/campaign/sim/types.ts';
import { colorGap, GENERALS, OWN } from '../src/data/generals.ts';
import { RULES } from '../src/net/games.ts';
import { equip } from '../src/net/kits.ts';
import { bend } from '../src/net/twists.ts';
import { fitLook, fitNick, freeGenerals, named } from '../src/net/looks.ts';
import { checkOrders, isCode, readClient, type FromServer, type Look, type Match, type Stage } from '../src/net/messages.ts';
import { Room, WAITS, type Seat } from '../src/net/room.ts';
import { RemoteRound, squeeze, unsqueeze, type Frames } from '../src/net/round.ts';
import { fingerprint, type State } from '../src/net/rules.ts';
import { nextRandom } from '../src/sim/rng.ts';
import { randomOwn } from '../src/wardrobe/data/own.ts';

type AnyRound = RemoteRound<State, Record<string, number | boolean>>;

/** Udawana przeglądarka: trzyma kampanię i mecz tylko z tego, co przyśle serwer. */
class Browser {
  readonly room: Room;
  readonly key: string;
  look: Look;
  nick: string;
  /** Nicki grających, tak jak widzi je ta osoba. */
  nicks: string[] = [];
  seat!: Seat;
  /** Który jest w kolejce. Zero, gdy gra. */
  place = 0;
  stage: Stage = 'lobby';
  me = -1;
  host = -1;
  campaign: CampaignState | null = null;
  looks: Look[] = [];
  round: AnyRound | null = null;
  match: Match | null = null;
  drifts = 0;
  bought = 0;
  placed = 0;
  asleep = false;
  /** Co ostatnio doniósł szpieg. */
  peek: Orders | null = null;
  /** Rozkazy zamiast tych od bota. */
  script: (() => Orders) | null = null;
  counts: Record<string, number> = {};
  private todo: (() => void)[] = [];

  constructor(room: Room, key: string, look: Look, nick = '') {
    [this.room, this.key, this.look, this.nick] = [room, key, look, nick];
    this.connect(false);
  }
  connect(returning: boolean): void {
    this.seat = this.room.join(this.look, this.nick, this.key, this.hear, returning);
  }
  drop(): void {
    this.room.leave(this.seat, this.hear);
  }
  say(message: unknown): void {
    const read = readClient(JSON.parse(JSON.stringify(message)));
    assert.ok(read, JSON.stringify(message));
    this.room.receive(this.seat, read);
  }
  /** Odpowiada dopiero po chwili, jak prawdziwa przeglądarka. */
  work(): void {
    for (const act of this.todo.splice(0)) if (!this.asleep) act();
    if (this.stage === 'match' && this.round && !this.asleep) this.round.advance(null);
  }
  private open(match: Match): void {
    this.match = match;
    const { key } = MINIGAMES[match.minigame]!;
    const rules = equip(bend(key, RULES[key], this.campaign!.twist), this.campaign!.kits);
    this.round = new RemoteRound(rules, { players: this.looks.length, seed: match.seed, me: this.me, lead: 2, watch: this.place > 0 }, (tick, order) => this.room.order(this.seat, [tick, ...order]), () => this.drifts++);
  }
  private readonly hear = (raw: unknown): void => {
    const m = JSON.parse(JSON.stringify(raw)) as FromServer | [number, number, Frames['orders']];
    if (Array.isArray(m)) return this.round?.receive({ first: m[0], margin: m[1], orders: m[2] });
    this.counts[m.t] = (this.counts[m.t] ?? 0) + 1;
    if (m.t === 'room') [this.stage, this.me, this.host, this.place, this.nicks] = [m.stage, m.me, m.host, m.place, m.guests.map((g) => g.nick)];
    if (m.t === 'campaign') {
      [this.campaign, this.looks, this.me] = [m.state, m.looks, m.me];
      if (m.match) this.open(m.match);
      if (m.stage === 'draw') this.todo.push(() => this.say({ t: 'ready' }));
    }
    if (m.t === 'state') this.round!.restore(m.state as State);
    if (m.t === 'print') this.round!.check(m.tick, m.print);
    if (m.t === 'load') {
      shop(this.campaign!, m.buys, m.bets);
      this.placed += m.bets.filter((on) => on >= 0).length;
      this.bought += m.buys.filter(Boolean).length;
      this.open(m.match);
      this.todo.push(() => this.say({ t: 'ready' }));
    }
    if (m.t === 'result') {
      applyResult(this.campaign!, m);
      this.todo.push(() => this.say({ t: 'ready' }));
    }
    if (m.t === 'plan') this.peek = m.orders;
    if (m.t === 'orders') {
      this.peek = null;
      const orders = this.script?.() ?? botOrders(createCampaignBot(this.me), this.campaign!, this.me);
      this.todo.push(() => this.say({ t: 'orders', orders }));
    }
    if (m.t === 'march') {
      resolve(this.campaign!, m.orders);
      this.todo.push(() => {
        // Raz prosi o sprzęt, raz częstuje grochówką. Czy go na to stać, sprawdza serwer.
        const buy: Buy = this.campaign!.round % 2 ? { what: 'soup', player: (this.me + 1) % this.looks.length } : { what: 'gear' };
        this.say({ t: 'buy', buy });
        this.say({ t: 'bet', on: (this.me + 2) % this.looks.length });
        this.say({ t: 'ready' });
      });
    }
  };
}

function start(looks: Look[], seed = 7) {
  const luck = { rng: seed };
  const room = new Room('ABCDEF', 0, () => nextRandom(luck));
  const browsers = looks.map((look, i) => new Browser(room, i.toString(36).repeat(32).slice(0, 32), look));
  let now = 0;
  const run = (until: () => boolean, most = 3_000_000) => {
    const end = now + most;
    while (!until()) {
      assert.ok(now < end, `pokój utknął na ${room.stage}`);
      now += 1000 / 60;
      room.tick(now);
      for (const b of browsers) b.work();
    }
  };
  return { room, browsers, run, time: () => now };
}
const print = (value: unknown) => fingerprint(value as State);
/** Ustawienia dla pokoju, w którym brakujące miejsca zajmują boty. Same z siebie są wyłączone. */
const BOTS = { t: 'options' as const, options: { bots: true, players: 8, level: 1 } };

test('cała kampania w trzy osoby kończy się u wszystkich tak samo', () => {
  const { room, browsers, run } = start([0, 3, 5]);
  browsers[1]!.say({ t: 'options', options: { bots: true, players: 5, level: 0 } });
  browsers[0]!.say({ t: 'options', options: { bots: true, players: 6, level: 2 } });
  browsers[1]!.say({ t: 'start' });
  assert.equal(room.stage, 'lobby', 'zaczyna tylko ten, kto założył pokój');
  browsers[0]!.say({ t: 'start' });
  run(() => room.stage === 'over');
  for (const b of browsers) {
    assert.equal(b.looks.length, 6);
    assert.equal(new Set(b.looks).size, 6);
    assert.equal(b.campaign!.phase, 'over');
    assert.equal(print(b.campaign), print(browsers[0]!.campaign));
    assert.equal(b.drifts, 0);
    assert.equal(b.counts.march, 8);
    assert.ok(b.bought > 5, 'prawie nikt nic nie kupił');
    assert.ok(b.placed > 5, 'prawie nikt nie postawił zakładu');
  }
  browsers[0]!.say({ t: 'lobby' });
  assert.equal(room.stage, 'lobby');
});

test('szpieg widzi, co rysuje podglądany, a reszta pokoju nie', () => {
  const { room, browsers, run } = start([0, 1, 2]);
  const [spy, victim, other] = browsers as [Browser, Browser, Browser];
  spy.say(BOTS);
  spy.say({ t: 'start' });
  spy.script = () => [{ act: 'spy', player: victim.me }];
  // Bot za tamtych mógłby sam wysłać szpiega, zależnie od ziarna.
  victim.script = other.script = () => [];
  run(() => room.stage === 'orders');
  victim.say({ t: 'plan', orders: [] });
  assert.equal(spy.peek, null, 'szpieg zaczyna od następnej rundy');
  run(() => room.stage === 'draw');
  victim.asleep = true;
  run(() => room.stage === 'orders');
  const home = victim.campaign!.players[victim.me]!.capital;
  const orders: Orders = [{ act: 'recruit', unit: 'soldier', n: 1, at: home }];
  victim.say({ t: 'plan', orders });
  assert.deepEqual([spy.peek, other.peek, victim.peek], [orders, null, null]);
  // Kto wrócił do pokoju, dostaje od szpiega to samo jeszcze raz.
  spy.drop();
  spy.peek = null;
  spy.connect(true);
  assert.deepEqual(spy.peek, orders);
  // Po „Gotowe” planu nie da się już zmienić.
  victim.say({ t: 'orders', orders: [] });
  victim.say({ t: 'plan', orders });
  assert.deepEqual(spy.peek, []);
});

test('szpieg u bota widzi jego strzałki od początku rozkazów', () => {
  const { room, browsers, run } = start([0]);
  const [spy] = browsers as [Browser];
  spy.say({ t: 'options', options: { bots: true, players: 5, level: 1 } });
  spy.say({ t: 'start' });
  spy.script = () => [{ act: 'spy', player: 3 }];
  let heard = 0;
  for (let round = 0; round < 2; round++) {
    run(() => room.stage === 'orders');
    heard += spy.peek?.length ?? 0;
    run(() => room.stage === 'draw');
  }
  assert.ok(heard > 0);
});

test('kto wypadł w środku meczu, wraca na swoje miejsce, a przez ten czas gra za niego bot', () => {
  const { room, browsers, run, time } = start([0, 1]);
  browsers[0]!.say(BOTS);
  browsers[0]!.say({ t: 'start' });
  run(() => room.stage === 'match');
  const since = time();
  run(() => time() - since > 6000);
  const gone = browsers[1]!;
  gone.drop();
  run(() => time() - since > 20000);
  gone.round = gone.campaign = null;
  gone.connect(true);
  assert.equal(gone.me, 1);
  assert.equal(room.stage, 'match');
  run(() => gone.counts.result === 1);
  // Ostatnie rozkazy przeglądarka przelicza dopiero przy następnym kroku.
  for (const b of browsers) b.round!.advance(null);
  for (const b of browsers) assert.equal(b.drifts, 0);
  assert.equal(print(gone.round!.state), print(browsers[0]!.round!.state));
  // Następna runda idzie już normalnie.
  run(() => room.stage === 'match');
  assert.equal(print(gone.campaign), print(browsers[0]!.campaign));
});

test('rozjechany stan wraca do zgody po poproszeniu o cały', () => {
  const { room, browsers, run, time } = start([2]);
  const [b] = browsers as [Browser];
  b.say(BOTS);
  b.say({ t: 'start' });
  run(() => room.stage === 'match');
  const since = time();
  run(() => time() - since > 5000);
  const broken = (b.round as unknown as { sure: { rng: number } }).sure;
  broken.rng++;
  run(() => b.drifts > 0);
  b.say({ t: 'sync' });
  b.drifts = 0;
  run(() => time() - since > 15000);
  assert.equal(b.drifts, 0);
});

test('śpioch nie blokuje reszty, a pusty pokój się zamyka', () => {
  const { room, browsers, run, time } = start([0, 1, 2]);
  browsers[2]!.asleep = true;
  browsers[0]!.say(BOTS);
  browsers[0]!.say({ t: 'start' });
  const since = time();
  run(() => room.stage === 'match');
  assert.ok(time() - since <= (WAITS.draw + WAITS.load + 1) * 1000);
  // Założyciel wychodzi, więc pokój przejmuje ktoś inny.
  browsers[0]!.drop();
  assert.equal(browsers[1]!.host, 1);
  run(() => browsers[1]!.counts.march === 2);
  browsers[1]!.drop();
  browsers[2]!.drop();
  assert.equal(room.dead, false);
  const left = time();
  run(() => room.dead);
  assert.ok(time() - left < 200_000);
});

test('do pokoju wejdzie szesnaście osób, a następne czekają w kolejce i wchodzą, gdy ktoś wyjdzie', () => {
  const { browsers } = start(Array.from({ length: 18 }, (_, i) => i % OWN));
  assert.deepEqual(browsers.map((b) => b.place), [...Array(16).fill(0), 1, 2]);
  assert.equal(new Set(browsers.slice(0, 16).map((b) => b.seat.look)).size, 16);
  // Kto czeka, ten na nic nie wpływa.
  browsers[16]!.say({ t: 'start' });
  assert.equal(browsers[16]!.stage, 'lobby');
  browsers[3]!.drop();
  assert.deepEqual([browsers[16]!.place, browsers[17]!.place], [0, 1]);
  assert.equal(browsers[17]!.nicks.length, 16);
  // Kto zrezygnował z czekania, ten znika z kolejki.
  browsers[17]!.drop();
  assert.equal(browsers[0]!.room.queue.length, 0);
});

test('kto przyjdzie w trakcie wojny, od razu gra zamiast bota', () => {
  const { room, browsers, run } = start([0, 1, 2]);
  browsers[0]!.say({ t: 'options', options: { bots: true, players: 5, level: 1 } });
  browsers[0]!.say({ t: 'start' });
  run(() => room.stage === 'match' && browsers[0]!.round!.state.tick > 200);
  const late = new Browser(room, 'f'.repeat(32), 9, 'Spóźniony');
  browsers.push(late);
  assert.deepEqual([late.me, late.place], [3, 0]);
  assert.equal(late.seat.look, late.looks[3], 'państwo zostaje w swoim kolorze');
  assert.deepEqual(browsers[0]!.nicks, ['', '', '', 'Spóźniony']);
  run(() => room.stage === 'over');
  for (const b of browsers) {
    assert.equal(print(b.campaign), print(browsers[0]!.campaign));
    assert.equal(b.drifts, 0);
  }
});

test('dla kogo nie ma miejsca, ten ogląda, a potem wchodzi za kogoś, kto wyszedł na dobre', () => {
  const { room, browsers, run, time } = start([0, 1, 2, 3, 4]);
  browsers[0]!.say({ t: 'options', options: { bots: true, players: 5, level: 1 } });
  browsers[0]!.say({ t: 'start' });
  run(() => room.stage === 'match');
  const extra = new Browser(room, 'e'.repeat(32), 9, 'Widz');
  browsers.push(extra);
  assert.deepEqual([extra.me, extra.place], [0, 1]);
  const { match } = extra;
  run(() => room.stage !== 'match');
  assert.ok(match && extra.round!.state.tick > 600, 'widzi cały mecz');
  run(() => room.stage === 'orders');
  assert.equal(print(extra.campaign), print(browsers[0]!.campaign));
  assert.equal(extra.drifts, 0);
  // Miejsce kogoś, komu zerwało połączenie, przez chwilę czeka na niego.
  browsers[2]!.drop();
  const left = time();
  run(() => extra.place === 0);
  assert.ok(time() - left > 40_000, `${time() - left}`);
  assert.equal(extra.me, 2);
  // Kto wrócił za późno, sam staje w kolejce.
  browsers[2]!.connect(true);
  assert.equal(browsers[2]!.place, 1);
  run(() => room.stage === 'over');
  assert.equal(print(extra.campaign), print(browsers[0]!.campaign));
  browsers[0]!.say({ t: 'lobby' });
  assert.deepEqual(browsers.map((b) => b.place), [0, 0, 0, 0, 0, 0]);
});

test('gdy wszyscy grający wyszli, gra dalej ten, kto oglądał', () => {
  const { room, browsers, run } = start([0, 1, 2, 3, 4]);
  browsers[0]!.say({ t: 'options', options: { bots: true, players: 5, level: 1 } });
  browsers[0]!.say({ t: 'start' });
  const extra = new Browser(room, 'e'.repeat(32), 9, 'Widz');
  run(() => room.stage === 'match');
  for (const b of browsers.splice(0)) b.drop();
  browsers.push(extra);
  assert.deepEqual([extra.place, extra.host], [0, 0]);
  run(() => room.stage === 'over');
});

test('skrócona paczka rozkazów mówi to samo co pełna', () => {
  const batch = [[[1, 0, 0], [0, 0, 0], [0, 2, -3]], [[1, 0, 0], [0, 0, 4], [0, 2, 0]], [[1, 0, 0], [0, 0, 0], [5, 0, 0]]];
  const sent = JSON.parse(JSON.stringify(squeeze(batch))) as Frames['orders'];
  assert.deepEqual(sent, [[[1], [], [0, 2, -3]], [0, [0, 0, 4], [0, 2]], [0, [], [5]]]);
  assert.deepEqual(unsqueeze(sent, 3), batch);
});

test('dwie osoby nie mają tego samego koloru', () => {
  const luck = { rng: 11 };
  for (let game = 0; game < 200; game++) {
    const taken: Look[] = [];
    const wishes = Array.from({ length: 16 }, (_, i): Look => (i % 3 ? randomOwn(() => nextRandom(luck)) : Math.floor(nextRandom(luck) * OWN)));
    for (const wish of wishes) taken.push(fitLook(wish, taken));
    const colors = taken.map((look) => (typeof look === 'number' ? GENERALS[look]! : look).uniform);
    assert.equal(new Set(colors).size, 16, colors.join(' '));
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(colorGap(colors[i]!, colors[j]!) >= 40, `${colors[i]} ${colors[j]}`);
  }
  assert.equal(freeGenerals([0, 1, 2]).length, OWN - 3);
});

test('nick zastępuje nazwisko generała, a dwa takie same dostają numer', () => {
  assert.equal(fitNick('Kuba', ['Ola']), 'Kuba');
  assert.equal(fitNick('kuba', ['Kuba', 'Ola']), 'kuba 2');
  assert.equal(fitNick('Kuba', ['Kuba', 'Kuba 2']), 'Kuba 3');
  assert.equal(fitNick('Dwanaście123', ['Dwanaście123']), 'Dwanaście1 2');
  assert.equal(fitNick('', ['']), '');
  const general = named(3, 'Kuba');
  assert.deepEqual([general.name, general.nameAcc, general.voice, general.uniform], ['Kuba', 'Kubę', GENERALS[3]!.name, GENERALS[3]!.uniform]);
  // Czyjś głos zostaje, nawet gdy generał był już własny.
  const own = randomOwn(() => 0.4);
  assert.equal(named(own, 'Ola').voice, own.voice);

  const seen: { nick: string }[][] = [];
  const room = new Room('ABC234', 0, () => 0.5);
  const first = room.join(0, 'Kuba', 'a'.repeat(32), (m) => void ('t' in m && m.t === 'room' && seen.push(m.guests)), false) as Seat;
  const second = room.join(1, 'Kuba', 'b'.repeat(32), () => {}, false) as Seat;
  assert.deepEqual(seen.at(-1)!.map((g) => g.nick), ['Kuba', 'Kuba 2']);
  room.receive(second, { t: 'nick', nick: 'Ola' });
  assert.deepEqual(seen.at(-1)!.map((g) => g.nick), ['Kuba', 'Ola']);
  // Po starcie nick już się nie zmienia, a boty go nie mają.
  room.receive(first, readClient(BOTS)!);
  room.receive(first, { t: 'start' });
  room.receive(second, { t: 'nick', nick: 'Zosia' });
  assert.deepEqual(seen.at(-1)!.map((g) => g.nick), ['Kuba', 'Ola']);
});

test('serwer odrzuca każdą dziwną wiadomość', () => {
  const own = randomOwn(() => 0.4);
  assert.ok(readClient({ t: 'hello', version: 1, look: own }));
  assert.ok(isCode('ABC234') && !isCode('abc234') && !isCode('ABC23') && !isCode('ABCI0O'));
  const evil = JSON.parse('{"t":"look","look":{"__proto__":{"name":"x"}}}') as unknown;
  for (const bad of [
    null, 1, 'start', [], {}, { t: 'x' }, { t: '__proto__' }, { t: 'constructor' }, evil,
    { t: 'hello', version: 1, look: 16 }, { t: 'hello', version: '1', look: 0 }, { t: 'hello', version: 1, look: 0, code: '../../x' }, { t: 'hello', version: 1, look: 0, key: 'x' },
    { t: 'nick', nick: '<b>' }, { t: 'nick', nick: '' }, { t: 'nick', nick: 'x'.repeat(13) }, { t: 'hello', version: 1, look: 0, nick: '<b>' },
    { t: 'look', look: { ...own, name: '<img src=x>' } }, { t: 'look', look: { ...own, uniform: 'red' } },
    { t: 'options', options: { players: 17, level: 1 } }, { t: 'options' }, { t: 'ping', at: '1' },
    { t: 'orders' }, { t: 'orders', orders: {} }, { t: 'orders', orders: [null] }, { t: 'orders', orders: [{ act: 'nuke', at: 1 }] },
    { t: 'orders', orders: [{ act: 'build', what: 'bomb', at: 1 }] }, { t: 'orders', orders: [{ act: 'build', what: 'fort', at: 1.5 }] },
    { t: 'orders', orders: [{ act: 'recruit', unit: 'soldier', n: 0, at: 1 }] }, { t: 'orders', orders: [{ act: 'recruit', unit: 'soldier', n: 1e9, at: 1 }] },
    { t: 'orders', orders: [{ act: 'march', from: 1, to: 2, soldiers: -1, tanks: 0 }] }, { t: 'plan' }, { t: 'plan', orders: [{ act: 'shell', from: 1 }] }, { t: 'orders', orders: [{ act: 'shell', from: 1, at: 1e6 }] }, { t: 'orders', orders: [{ act: 'spy' }] }, { t: 'orders', orders: [{ act: 'spy', player: 16 }] }, { t: 'orders', orders: [{ act: 'spy', player: '1' }] }, { t: 'orders', orders: Array(99).fill({ act: 'build', what: 'fort', at: 1 }) },
    { t: 'buy' }, { t: 'buy', buy: { what: 'tank' } }, { t: 'buy', buy: { what: 'soup' } }, { t: 'buy', buy: { what: 'soup', player: 16 } }, { t: 'buy', buy: { what: 'item' } },
  ]) assert.equal(readClient(bad), null, JSON.stringify(bad));
  // Nieznane pola nie przechodzą dalej.
  assert.deepEqual(readClient({ t: 'start', x: 1 }), { t: 'start' });
  assert.deepEqual(readClient({ t: 'buy', buy: { what: 'gear', price: 0 } }), { t: 'buy', buy: { what: 'gear' } });
  assert.deepEqual(readClient({ t: 'buy', buy: null }), { t: 'buy', buy: null });
  assert.deepEqual(checkOrders([{ act: 'build', what: 'fort', at: 4, price: 0 }, { act: 'march', from: 1, to: 2, soldiers: 3, tanks: 0, x: 1 }]), [{ act: 'build', what: 'fort', at: 4 }, { act: 'march', from: 1, to: 2, soldiers: 3, tanks: 0 }]);
  assert.deepEqual(checkOrders([{ act: 'shell', from: 1, at: 2, x: 1 }, { act: 'spy', player: 7, x: 1 }, { act: 'build', what: 'battery', at: 3 }]), [{ act: 'shell', from: 1, at: 2 }, { act: 'spy', player: 7 }, { act: 'build', what: 'battery', at: 3 }]);
  // Wymyślone rozkazy w minigrze też nic nie psują.
  const { room, browsers, run, time } = start([0]);
  browsers[0]!.say(BOTS);
  browsers[0]!.say({ t: 'start' });
  run(() => room.stage === 'match');
  for (const junk of [[], [NaN], ['x', 1], [1e99, 0, 0, 0, 0, 0, 0, 0], [5], [null, null], [-5, 1, 1, 1]]) room.order(browsers[0]!.seat as Seat, junk);
  const since = time();
  run(() => time() - since > 3000);
  assert.equal(room.stage, 'match');
});

test('pokój odrzuca złą długość i sprzeczne wykluczenia', () => {
  for (const extra of [{ rounds: 4 }, { rounds: 16, excluded: Array.from({ length: MINIGAMES.length - 15 }, (_, i) => i) }, { excluded: [2, 2] }, { excluded: [-1] }, { arcade: 1 }, { shopping: 60 }, { orders: 0 }, { bots: 1 }]) {
    assert.equal(readClient({ t: 'options', options: { players: 5, level: 1, ...extra } }), null);
  }
});

test('same minigry bez mapy, potem rewanż z tymi samymi ustawieniami', () => {
  const { room, browsers, run } = start([0, 1]);
  const host = browsers[0]!;
  browsers[1]!.say({ t: 'present' });
  assert.equal(room.seats[1]!.ready, true);
  host.say({ t: 'options', options: { bots: true, players: 5, level: 1, arcade: true, rounds: 5, excluded: [1, 2] } });
  assert.equal(room.seats[1]!.ready, false);
  host.say({ t: 'start' });
  run(() => room.stage === 'over');
  assert.equal(host.campaign!.round, 5);
  assert.equal(host.campaign!.bag.length, MINIGAMES.length - 2 - 5);
  assert.equal(host.campaign!.shops.length, 0);
  assert.equal(host.campaign!.history.length, 0);
  host.say({ t: 'lobby' });
  host.say({ t: 'start' });
  assert.equal(host.campaign!.settings.arcade, true);
  assert.equal(host.campaign!.round, 1);
});

test('bez botów gra tylu, ilu przyszło, a zacząć można od trzech osób', () => {
  const { room, browsers, run } = start([0, 3]);
  const host = browsers[0]!;
  const old = readClient({ t: 'options', options: { players: 8, level: 1 } });
  assert.ok(old?.t === 'options' && !old.options.bots, 'boty są domyślnie wyłączone, także w starym zapisie');
  host.say({ t: 'start' });
  assert.equal(room.stage, 'lobby', 'dwie osoby to za mało');
  browsers.push(new Browser(room, '2'.repeat(32), 5));
  host.say({ t: 'start' });
  assert.equal(room.stage, 'draw');
  assert.deepEqual(host.looks, [0, 3, 5]);
  // Kto przyjdzie później, ten ogląda, bo nie ma bota, za którego mógłby usiąść.
  const late = new Browser(room, '3'.repeat(32), 7);
  browsers.push(late);
  assert.equal(late.place, 1);
  run(() => room.stage === 'match');
  // Kto wyjdzie, tego zastępuje bot, więc reszta gra dalej.
  browsers[2]!.drop();
  run(() => room.stage === 'over');
  assert.equal(host.campaign!.history.length, 8);
  assert.equal(host.campaign!.players.length, 3);
  for (const b of [host, browsers[1]!]) assert.equal(print(b.campaign), print(host.campaign));
});

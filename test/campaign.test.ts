import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FITTING, LANDS, PROVINCE_NAMES } from '../src/campaign/data/map.ts';
import { ATLAS } from '../src/campaign/data/maps.ts';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';
import { isGold } from '../src/campaign/data/medals.ts';
import { CAMPAIGN, orderSeconds, payFor } from '../src/campaign/data/rules.ts';
import { EASY, HARD, type TaskKey } from '../src/campaign/data/tasks.ts';
import { armyText, describe, landText, orderText, powerText, taskText } from '../src/campaign/data/texts.ts';
import { MAP_LINES } from '../src/campaign/data/voices.ts';
import { botOrders, botPlans, createCampaignBot, finalOrders, remember } from '../src/campaign/sim/bots.ts';
import { aims, applyResult, armyOf, canRecruit, createCampaign, defenceOf, draftOf, fight, incomeOf, isCapital, landOf, legalOrders, medals, powerOf, powers, provincesOf, ranking, reach, resolve, sizes, unitsOf, upkeepFor, within } from '../src/campaign/sim/campaign.ts';
import { foggy, sees, wasWatched } from '../src/campaign/sim/fog.ts';
import { around, landOfMap, mapOf, mapsFor, seatsOf, shopsOf, sizeFor } from '../src/campaign/sim/map.ts';
import { randomResult } from '../src/campaign/sim/minigame.ts';
import { checkTasks } from '../src/campaign/sim/tasks.ts';
import type { CampaignEvent, CampaignState, Land, Order, Orders } from '../src/campaign/sim/types.ts';
import { Planner } from '../src/campaign/ui/planner.ts';

const EIGHT = Array.from({ length: 8 }, (_, id) => id);
/** Wynik, w którym gracz 0 jest pierwszy, 1 drugi i tak dalej. */
const IN_ORDER = { places: EIGHT.map((id) => id + 1) };

function play(seed: number, players = 8, each?: (state: CampaignState) => void): CampaignState {
  const state = createCampaign(players, seed);
  const luck = { rng: seed };
  const bots = state.players.map((p) => createCampaignBot(seed + p.id));
  while (state.phase !== 'over') {
    applyResult(state, randomResult(luck, bots.map(() => 1)));
    each?.(state);
    resolve(state, bots.map((bot, id) => botOrders(bot, state, id)));
    bots.forEach((bot, id) => remember(bot, state, id));
    each?.(state);
  }
  return state;
}

/** Kampania w fazie rozkazów. Wszyscy mają dość pieniędzy, a na niczyjej ziemi nikt nie stoi. */
function ready(): CampaignState {
  const state = createCampaign(8, 3);
  applyResult(state, IN_ORDER);
  for (const p of state.players) Object.assign(p, { money: 100, task: null });
  for (const land of state.land) if (land.owner < 0) land.soldiers = 0;
  return state;
}

type Battle = Extract<CampaignEvent, { type: 'battle' }>;
const battles = (state: CampaignState): Battle[] => state.events.filter((e) => e.type === 'battle');
const put = (state: CampaignState, id: number, change: Partial<Land>) => Object.assign(state.land[id]!, change);
/** Wysyła rozkazy jednego gracza, a reszta siedzi cicho. */
const only = (player: number, ...orders: Order[]): Orders[] => EIGHT.map((id) => (id === player ? orders : []));
const march = (from: number, to: number, soldiers: number, tanks = 0): Order => ({ act: 'march', from, to, soldiers, tanks });

/** Prowincja gracza, nie stolica, i sąsiad, który nie jest ani stolicą, ani sklepem. Sąsiad robi się niczyj i pusty. */
function border(state: CampaignState, player: number): { from: number; to: number } {
  for (const from of landOf(state, player).filter((id) => !isCapital(state, id))) {
    const to = provincesOf(state)[from]!.next.find((id) => state.land[id]!.owner !== player && !isCapital(state, id) && !state.shops.includes(id));
    if (to === undefined) continue;
    put(state, to, { owner: -1, soldiers: 0 });
    return { from, to };
  }
  throw new Error('gracz nie ma granicy');
}

/** Każda mapa z gry, a co kilka także jej odbicia. */
const EVERY = ATLAS.flatMap((maps, size) => maps.map((_, i) => mapsFor(size).first + i * 4 + (i % 4)));

test('mapa: każda prowincja jest w jednym kawałku, bez dziur, ma nazwę i sąsiadów w obie strony', () => {
  // Małych map jest dużo, a dużych tyle, żeby w jeden wieczór się nie powtórzyły.
  ATLAS.forEach((maps, size) => assert.ok(maps.length >= (size ? 6 : 60) && new Set(maps.map(([seed]) => seed)).size === maps.length, `wielkość ${size}: ${maps.length}`));
  for (const id of EVERY) {
    const { provinces } = mapOf(id);
    const LAND = landOfMap(id);
    assert.equal(provinces.length, LAND.provinces);
    assert.ok(provinces.every((p) => p.key in PROVINCE_NAMES) && new Set(provinces.map((p) => p.key)).size === LAND.provinces, `mapa ${id}`);
    const cells = provinces.flatMap((p) => p.cells.map(({ c, r }) => `${c},${r}`));
    assert.ok(cells.length === LAND.cells && new Set(cells).size === LAND.cells);
    for (const p of provinces) {
      assert.ok(p.next.length >= 2, `mapa ${id}, ${p.key}`);
      for (const n of p.next) assert.ok(provinces[n]!.next.includes(p.id));
      assert.ok(p.cells.length >= LAND.least && p.cells.length <= LAND.most);
      const mine = new Set(p.cells.map(({ c, r }) => `${c},${r}`));
      const reached = new Set([`${p.cells[0]!.c},${p.cells[0]!.r}`]);
      for (const key of reached) for (const n of around(...(key.split(',').map(Number) as [number, number]))) if (mine.has(`${n.c},${n.r}`)) reached.add(`${n.c},${n.r}`);
      assert.equal(reached.size, mine.size, `mapa ${id}, ${p.key} w kawałkach`);
      for (const { c, r } of p.cells) {
        assert.ok(c >= 0 && r >= 0 && c < LAND.cols && r < LAND.rows);
        for (const n of around(c, r)) assert.ok(mine.has(`${n.c},${n.r}`) || !around(n.c, n.r).every((o) => mine.has(`${o.c},${o.r}`)), `mapa ${id}, ${p.key} ma dziurę`);
      }
    }
    const seen = new Set([0]);
    for (const n of seen) for (const next of provinces[n]!.next) seen.add(next);
    assert.equal(seen.size, LAND.provinces, `mapa ${id} jest w kawałkach`);
  }
  const names = Object.values(PROVINCE_NAMES);
  assert.ok(new Set(names).size === names.length && names.length >= Math.max(...LANDS.map((l) => l.provinces)));
});

test('mosty łączą brzegi przez jedno pole wody, a kajak pływa po wodzie', () => {
  let bridges = 0;
  for (const id of EVERY) {
    const map = mapOf(id);
    const owner = new Map(map.provinces.flatMap((p) => p.cells.map(({ c, r }) => [`${c},${r}`, p] as const)));
    assert.ok(!owner.has(`${map.kayak.c},${map.kayak.r}`));
    for (const { from, to } of map.bridges) {
      bridges++;
      const [a, b] = [owner.get(`${from.c},${from.r}`)!, owner.get(`${to.c},${to.r}`)!];
      assert.ok(a.next.includes(b.id) && a !== b);
      const shared = around(from.c, from.r).filter((n) => around(to.c, to.r).some((o) => o.c === n.c && o.r === n.r));
      assert.ok(shared.length === 1 && !owner.has(`${shared[0]!.c},${shared[0]!.r}`), `mapa ${id}`);
    }
  }
  assert.ok(bridges > 0);
});

test('odbita i obrócona mapa to ta sama mapa: te same granice, stolice i sklepy, ale inne miejsca', () => {
  for (const size of [0, 1, 2]) {
    const { first, count } = mapsFor(size);
    const sides = [0, 1, 2, 3].map((side) => mapOf(first + count - 4 + side));
    for (const side of sides) assert.deepEqual(side.provinces.map((p) => p.next), sides[0]!.provinces.map((p) => p.next));
    assert.equal(new Set(sides.map((side) => JSON.stringify(side.provinces.map((p) => p.cells)))).size, 4);
  }
});

test('nazwy pasują do miejsca: północ na północy, zachód na zachodzie, Górna Grochówka nad Dolną', () => {
  for (const id of EVERY) {
    const { provinces } = mapOf(id);
    const mean = (key: string, by: 'c' | 'r') => {
      const { cells } = provinces.find((p) => p.key === key)!;
      return cells.reduce((sum, cell) => sum + cell[by], 0) / cells.length;
    };
    assert.ok(provinces.every((p) => mean(p.key, 'r') >= mean(FITTING.north, 'r') - 1e-9), `mapa ${id}`);
    assert.ok(mean(FITTING.west, 'c') < landOfMap(id).cols / 3, `mapa ${id}`);
    assert.ok(mean(FITTING.upper, 'r') < mean(FITTING.lower, 'r'), `mapa ${id}`);
  }
});

test('stolice nie stykają się ze sobą, każda ma dokąd wyjść, a sklepy stoją osobno', () => {
  for (const id of EVERY) {
    const { provinces } = mapOf(id);
    const [least, most] = landOfMap(id).players;
    for (let n = least; n <= most; n++) {
      const seats = seatsOf(id, n);
      const shops = shopsOf(id, n);
      assert.ok(new Set([...seats, ...shops]).size === n + 3 && [...seats, ...shops].every((p) => provinces[p]), `mapa ${id}, ${n} graczy`);
      for (const seat of seats) {
        assert.ok(provinces[seat]!.next.length >= 3);
        for (const other of seats) assert.ok(!provinces[seat]!.next.includes(other), `mapa ${id}, ${n} graczy`);
      }
      for (const shop of shops) for (const other of shops) assert.ok(!provinces[shop]!.next.includes(other));
    }
  }
});

test('każda wojna losuje mapę: do ośmiu osób małą, a przy większej grupie większą', () => {
  for (const [players, size] of [[5, 0], [8, 0], [9, 1], [12, 1], [13, 2], [16, 2]] as const) {
    assert.equal(sizeFor(players), size);
    const { first, count } = mapsFor(size);
    const drawn = Array.from({ length: 300 }, (_, i) => createCampaign(players, i * 7919 + 1).map);
    assert.ok(drawn.every((id) => id >= first && id < first + count) && new Set(drawn).size > Math.min(120, count * 0.6), `${players} osób: ${new Set(drawn).size} z ${count}`);
  }
  assert.equal(createCampaign(5, 77).map, createCampaign(8, 77).map);
  assert.equal(createCampaign(6, 77, 9).map, 9);
});

test('wojna w dwanaście i w szesnaście osób dochodzi do końca', () => {
  for (const players of [12, 16]) {
    const state = play(players, players);
    assert.equal(ranking(state).length, players);
    assert.ok(powers(state).every((power) => Number.isFinite(power) && power > 0));
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  }
});

test('obrona to ziemia, wojsko i mur', () => {
  assert.equal(defenceOf({ soldiers: 2, tanks: 1, fort: true }), CAMPAIGN.ground + 2 + CAMPAIGN.units.tank.defence + CAMPAIGN.fort);
});

test('to samo ziarno daje dokładnie tę samą kampanię', () => {
  assert.deepEqual(play(42), play(42));
  assert.notDeepEqual(play(42).history, play(43).history);
});

test('stan przeżywa zapis do JSON w środku kampanii', () => {
  const state = createCampaign(8, 9);
  applyResult(state, IN_ORDER);
  const copy = JSON.parse(JSON.stringify(state)) as CampaignState;
  assert.deepEqual(copy, state);
  const orders = EIGHT.map((id) => botOrders(createCampaignBot(id), state, id));
  resolve(state, orders);
  resolve(copy, JSON.parse(JSON.stringify(orders)) as Orders[]);
  assert.deepEqual(copy, state);
});

test('wojna trwa 8 rund, nikt nie traci stolicy i nikt nie odpada', () => {
  for (let players = CAMPAIGN.minPlayers; players <= CAMPAIGN.maxPlayers; players++) {
    for (let seed = 1; seed <= 20; seed++) {
      const end = play(seed, players, (state) => {
        for (const p of state.players) {
          assert.equal(state.land[p.capital]!.owner, p.id);
          assert.ok(p.money >= 0);
          if (state.phase === 'orders') {
            assert.ok(p.income.total >= CAMPAIGN.leastIncome && p.money >= CAMPAIGN.leastIncome);
            assert.ok(canRecruit(state, draftOf(state, p.id, []), p.capital));
          }
        }
        for (const [id, land] of state.land.entries()) {
          assert.ok(Number.isInteger(land.soldiers) && land.soldiers >= 0 && Number.isInteger(land.tanks) && land.tanks >= 0);
          if (state.shops.includes(id)) assert.equal(land.building, null);
          if (isCapital(state, id)) assert.equal(land.fort, false);
        }
      });
      assert.equal(end.history.length, CAMPAIGN.rounds);
      assert.equal(ranking(end).length, players);
    }
  }
});

test('na starcie każdy ma tyle samo ziemi w jednym kawałku, wojska i pieniędzy, a sklepy są niczyje', () => {
  for (const [i, id] of EVERY.entries()) {
    const [least, most] = landOfMap(id).players;
    const players = least + (i % (most - least + 1));
    const state = createCampaign(players, 7, id);
    assert.deepEqual(sizes(state), Array(players).fill(CAMPAIGN.start.land), `mapa ${id}`);
    for (const p of state.players) {
      const mine = landOf(state, p.id);
      assert.equal(armyOf(state, p.id), CAMPAIGN.start.capital + (CAMPAIGN.start.land - 1) * CAMPAIGN.start.province);
      assert.deepEqual(reach(state, { player: p.id, land: state.land }, p.capital).filter((at) => mine.includes(at)), mine.filter((at) => at !== p.capital));
      assert.ok(p.money === CAMPAIGN.start.money && p.task && EASY.includes(p.task.key as (typeof EASY)[number]));
    }
    assert.ok(state.shops.every((at) => state.land[at]!.owner < 0));
  }
});

test('dochód: lepsze miejsce płaci więcej, fabryki dokładają, duża armia kosztuje, ale zawsze coś zostaje', () => {
  for (let n = CAMPAIGN.minPlayers; n <= CAMPAIGN.maxPlayers; n++) {
    const pay = Array.from({ length: n }, (_, i) => payFor(i + 1, n));
    assert.deepEqual(pay, [...pay].sort((a, b) => b - a));
    assert.ok(pay[0]! > pay[n - 1]! && pay[n - 1]! > 0);
  }
  const { free, per } = CAMPAIGN.upkeep;
  assert.deepEqual([0, free, free + 1, free + per, free + per + 1].map(upkeepFor), [0, 0, 1, 1, 2]);
  const state = createCampaign(8, 3);
  const plain = incomeOf(state, 0, 1).total;
  const [home, other] = landOf(state, 0) as [number, number];
  put(state, home, { building: 'factory' });
  assert.equal(incomeOf(state, 0, 1).total, plain + CAMPAIGN.factoryPay);
  put(state, other, { soldiers: 500 });
  assert.equal(incomeOf(state, 0, 1).total, CAMPAIGN.leastIncome);
});

test('koszary co rundę dają ludzi za darmo i w nich też staje pobór', () => {
  const state = createCampaign(8, 3);
  const at = landOf(state, 0).find((id) => !isCapital(state, id))!;
  assert.ok(!canRecruit(state, draftOf(state, 0, []), at));
  put(state, at, { building: 'barracks', soldiers: 1 });
  applyResult(state, IN_ORDER);
  assert.equal(state.land[at]!.soldiers, 1 + CAMPAIGN.barracksGive);
  assert.ok(canRecruit(state, draftOf(state, 0, []), at));
});

test('zły wynik minigry jest odrzucany', () => {
  for (const places of [[1, 2, 3], [0, 1, 2, 3, 4, 5, 6, 7], [1.5, 2, 3, 4, 5, 6, 7, 8], [9, 1, 2, 3, 4, 5, 6, 7]]) {
    assert.throws(() => applyResult(createCampaign(8, 1), { places }));
  }
});

test('bitwa: wygrywa większa siła, remis dla obrońcy, a zwycięzca płaci połową siły przegranego', () => {
  const { ground, fort } = CAMPAIGN;
  const men = (soldiers: number, tanks = 0) => ({ soldiers, tanks });
  // Sama ziemia też się broni, więc na pustą trzeba pójść z kimś.
  assert.deepEqual(fight(men(ground), men(0)), { attack: ground, defence: ground, won: false, left: men(0) });
  assert.deepEqual(fight(men(6), men(3)), { attack: 6, defence: 3 + ground, won: true, left: men(3) });
  assert.equal(fight(men(6), { ...men(3), fort: true }).won, 6 > 3 + ground + fort);
  assert.deepEqual(fight(men(4), men(6)), { attack: 4, defence: 6 + ground, won: false, left: men(4) });
  // Czołg wytrzymuje, dopóki straty są mniejsze niż on sam, a pierwsi giną żołnierze.
  assert.deepEqual(fight(men(2, 1), men(1)), { attack: 6, defence: 1 + ground, won: true, left: men(0, 1) });
  for (let a = 1; a < 12; a++) for (let t = 0; t < 3; t++) for (let d = 0; d < 12; d++) {
    const { won, left } = fight(men(a, t), men(d));
    assert.ok(!won || unitsOf(left) > 0, 'na zdobytej ziemi ktoś zostaje');
  }
});

test('zdobyta prowincja zmienia właściciela, budynek przechodzi, a mur pada', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  put(state, from, { soldiers: 20 });
  put(state, to, { owner: 5, soldiers: 2, building: 'factory', fort: true });
  resolve(state, only(0, march(from, to, 20)));
  assert.deepEqual(state.land[to], { owner: 0, soldiers: 20 - Math.ceil((2 + CAMPAIGN.ground + CAMPAIGN.fort) / 2), tanks: 0, building: 'factory', fort: false, lit: 0 });
  assert.equal(state.land[from]!.soldiers, 0);
  const [one, five] = [state.players[0]!.service, state.players[5]!.service];
  assert.deepEqual([one.battles, one.taken, one.forts, five.given, five.dead], [1, 1, 1, 1, 2]);
  assert.equal(battles(state)[0]!.building, 'factory');
});

test('nieudany atak zabiera całe wysłane wojsko, a obrońcy daje punkt', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  put(state, from, { soldiers: 5 });
  put(state, to, { owner: 5, soldiers: 4 });
  resolve(state, only(0, march(from, to, 5)));
  assert.deepEqual([state.land[to]!.owner, state.land[to]!.soldiers, state.land[from]!.soldiers], [5, 1, 0]);
  assert.deepEqual([state.players[0]!.service.battles, state.players[5]!.service.battles], [0, 1]);
});

test('wszyscy ruszają naraz: kto wysłał wojsko z domu, ten zostawia dom bez obrony', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  put(state, from, { soldiers: 8 });
  put(state, to, { owner: 5, soldiers: 8 });
  // Zamiana miejsc: obaj wychodzą, obaj wchodzą na pustą ziemię.
  resolve(state, EIGHT.map((id) => (id === 0 ? [march(from, to, 8)] : id === 5 ? [march(to, from, 8)] : [])));
  assert.deepEqual([state.land[to]!.owner, state.land[from]!.owner], [0, 5]);
});

test('posiłki dochodzą przed bitwą, a dwa oddziały na to samo miejsce biją się razem', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  const other = landOf(state, 0).find((id) => id !== from)!;
  put(state, from, { soldiers: 4 });
  put(state, other, { soldiers: 4 });
  put(state, to, { owner: 5, soldiers: 4 });
  const orders = [march(other, from, 4), march(from, to, 4)];
  const copy = structuredClone(state);
  // Najpierw przerzut, potem atak: ci z przerzutu w tej rundzie już nie atakują.
  resolve(state, only(0, ...orders));
  assert.deepEqual([state.land[from]!.soldiers, state.land[to]!.owner], [4, 5]);
  const touching = provincesOf(copy)[to]!.next.find((id) => id !== from && !isCapital(copy, id))!;
  put(copy, touching, { owner: 0, soldiers: 4 });
  resolve(copy, only(0, march(from, to, 4), march(touching, to, 4)));
  assert.equal(battles(copy).length, 1);
  assert.deepEqual([battles(copy)[0]!.attack, copy.land[to]!.owner], [8, 0]);
});

test('zwycięzca minigry bije się ostatni, więc sporna prowincja zostaje jego', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  const near = provincesOf(state)[to]!.next.find((id) => id !== from && !isCapital(state, id))!;
  put(state, from, { soldiers: 9 });
  put(state, near, { owner: 7, soldiers: 9 });
  resolve(state, EIGHT.map((id) => (id === 0 ? [march(from, to, 9)] : id === 7 ? [march(near, to, 9)] : [])));
  assert.deepEqual(battles(state).map((e) => e.player), [7, 0]);
  assert.equal(state.land[to]!.owner, 0);
  // Świeżo zdobyta ziemia nie broni się sama.
  assert.deepEqual(battles(state).map((e) => e.defence), [CAMPAIGN.ground, 8]);
});

test('rozkazy z sieci są sprawdzane: cudza ziemia, stolice, brak pieniędzy i śmieci odpadają', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  const home = state.players[0]!.capital;
  const enemy = state.players[1]!.capital;
  state.players[0]!.money = CAMPAIGN.build.factory + 1;
  put(state, from, { soldiers: 3 });
  const bad: Order[] = [
    { act: 'build', what: 'factory', at: enemy }, { act: 'build', what: 'factory', at: 999 }, { act: 'build', what: 'fort', at: home },
    { act: 'recruit', unit: 'soldier', n: 0, at: home }, { act: 'recruit', unit: 'soldier', n: 1.5, at: home }, { act: 'recruit', unit: 'tank', n: 50, at: home }, { act: 'recruit', unit: 'soldier', n: 1, at: enemy },
    { act: 'shell', from, at: to }, { act: 'shell', from: 999, at: to }, { act: 'spy', player: 0 }, { act: 'spy', player: 8 }, { act: 'spy', player: -1 }, { act: 'spy', player: 0.5 },
    march(from, to, 4), march(from, to, 0), march(from, to, -1), march(from, enemy, 1), march(enemy, to, 1), march(from, from, 1), march(from, 999, 1),
  ];
  for (const order of bad) assert.deepEqual(legalOrders(state, 0, [order]), [], JSON.stringify(order));
  // Druga fabryka jest droższa, a na pierwszą poszły wszystkie pieniądze.
  const [one, two] = landOf(state, 0) as [number, number];
  assert.equal(legalOrders(state, 0, [{ act: 'build', what: 'factory', at: one }, { act: 'build', what: 'factory', at: two }]).length, 1);
  const cheap: Order[] = Array.from({ length: 9 }, () => ({ act: 'recruit', unit: 'soldier', n: 1, at: home }));
  assert.equal(legalOrders(state, 0, cheap).length, CAMPAIGN.orders);
});

/** Bateria gracza 0 i cudza prowincja w jej zasięgu. */
function battery(state: CampaignState): { from: number; to: number } {
  const { from, to } = border(state, 0);
  put(state, from, { building: 'battery', soldiers: 10 });
  put(state, to, { owner: 5, soldiers: 4, tanks: 1, fort: true });
  return { from, to };
}

test('ostrzał: najpierw pada mur, bez muru giną żołnierze, a czołgom nic nie jest', () => {
  const state = ready();
  const { from, to } = battery(state);
  const shot: Order = { act: 'shell', from, at: to };
  assert.equal(draftOf(state, 0, [shot]).money, state.players[0]!.money - CAMPAIGN.shell.price);
  assert.deepEqual(legalOrders(state, 0, [shot, shot]), [shot], 'bateria strzela raz na rundę');
  const copy = structuredClone(state);
  resolve(state, only(0, shot));
  assert.deepEqual([state.land[to]!.fort, state.land[to]!.soldiers, state.land[to]!.tanks], [false, 4, 1]);
  put(copy, to, { fort: false });
  resolve(copy, only(0, shot));
  assert.deepEqual([copy.land[to]!.soldiers, copy.land[to]!.tanks, copy.players[5]!.service.dead], [4 - CAMPAIGN.shell.kills, 1, CAMPAIGN.shell.kills]);
});

test('ostrzał spada przed bitwą, ale po wymarszu, a panel od razu to liczy', () => {
  const state = ready();
  const { from, to } = battery(state);
  put(state, to, { soldiers: 1, tanks: 0 });
  const plan = new Planner(state, 0);
  plan.click(to);
  assert.equal(plan.odds()!.defence, CAMPAIGN.ground + CAMPAIGN.fort + 1);
  plan.cancel();
  plan.click(from);
  assert.ok(plan.armed(from));
  plan.aim();
  assert.ok(plan.targets().includes(to) && plan.click(to) && plan.desk.kind === 'shell');
  assert.ok(plan.confirm() && !plan.armed(from));
  plan.click(to);
  assert.equal(plan.odds()!.defence, CAMPAIGN.ground + 1);
  plan.confirm();
  assert.deepEqual(legalOrders(state, 0, plan.orders), plan.orders);
  resolve(state, only(0, ...plan.orders));
  assert.equal(battles(state)[0]!.defence, CAMPAIGN.ground + 1);
  // Kto zdążył wymaszerować, tego ostrzał nie dosięgnie.
  const other = ready();
  const at = battery(other);
  put(other, at.to, { soldiers: 6, tanks: 0, fort: false });
  const away = provincesOf(other)[at.to]!.next.find((id) => id !== at.from && !isCapital(other, id))!;
  put(other, away, { owner: 5, soldiers: 0, fort: false });
  resolve(other, EIGHT.map((id) => (id === 0 ? [{ act: 'shell', from: at.from, at: at.to } as const] : id === 5 ? [march(at.to, away, 6)] : [])));
  assert.deepEqual([other.land[away]!.soldiers, other.land[at.to]!.soldiers], [6, 0]);
});

test('bateria strzela dopiero rundę po budowie, najwyżej dwie prowincje dalej i nigdy we własne', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  assert.equal(legalOrders(state, 0, [{ act: 'build', what: 'battery', at: from }, { act: 'shell', from, at: to }]).length, 1);
  put(state, from, { building: 'battery' });
  const found = aims(state, draftOf(state, 0, []), from);
  assert.deepEqual(found, within(state, from, CAMPAIGN.shell.range).filter((id) => state.land[id]!.owner !== 0));
  for (const id of found) assert.ok(provincesOf(state)[from]!.next.includes(id) || provincesOf(state)[from]!.next.some((n) => provincesOf(state)[n]!.next.includes(id)));
});

test('mgła: widać swoje, sąsiadów, zasięg baterii i miejsce, z którego strzelano, a po wojnie wszystko', () => {
  const state = ready();
  const near = (id: number) => state.land[id]!.owner === 0 || provincesOf(state)[id]!.next.some((n) => state.land[n]!.owner === 0);
  assert.deepEqual(sees(state, 0), state.land.map((_, id) => near(id)));
  const { from } = battery(state);
  for (const id of within(state, from, 2)) assert.ok(sees(state, 0)[id]);
  // Każdy wie, skąd strzelano, jeszcze przez dwie rundy.
  const far = EIGHT.find((id) => !sees(state, id)[from])!;
  resolve(state, only(0, { act: 'shell', from, at: aims(state, draftOf(state, 0, []), from)[0]! }));
  for (let i = 0; i < CAMPAIGN.shell.seen; i++) {
    applyResult(state, IN_ORDER);
    assert.ok(sees(state, far)[from]);
    resolve(state, []);
  }
  applyResult(state, IN_ORDER);
  assert.ok(!sees(state, far)[from]);
  assert.ok(sees({ ...state, phase: 'over' }, far).every(Boolean));
});

test('szpieg siedzi dwie rundy, widzi całe państwo, a podglądany dowiaduje się po pierwszej', () => {
  const state = ready();
  const far = EIGHT.find((id) => landOf(state, id).some((at) => !sees(state, 0)[at]))!;
  const spy: Order = { act: 'spy', player: far };
  assert.deepEqual(legalOrders(state, 0, [spy, { act: 'spy', player: far === 1 ? 2 : 1 }]), [spy], 'jeden szpieg na rundę');
  resolve(state, only(0, spy));
  const views: boolean[][] = [];
  for (let i = 0; i < CAMPAIGN.spy.lasts + 1; i++) {
    applyResult(state, IN_ORDER);
    views.push([landOf(state, far).every((at) => sees(state, 0)[at]), wasWatched(state, far), wasWatched(state, 0)]);
    resolve(state, []);
  }
  assert.deepEqual(views, [[true, false, false], [true, true, false], [false, false, false]]);
  assert.equal(state.players[0]!.spy, null);
});

test('bot nie zagląda pod mgłę', () => {
  const state = ready();
  const hidden = structuredClone(state);
  const seen = sees(state, 2);
  hidden.land.forEach((land, id) => seen[id] || Object.assign(land, { soldiers: 30, tanks: 5, fort: true, building: 'factory' }));
  assert.ok(seen.includes(false));
  assert.deepEqual(foggy(hidden, 2).land, foggy(state, 2).land);
  assert.deepEqual(botOrders(createCampaignBot(5), hidden, 2), botOrders(createCampaignBot(5), state, 2));
});

test('rozkazy ludzi są święte, a bot bez szpiega zostaje przy swoim planie', () => {
  const state = ready();
  const bots = EIGHT.map((id) => createCampaignBot(id + 40));
  const plans = botPlans(bots, state);
  const mine: Orders = [{ act: 'recruit', unit: 'soldier', n: 1, at: state.players[3]!.capital }];
  const given = EIGHT.map((id) => (id === 3 ? mine : null));
  const final = finalOrders(bots, state, plans, given);
  assert.deepEqual(final, plans.map((plan, id) => (id === 3 ? mine : plan)));
  for (const id of EIGHT) assert.deepEqual(legalOrders(state, id, final[id]!), final[id]);
});

test('zadania: wykonane płaci i daje potęgę, a po trzech rundach przychodzi nowe', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  put(state, from, { soldiers: 9 });
  state.players[0]!.task = { key: 'take', n: 0, since: 1, kept: 0 };
  state.players[1]!.task = { key: 'build', n: 0, since: 1, kept: 0 };
  resolve(state, only(0, march(from, to, 9)));
  assert.equal(state.players[0]!.money, 100 + CAMPAIGN.task.pay);
  assert.deepEqual([powerOf(state, 0).tasks, powerOf(state, 1).tasks], [CAMPAIGN.power.task, 0]);
  assert.ok(state.players[0]!.task && state.players[0]!.task.since === 2);
  for (let i = 0; i < CAMPAIGN.task.lasts - 1; i++) {
    assert.equal(state.players[1]!.task!.since, 1);
    applyResult(state, IN_ORDER);
    resolve(state, []);
  }
  assert.ok(state.players[1]!.task!.since > 1);
});

test('każde zadanie da się wykonać', () => {
  const base = ready();
  const { from, to } = border(base, 0);
  const tried: Record<TaskKey, (state: CampaignState) => Orders[]> = {
    factory: (s) => (put(s, to, { owner: 5, building: 'factory' }), only(0, march(from, to, 9))),
    outnumbered: (s) => (put(s, from, { soldiers: 0, tanks: 3 }), put(s, to, { owner: 5, soldiers: 4 }), only(0, march(from, to, 0, 3))),
    hold: (s) => ((s.players[0]!.task!.kept = 1), []),
    leader: (s) => (put(s, to, { owner: 5, soldiers: 1 }), (s.players[5]!.service.battles = 50), only(0, march(from, to, 9))),
    army: (s) => (put(s, from, { soldiers: 99 }), []),
    coast: (s) => (s.land.forEach((l, id) => isCapital(s, id) || (l.owner = 0)), []),
    rival: (s) => (put(s, to, { owner: 5 }), only(0, march(from, to, 9))),
    tanks: (s) => only(0, { act: 'recruit', unit: 'tank', n: 5, at: s.players[0]!.capital }),
    take: () => only(0, march(from, to, 9)),
    build: () => only(0, { act: 'build', what: 'fort', at: landOf(base, 0).find((id) => !isCapital(base, id))! }),
    muster: (s) => only(0, { act: 'recruit', unit: 'soldier', n: 9, at: s.players[0]!.capital }),
    upper: () => [],
  };
  for (const key of [...EASY, ...HARD]) {
    const state = structuredClone(base);
    put(state, from, { soldiers: 9 });
    state.players[0]!.task = { key, n: key === 'rival' ? 5 : key === 'muster' ? 14 : 2, since: 1, kept: 0 };
    resolve(state, tried[key](state));
    assert.ok(state.events.some((e) => e.type === 'task' && e.player === 0 && e.task.key === key), key);
  }
  const idle = structuredClone(base);
  idle.players[0]!.task = { key: 'take', n: 0, since: 1, kept: 0 };
  checkTasks(idle, powers(idle));
  assert.equal(idle.players[0]!.service.tasks, 0);
});

test('panel rozkazów układa tylko to, co przyjmie symulacja, a skreślony rozkaz zabiera te, które od niego zależą', () => {
  const state = ready();
  const { from, to } = border(state, 0);
  put(state, from, { soldiers: 6 });
  const plan = new Planner(state, 0);
  assert.ok(plan.targets().every((id) => state.land[id]!.owner === 0));
  // Klik w cudzą prowincję od razu proponuje atak wszystkimi, którzy mają najbliżej.
  assert.ok(plan.click(to));
  assert.ok(plan.desk.kind === 'march' && plan.desk.to === to && plan.odds()!.won);
  plan.step('soldier', -100);
  assert.ok(plan.desk.kind === 'march' && unitsOf(plan.desk.army) > 0);
  assert.ok(plan.cancel() && !plan.cancel());
  // Pobór do stolicy, a potem rekruci idą dalej tym samym rozkazem.
  const home = state.players[0]!.capital;
  plan.click(home);
  plan.recruit('soldier');
  assert.ok(plan.confirm() && plan.draft.money === 0);
  plan.click(home);
  plan.move();
  plan.click(landOf(state, 0).find((id) => id !== home)!);
  assert.ok(plan.confirm());
  assert.deepEqual(legalOrders(state, 0, plan.orders), plan.orders);
  assert.equal(plan.orders.length, 2);
  plan.drop(0);
  assert.equal(plan.orders.length, 0, 'bez rekrutów nie ma kogo wysłać');
  // Po trzech rozkazach nie da się dodać następnego.
  for (let i = 0; i < 5; i++) {
    plan.click(home);
    plan.recruit('soldier');
    plan.step('soldier', -99);
    plan.confirm();
  }
  assert.ok(plan.full && plan.orders.length === CAMPAIGN.orders && !plan.click(to));
});

test('przy równej potędze wyżej jest ten, komu lepiej poszła ostatnia minigra', () => {
  const state = ready();
  state.players[0]!.service.firsts = 0;
  assert.deepEqual(ranking(state).map((row) => row.player), EIGHT);
  state.places = [1, 1, 3, 4, 5, 6, 7, 8];
  assert.deepEqual(ranking(state).slice(0, 3).map((row) => row.place), [1, 1, 3]);
});

test('symulacja kampanii nie używa losowości ani funkcji zależnych od przeglądarki', () => {
  const dir = new URL('../src/campaign/sim/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt)\b|\bDate\b|performance|\*\*/, file);
  }
});

test('kwestie na mapie są krótkie i nie powtarzają się', () => {
  const lines = Object.values(MAP_LINES).flat();
  assert.deepEqual(lines.filter((line) => line.length > 44), []);
  assert.equal(new Set(lines).size, lines.length);
});

test('liczebniki odmieniają się po polsku, a w opisach nie ma dziur', () => {
  assert.deepEqual([1, 3, 12, 22, 25].map(landText), ['1 prowincja', '3 prowincje', '12 prowincji', '22 prowincje', '25 prowincji']);
  assert.deepEqual([1, 2, 5].map(powerText), ['1 punkt', '2 punkty', '5 punktów']);
  assert.equal(armyText({ soldiers: 3, tanks: 1 }), '3 żołnierze i 1 czołg');
  const names = { player: (id: number) => `Gracz ${id}`, victim: (id: number) => `Gracza ${id}`, place: (id: number) => `Prowincja ${id}` };
  const texts: string[] = [];
  play(11, 8, (state) => {
    for (const p of state.players) if (p.task) texts.push(taskText(p.task, names.victim));
    texts.push(...state.events.filter((e) => e.type === 'battle' || e.type === 'task' || e.type === 'shell').map((e) => describe(e, names)));
  });
  const orders: Order[] = [{ act: 'build', what: 'fort', at: 1 }, { act: 'recruit', unit: 'tank', n: 2, at: 1 }, march(1, 2, 3, 1), { act: 'build', what: 'battery', at: 1 }, { act: 'shell', from: 1, at: 2 }, { act: 'spy', player: 2 }];
  texts.push(...orders.flatMap((o) => [true, false].map((own) => orderText(o, names, () => own))));
  assert.ok(texts.length > 100, String(texts.length));
  for (const text of texts) assert.ok(text.length > 5 && !/undefined|NaN|null|  /.test(text), text);
});

test('na pierwsze rozkazy jest pół minuty więcej', () => {
  const { settings } = createCampaign(8, 1);
  assert.equal(orderSeconds(settings, 1), orderSeconds(settings, 2) + CAMPAIGN.firstOrderExtra);
});

test('minigry wypadają jak z worka: każda tyle samo razy, najwyżej dwa razy z rzędu', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const state = createCampaign(8, seed);
    const drawn = [state.minigame];
    const luck = { rng: seed };
    while (state.phase !== 'over') {
      applyResult(state, randomResult(luck, state.players.map(() => 1)));
      resolve(state, []);
      if (state.phase === 'minigame') drawn.push(state.minigame);
    }
    assert.equal(drawn.length, CAMPAIGN.rounds);
    const whole = Math.floor(CAMPAIGN.rounds / MINIGAMES.length);
    for (const id of MINIGAMES.keys()) assert.ok(Math.abs(drawn.filter((d) => d === id).length - whole) <= 1, `minigra ${id}: ${drawn}`);
    drawn.forEach((id, i) => assert.ok(i < 2 || id !== drawn[i - 1] || id !== drawn[i - 2], String(drawn)));
  }
});

test('kto się poddał, jest ostatni', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { places } = randomResult({ rng: seed }, [0, 1, 1, 1, 1]);
    assert.equal(places[0], 5);
    assert.deepEqual([...places].sort(), [1, 2, 3, 4, 5]);
  }
});

/** Wojna skończona po ustawieniu podanych liczb. Każdy ma ziemię ze startu. */
function ended(service: Record<number, Partial<CampaignState['players'][number]['service']>>): CampaignState {
  const state = createCampaign(8, 3);
  for (const [id, change] of Object.entries(service)) Object.assign(state.players[Number(id)]!.service, change);
  state.places = [...IN_ORDER.places];
  state.phase = 'over';
  return state;
}

test('medale: po minigrze punkty dostają trzej, którzy trafili i leżeli najwięcej razy', () => {
  const state = createCampaign(8, 3);
  const hits = [0, 9, 4, 4, 2, 1, 0, 0];
  applyResult(state, { ...IN_ORDER, tally: hits.map((n, id) => ({ hits: n, falls: id, hats: id === 5 ? 2 : 0 })) });
  assert.deepEqual(state.players.map((p) => p.service.hits), [0, 3, 2, 2, 0, 0, 0, 0]);
  assert.deepEqual(state.players.map((p) => p.service.falls), [0, 0, 0, 0, 0, 1, 2, 3]);
  assert.equal(state.players[5]!.service.hats, 2);
  assert.deepEqual(state.players.map((p) => p.service.minigames), [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.deepEqual([state.players[1]!.service.seconds, state.players[7]!.service.lasts], [1, 1]);
  assert.throws(() => applyResult(createCampaign(8, 1), { ...IN_ORDER, tally: [{ hits: 1, falls: 0 }] }));
});

test('medale: złoty dolicza się do potęgi i może zmienić zwycięzcę', () => {
  const state = ended({ 0: { firsts: 1 }, 4: { minigames: 20, hits: 5 }, 2: { taken: 3 } });
  assert.equal(ranking(state, [])[0]!.player, 0);
  const table = ranking(state);
  const { medal } = CAMPAIGN.power;
  assert.deepEqual(table.slice(0, 2).map(({ player, gold }) => [player, gold]), [[4, 2 * medal], [2, medal]]);
  for (const row of table) assert.equal(row.total, row.land + row.factories + row.battles + row.tasks + row.minigames + row.gold);
  // Wojna jeszcze trwa, więc medali nie ma.
  state.phase = 'orders';
  assert.deepEqual(medals(state), []);
});

test('medale: remis o złoty wygrywa słabsze państwo, a za nic medalu nie ma', () => {
  const state = ended({ 0: { taken: 4 }, 3: { taken: 4 } });
  put(state, border(state, 0).to, { owner: 0 });
  const gold = medals(state).filter((a) => isGold(a.medal));
  assert.deepEqual(gold, [{ medal: 'conquest', player: 3, n: 4 }]);
});

test('medale: po każdej wojnie każdy coś dostaje, a pocieszenie tylko ten, kto nie ma złotego', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const players = 5 + (seed % 4);
    const state = play(seed, players);
    const awards = medals(state);
    const gold = awards.filter((a) => isGold(a.medal));
    assert.deepEqual(awards.slice(-gold.length), gold, 'złote na końcu');
    for (const { id } of state.players) {
      const mine = awards.filter((a) => a.player === id);
      assert.ok(mine.length > 0, `gracz ${id} bez medalu`);
      assert.ok(mine.length === 1 || mine.every((a) => isGold(a.medal)));
    }
    assert.ok(awards.every((a) => a.n > 0));
  }
});

test('minigry nie wracają, dopóki nie zagracie we wszystkie, a najpierw jest po jednej z każdego rodzaju', () => {
  const kinds = new Set(MINIGAMES.map((m) => m.kind)).size;
  const seconds = new Set<string>();
  for (let seed = 1; seed <= 160; seed++) {
    const drawn: number[] = [];
    for (const state = createCampaign(5, seed); state.phase !== 'over'; resolve(state, [])) {
      drawn.push(state.minigame);
      applyResult(state, { places: [1, 2, 3, 4, 5] });
    }
    assert.equal(drawn.length, CAMPAIGN.rounds);
    assert.equal(new Set(drawn).size, Math.min(drawn.length, MINIGAMES.length), `ziarno ${seed}`);
    const first = drawn.slice(0, kinds).map((id) => MINIGAMES[id]!.kind);
    assert.equal(new Set(first).size, first.length, `ziarno ${seed}: ${first}`);
    for (const id of drawn) if (MINIGAMES[id]!.kind === 'shooting') seconds.add(MINIGAMES[id]!.key);
  }
  assert.deepEqual([...seconds].sort(), ['golf', 'one-bullet', 'snipers'], 'losowanie uwzględnia wszystkie gry strzeleckie');
});

test('każda minigra wypada mniej więcej tak samo często, także z rodzaju, który ma ich kilka', () => {
  const count = MINIGAMES.map(() => 0);
  const wars = 1500;
  for (let seed = 1; seed <= wars; seed++) {
    const state = createCampaign(5, seed);
    for (const id of [state.minigame, ...state.bag.slice(1 - CAMPAIGN.rounds)]) count[id]!++;
  }
  const even = (wars * CAMPAIGN.rounds) / MINIGAMES.length;
  count.forEach((n, id) => assert.ok(n > even * 0.7 && n < even * 1.4, `${MINIGAMES[id]!.key}: ${n} razy, a po równo byłoby ${even.toFixed(0)}`));
});

test('pełna wojna i skrócona pula nigdy nie powtarzają minigry', () => {
  for (const rounds of [5, 8, 10, 12, 16]) {
    const excluded = Array.from({ length: 16 - rounds }, (_, i) => i);
    const settings = { ...createCampaign(8, 5).settings, rounds, excluded, shops: false };
    const state = createCampaign(8, 3, undefined, settings);
    const seen = new Set(excluded);
    assert.deepEqual(state.shops, []);
    while (state.phase !== 'over') {
      assert.ok(!seen.has(state.minigame));
      seen.add(state.minigame);
      applyResult(state, IN_ORDER);
      resolve(state, []);
    }
    assert.equal(seen.size, 16);
    assert.equal(state.round, rounds);
  }
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ITEM_KINDS, ITEMS } from '../src/campaign/data/items.ts';
import { FITTING, LAND, PROVINCE_NAMES } from '../src/campaign/data/map.ts';
import { MAPS } from '../src/campaign/data/maps.ts';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';
import { isGold } from '../src/campaign/data/medals.ts';
import { attacksFor, CAMPAIGN } from '../src/campaign/data/rules.ts';
import { attacksText, landText } from '../src/campaign/data/texts.ts';
import { MAP_LINES } from '../src/campaign/data/voices.ts';
import { botOrders, createCampaignBot, remember } from '../src/campaign/sim/bots.ts';
import { applyResult, createCampaign, isCapital, legalOrders, medals, NO_ORDERS, plannedLand, provincesOf, ranking, resolve, sizes, targets } from '../src/campaign/sim/campaign.ts';
import { around, mapCount, mapOf, seatsOf, shopsOf } from '../src/campaign/sim/map.ts';
import { randomResult } from '../src/campaign/sim/minigame.ts';
import type { CampaignState, Orders } from '../src/campaign/sim/types.ts';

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

/** Kampania w fazie rozkazów, bez skrzyń, żeby test sam decydował, co leży na mapie. */
function ready(): CampaignState {
  const state = createCampaign(8, 3);
  state.crates = [];
  applyResult(state, IN_ORDER);
  return state;
}

const order = (change: Partial<Orders>): Orders => ({ ...NO_ORDERS, ...change });
const kinds = (state: CampaignState, player: number) => state.events.flatMap((e) => ('player' in e && e.player === player ? [e.type] : []));

/** Wolna prowincja przy stolicy pierwszego z graczy, daleko od pozostałych. */
function borderOf(state: CampaignState, player: number): number {
  const id = targets(state, player, NO_ORDERS)[0];
  assert.notEqual(id, undefined);
  return id!;
}

/** Oddaje graczowi drugą prowincję, z której sięgnie do podanej. */
function giveAccess(state: CampaignState, player: number, province: number): void {
  const step = provincesOf(state)[province]!.next.find((id) => state.owner[id] === -1 && !isCapital(state, id))!;
  state.owner[step] = player;
}

/** Każda mapa z gry, a co kilka także jej odbicia. */
const EVERY = [...MAPS.keys()].map((i) => i * 4 + (i % 4));

test('mapa: każda prowincja jest w jednym kawałku, bez dziur, ma nazwę i sąsiadów w obie strony', () => {
  assert.ok(MAPS.length >= 60 && new Set(MAPS.map(([seed]) => seed)).size === MAPS.length);
  for (const id of EVERY) {
    const { provinces } = mapOf(id);
    assert.equal(provinces.length, LAND.provinces);
    assert.deepEqual(provinces.map((p) => p.key).sort(), Object.keys(PROVINCE_NAMES).sort(), `mapa ${id}`);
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
  assert.equal(new Set(Object.values(PROVINCE_NAMES)).size, LAND.provinces);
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
  for (const i of [0, 7, MAPS.length - 1]) {
    const sides = [0, 1, 2, 3].map((side) => mapOf(i * 4 + side));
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
    assert.ok(mean(FITTING.west, 'c') < LAND.cols / 3, `mapa ${id}`);
    assert.ok(mean(FITTING.upper, 'r') < mean(FITTING.lower, 'r'), `mapa ${id}`);
  }
});

test('stolice nie stykają się ze sobą, każda ma dokąd wyjść, a sklepy stoją osobno', () => {
  for (const id of EVERY) {
    const { provinces } = mapOf(id);
    for (let n = CAMPAIGN.minPlayers; n <= CAMPAIGN.maxPlayers; n++) {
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

test('każda wojna losuje mapę, a liczba graczy jej nie zmienia', () => {
  const drawn = Array.from({ length: 300 }, (_, i) => createCampaign(8, i * 7919 + 1).map);
  assert.ok(drawn.every((id) => id >= 0 && id < mapCount()) && new Set(drawn).size > Math.min(120, mapCount() * 0.6), `${new Set(drawn).size}`);
  assert.equal(createCampaign(5, 77).map, createCampaign(8, 77).map);
  assert.equal(createCampaign(6, 77, 9).map, 9);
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

test('kampania trwa 8 rund, nikt nie traci stolicy i nikt nie odpada', () => {
  for (let players = CAMPAIGN.minPlayers; players <= CAMPAIGN.maxPlayers; players++) {
    for (let seed = 1; seed <= 20; seed++) {
      const end = play(seed, players, (state) => {
        for (const p of state.players) {
          assert.equal(state.owner[p.capital], p.id);
          assert.ok(p.items.length <= CAMPAIGN.maxItems);
        }
        const spots = state.crates.map((c) => c.province);
        assert.equal(new Set(spots).size, spots.length);
        assert.ok(spots.every((id) => !isCapital(state, id)));
        if (state.phase === 'orders') for (const p of state.players) assert.ok(targets(state, p.id, NO_ORDERS).length > 0);
      });
      assert.equal(end.history.length, CAMPAIGN.rounds);
      assert.equal(ranking(end).length, players);
    }
  }
});

test('lepsze miejsce nigdy nie daje mniej ataków, a ostatni też coś dostaje', () => {
  for (let n = CAMPAIGN.minPlayers; n <= CAMPAIGN.maxPlayers; n++) {
    const attacks = Array.from({ length: n }, (_, i) => attacksFor(i + 1, n));
    assert.deepEqual(attacks, [...attacks].sort((a, b) => b - a));
    assert.equal(attacks[0], 3);
    assert.equal(attacks[n - 1], 1);
  }
});

test('remis w minigrze daje tyle samo ataków', () => {
  const state = createCampaign(8, 1);
  applyResult(state, { places: [1, 1, 3, 3, 5, 5, 5, 8] });
  assert.deepEqual(state.attacks, [3, 3, 2, 2, 1, 1, 1, 1]);
});

test('zły wynik minigry jest odrzucany', () => {
  for (const places of [[1, 2, 3], [0, 1, 2, 3, 4, 5, 6, 7], [1.5, 2, 3, 4, 5, 6, 7, 8], [9, 1, 2, 3, 4, 5, 6, 7]]) {
    assert.throws(() => applyResult(createCampaign(8, 1), { places }));
  }
});

test('pusta prowincja kosztuje jeden atak, a można iść dalej z tej właśnie zajętej', () => {
  const state = ready();
  const near = targets(state, 0, NO_ORDERS);
  const beyond = (first: number) => targets(state, 0, order({ attacks: [first] })).find((id) => !near.includes(id));
  const first = near.find((id) => beyond(id) !== undefined)!;
  const second = beyond(first)!;
  resolve(state, [order({ attacks: [first, second] })]);
  assert.equal(state.owner[first], 0);
  assert.equal(state.owner[second], 0);
  assert.equal(sizes(state)[0], 3);
});

test('płot wyrasta dopiero po rundzie, w której nikt nie wszedł na prowincję', () => {
  const state = ready();
  const goal = borderOf(state, 0);
  resolve(state, [order({ attacks: [goal] })]);
  assert.equal(state.fence[goal], false);
  applyResult(state, IN_ORDER);
  resolve(state, []);
  assert.equal(state.fence[goal], true);
});

test('płot pochłania jeden atak, drugi zajmuje prowincję', () => {
  const state = ready();
  const goal = borderOf(state, 0);
  state.owner[goal] = 5;
  state.fence[goal] = true;
  assert.deepEqual(plannedLand(state, order({ attacks: [goal] })), []);
  assert.deepEqual(plannedLand(state, order({ attacks: [goal, goal] })), [goal]);
  resolve(state, [order({ attacks: [goal] })]);
  assert.equal(state.owner[goal], 5);
  assert.equal(state.fence[goal], false);
  assert.deepEqual(kinds(state, 0), ['breach']);

  // Po rundzie spadła nowa skrzynia, a na niektórych mapach akurat tutaj.
  state.crates = [];
  applyResult(state, IN_ORDER);
  state.fence[goal] = true;
  resolve(state, [order({ attacks: [goal, goal] })]);
  assert.equal(state.owner[goal], 0);
  assert.deepEqual(kinds(state, 0), ['breach', 'take']);
});

test('zwycięzca minigry rusza ostatni, więc sporna prowincja zostaje jego', () => {
  const state = ready();
  const goal = borderOf(state, 7);
  giveAccess(state, 0, goal);
  resolve(state, EIGHT.map((id) => (id === 0 || id === 7 ? order({ attacks: [goal] }) : NO_ORDERS)));
  assert.deepEqual(state.events.flatMap((e) => (e.type === 'take' ? [e.player] : [])), [7, 0]);
  assert.equal(state.owner[goal], 0);
});

test('tarcza zatrzymuje wszystkie ataki, pułapka zabiera też resztę ataków', () => {
  for (const item of ['shield', 'trap'] as const) {
    const state = ready();
    const goal = borderOf(state, 0);
    const other = targets(state, 0, NO_ORDERS).find((id) => id !== goal)!;
    state.owner[goal] = 5;
    state.players[5]!.items = [item];
    const orders: Orders[] = EIGHT.map(() => NO_ORDERS);
    orders[0] = order({ attacks: [goal, other] });
    orders[5] = order({ items: [{ item, province: goal }] });
    resolve(state, orders);
    assert.equal(state.owner[goal], 5);
    assert.equal(state.owner[other], item === 'shield' ? 0 : -1);
    assert.deepEqual(state.players[5]!.items, []);
  }
});

test('desant trafia w dowolne miejsce, ale nie w stolicę', () => {
  const state = ready();
  const reachable = targets(state, 0, NO_ORDERS);
  const far = provincesOf(state).find((p) => state.owner[p.id] === -1 && !reachable.includes(p.id))!.id;
  state.players[0]!.items = ['drop'];
  const capital = state.players[1]!.capital;
  assert.deepEqual(legalOrders(state, 0, order({ items: [{ item: 'drop', province: capital }] })).items, []);
  resolve(state, [order({ items: [{ item: 'drop', province: far }] })]);
  assert.equal(state.owner[far], 0);
});

test('rozkaz dzienny wybiera następną minigrę', () => {
  const state = ready();
  state.players[2]!.items = ['choice'];
  resolve(state, [NO_ORDERS, NO_ORDERS, order({ items: [{ item: 'choice', minigame: 1 }] })]);
  assert.equal(state.minigame, 1);
});

test('skrzynię dostaje ten, kto trzyma prowincję po wszystkich atakach', () => {
  const state = ready();
  const goal = borderOf(state, 7);
  giveAccess(state, 0, goal);
  state.crates = [{ province: goal, item: 'trap' }];
  resolve(state, EIGHT.map((id) => (id === 0 || id === 7 ? order({ attacks: [goal] }) : NO_ORDERS)));
  assert.deepEqual(state.players[0]!.items, ['trap']);
  assert.deepEqual(state.players[7]!.items, []);
});

test('z pełnymi rękami skrzynia czeka na prowincji', () => {
  const state = ready();
  const goal = borderOf(state, 0);
  state.players[0]!.items = ['trap', 'shield'];
  state.crates = [{ province: goal, item: 'drop' }];
  resolve(state, [order({ attacks: [goal] })]);
  assert.deepEqual(state.players[0]!.items, ['trap', 'shield']);
  assert.ok(state.crates.some((c) => c.province === goal && c.item === 'drop'));
});

test('rozkazy z sieci są sprawdzane: za dużo ataków, stolice, cudze przedmioty i śmieci odpadają', () => {
  const state = ready();
  const near = targets(state, 7, NO_ORDERS);
  const cheat = order({
    attacks: [state.players[0]!.capital, 999, -1, 1.5, near[0]!, near[1]!, near[2]!],
    items: [{ item: 'drop', province: 3 }, { item: 'choice', minigame: 99 }],
  });
  assert.deepEqual(legalOrders(state, 7, cheat), { attacks: [near[0]], items: [] });
});

test('przy równej ziemi wyżej jest ten, komu lepiej poszła ostatnia minigra', () => {
  const state = ready();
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

test('kwestie na mapie mieszczą się w dymku i nie powtarzają się', () => {
  const lines = Object.values(MAP_LINES).flat();
  assert.deepEqual(lines.filter((line) => line.length > 44), []);
  assert.equal(new Set(lines).size, lines.length);
});

test('liczebniki odmieniają się po polsku, a każdy przedmiot ma instrukcję', () => {
  assert.deepEqual([0, 1, 2, 4, 5].map(attacksText), ['0 ataków', '1 atak', '2 ataki', '4 ataki', '5 ataków']);
  assert.deepEqual([1, 3, 12, 22, 25].map(landText), ['1 prowincja', '3 prowincje', '12 prowincji', '22 prowincje', '25 prowincji']);
  for (const item of ITEM_KINDS) assert.ok(ITEMS[item].how.length > 20);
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

/** Wojna skończona po ustawieniu podanych liczb. Każdy ma samą stolicę. */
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

test('medale: zabrana prowincja liczy się obu stronom, a pusta nikomu', () => {
  const state = ready();
  const free = borderOf(state, 0);
  resolve(state, [order({ attacks: [free] })]);
  assert.equal(state.players[0]!.service.taken, 0);
  applyResult(state, IN_ORDER);
  state.fence = state.fence.map(() => false);
  giveAccess(state, 1, free);
  resolve(state, [NO_ORDERS, order({ attacks: [free] })]);
  assert.equal(state.players[1]!.service.taken, 1);
  assert.equal(state.players[0]!.service.given, 1);
});

test('medale: złoty liczy się jak prowincja i może zmienić zwycięzcę', () => {
  const state = ended({ 4: { minigames: 20, hits: 5 }, 2: { taken: 3 } });
  assert.deepEqual(ranking(state, []).map((row) => row.player), EIGHT);
  const table = ranking(state);
  assert.deepEqual(table.slice(0, 2).map(({ player, land, gold, total }) => ({ player, land, gold, total })), [{ player: 4, land: 1, gold: 2, total: 3 }, { player: 2, land: 1, gold: 1, total: 2 }]);
  // Wojna jeszcze trwa, więc medali nie ma.
  state.phase = 'orders';
  assert.deepEqual(medals(state), []);
});

test('medale: remis o złoty wygrywa mniejsze państwo, a za nic medalu nie ma', () => {
  const state = ended({ 0: { taken: 4 }, 3: { taken: 4 } });
  state.owner[borderOf(ready(), 0)] = 0;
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
  for (let seed = 1; seed <= 40; seed++) {
    const drawn: number[] = [];
    // Bez rozkazów nikt nie wybierze następnej minigry skrzynką.
    for (const state = createCampaign(5, seed); state.phase !== 'over'; resolve(state, state.players.map(() => NO_ORDERS))) {
      drawn.push(state.minigame);
      applyResult(state, { places: [1, 2, 3, 4, 5] });
    }
    assert.equal(drawn.length, CAMPAIGN.rounds);
    assert.equal(new Set(drawn).size, Math.min(drawn.length, MINIGAMES.length), `ziarno ${seed}`);
    const first = drawn.slice(0, kinds).map((id) => MINIGAMES[id]!.kind);
    assert.equal(new Set(first).size, first.length, `ziarno ${seed}: ${first}`);
    for (const id of drawn) if (MINIGAMES[id]!.kind === 'shooting') seconds.add(MINIGAMES[id]!.key);
  }
  assert.deepEqual([...seconds].sort(), ['one-bullet', 'snipers'], 'z pary minigier jednego rodzaju trafia się raz jedna, raz druga');
});

test('rozkaz dzienny nie powtarza minigry', () => {
  const state = ready();
  state.players[0]!.items = ['choice'];
  assert.deepEqual(legalOrders(state, 0, order({ items: [{ item: 'choice', minigame: state.minigame }] })).items, []);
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
      state.players[0]!.items = ['choice'];
      resolve(state, [order({ items: [{ item: 'choice', minigame: state.bag[0] ?? 0 }] })]);
    }
    assert.equal(seen.size, 16);
    assert.equal(state.round, rounds);
  }
});

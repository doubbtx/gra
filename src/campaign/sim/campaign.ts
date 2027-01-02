import { nextRandom } from '../../sim/rng.ts';
import { CONSOLATION, GOLD, isGold, type Medal } from '../data/medals.ts';
import { MINIGAMES, type MinigameKey } from '../data/minigames.ts';
import { betPay, CAMPAIGN, DEFAULTS, payFor } from '../data/rules.ts';
import { FITS, STRANGE_EVERY, type Twist } from '../data/twists.ts';
import { mapOf, mapsFor, seatsOf, shopsOf, sizeFor, type Province } from './map.ts';
import { checkTasks, giveTask } from './tasks.ts';
import type { Army, Award, Building, Buy, CampaignState, Country, Income, Land, MinigameResult, Order, Orders } from './types.ts';

type Random = { rng: number };

export const NO_ORDERS: Orders = [];

export function shuffle<T>(random: Random, list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(random) * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Prowincje na mapie tej wojny. */
export const provincesOf = (state: CampaignState): readonly Province[] => mapOf(state.map).provinces;

/** Mapę losuje ziarno spośród map na tylu graczy. */
function drawMap(players: number, seed: number): number {
  const { first, count } = mapsFor(sizeFor(players));
  return first + Math.floor(nextRandom({ rng: seed ^ 0x2f6b1d }) * count);
}

export function createCampaign(players: number, seed: number, map?: number, settings = DEFAULTS): CampaignState {
  if (!(players >= CAMPAIGN.minPlayers && players <= CAMPAIGN.maxPlayers)) throw new Error(`Kampania jest dla ${CAMPAIGN.minPlayers}–${CAMPAIGN.maxPlayers} graczy`);
  map ??= drawMap(players, seed);
  const { provinces } = mapOf(map);
  const shops = settings.shops && !settings.arcade ? shopsOf(map, players) : [];
  const state: CampaignState = {
    version: 8,
    settings,
    map,
    round: 1,
    phase: 'minigame',
    rng: seed | 0,
    players: [],
    land: provinces.map(({ id }) => ({ owner: -1, soldiers: shops.includes(id) ? CAMPAIGN.locals.shop : CAMPAIGN.locals.land, tanks: 0, building: null, fort: false, lit: 0 })),
    shops,
    kits: [],
    minigame: 0,
    twist: null,
    twists: [],
    bets: [],
    bag: [],
    places: [],
    log: [],
    history: [],
    events: [],
  };
  shuffle(state, seatsOf(map, players)).forEach((capital, id) => {
    state.players.push({
      id, capital, money: CAMPAIGN.start.money, income: { minigame: 0, factories: 0, upkeep: 0, bet: null, total: 0 }, task: null, spy: null,
      service: { minigames: 0, firsts: 0, battles: 0, tasks: 0, seconds: 0, lasts: 0, hits: 0, falls: 0, hats: 0, taken: 0, given: 0, forts: 0, dead: 0, earned: 0 },
    });
    Object.assign(state.land[capital]!, { owner: id, soldiers: CAMPAIGN.start.capital });
  });
  settle(state);
  nextMinigame(state);
  if (!settings.arcade) for (const p of state.players) giveTask(state, p.id);
  return state;
}

/**
 * Rozdaje ziemię na start: każdy po kolei bierze prowincję obok swojej, taką, o którą nikt inny się nie upomni.
 * Stolice i mapa są zawsze te same, więc ta sama stolica ma na starcie zawsze te same prowincje.
 */
function settle(state: CampaignState): void {
  const provinces = provincesOf(state);
  const seats = [...state.players].sort((a, b) => a.capital - b.capital);
  const free = (id: number) => state.land[id]!.owner < 0 && !state.shops.includes(id);
  const near = (player: number) => provinces.filter((p) => free(p.id) && p.next.some((n) => state.land[n]!.owner === player)).map((p) => p.id);
  for (let i = 1; i < CAMPAIGN.start.land; i++) {
    const waiting = new Set(seats.map((p) => p.id));
    while (waiting.size) {
      // Najpierw ten, kto ma najmniejszy wybór.
      const { id, capital } = seats.filter((p) => waiting.has(p.id)).reduce((a, b) => (near(b.id).length < near(a.id).length ? b : a));
      const wanted = (at: number) => seats.filter((p) => p.id !== id && near(p.id).includes(at)).length + (provinces[capital]!.next.includes(at) ? 0 : 0.5);
      const [first] = near(id).sort((a, b) => wanted(a) - wanted(b) || a - b);
      if (first !== undefined) Object.assign(state.land[first]!, { owner: id, soldiers: CAMPAIGN.start.province });
      waiting.delete(id);
    }
  }
}

/** Jeżdżące minigry nie idą jedna po drugiej. Ta, która wypada zaraz po innej, zamienia się z najbliższą dalszą. */
const WHEELS: readonly MinigameKey[] = ['rally', 'crew', 'workshop', 'scrap'];
function spread(bag: number[]): void {
  const rolls = (i: number) => i < bag.length && WHEELS.includes(MINIGAMES[bag[i]!]!.key);
  for (let i = bag.length - 2; i >= 0; i--) {
    if (!rolls(i) || !rolls(i + 1)) continue;
    for (let j = i - 1; j >= 0; j--) {
      if (rolls(j)) continue;
      [bag[i], bag[j]] = [bag[j]!, bag[i]!];
      break;
    }
  }
}

/** Losuje jak z worka: nic nie wróci, dopóki nie zagracie we wszystko. Na wierzchu leży po jednej minigrze z każdego rodzaju. */
function drawMinigame(state: CampaignState): number {
  if (state.round === 1) {
    const drawn = shuffle(state, [...MINIGAMES.keys()].filter((id) => !state.settings.excluded.includes(id)));
    // Bierze się od końca, więc z każdego rodzaju na wierzch idzie ta, która leży najdalej. Gdyby szła najbliższa, rodzaje z kilkoma grami prawie by nie wypadały.
    const isFirst = (id: number, i: number) => !drawn.some((other, k) => k > i && MINIGAMES[other]!.kind === MINIGAMES[id]!.kind);
    state.bag = [...drawn.filter((id, i) => !isFirst(id, i)), ...drawn.filter(isFirst)];
    spread(state.bag);
  }
  return state.bag.pop()!;
}

/** Utrudnienie pasujące do wylosowanej minigry, w miarę możliwości takie, którego w tej wojnie jeszcze nie było. Gdzie nic nie pasuje, tam zostaje podwójna stawka. */
function drawTwist(state: CampaignState): Twist {
  const fits = FITS[MINIGAMES[state.minigame]!.key];
  const all: readonly Twist[] = fits.length > 2 ? fits : [...fits, 'double'];
  const fresh = all.filter((twist) => !state.twists.includes(twist));
  const list = fresh.length ? fresh : all;
  return list[Math.floor(nextRandom(state) * list.length)]!;
}

/** Losuje minigrę na tę rundę, a co trzecią rundę także utrudnienie. */
function nextMinigame(state: CampaignState): void {
  state.minigame = drawMinigame(state);
  state.twist = state.settings.strange && state.round % STRANGE_EVERY === 0 ? drawTwist(state) : null;
  if (state.twist) state.twists.push(state.twist);
}

export const landOf = (state: CampaignState, player: number): number[] =>
  state.land.flatMap((land, id) => (land.owner === player ? [id] : []));

export const sizes = (state: CampaignState): number[] => state.players.map((p) => landOf(state, p.id).length);

export const isCapital = (state: CampaignState, province: number): boolean =>
  state.players.some((p) => p.capital === province);

export const unitsOf = (army: Army): number => army.soldiers + army.tanks;

/** Całe wojsko jednego gracza. */
export const armyOf = (state: CampaignState, player: number): number => state.land.reduce((sum, land) => sum + (land.owner === player ? unitsOf(land) : 0), 0);

export const count = (state: CampaignState, player: number, building: Building): number => state.land.filter((l) => l.owner === player && l.building === building).length;

/** Z czego jest potęga państwa. Medale dochodzą dopiero na apelu. */
export type Power = { land: number; factories: number; battles: number; tasks: number; minigames: number; gold: number };

/** Punkty potęgi jednego gracza, osobno za wszystko. */
export function powerOf(state: CampaignState, player: number, gold = 0): Power & { total: number } {
  const { power } = CAMPAIGN;
  const { service } = state.players[player]!;
  const parts: Power = {
    land: landOf(state, player).length * power.land,
    factories: count(state, player, 'factory') * power.factory,
    battles: service.battles * power.battle,
    tasks: service.tasks * power.task,
    minigames: service.firsts * power.minigame,
    gold: gold * power.medal,
  };
  return { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}
export const powers = (state: CampaignState): number[] => state.players.map((p) => powerOf(state, p.id).total);

/** Tabela państw według potęgi. Przy remisie decyduje lepsze miejsce w ostatniej minigrze. */
export function ranking(state: CampaignState, awards: readonly Award[] = medals(state)): (Power & { player: number; total: number; place: number })[] {
  const last = (id: number) => state.places[id] ?? 1;
  const rows = state.players.map(({ id, service }) => {
    const power = powerOf(state, id, awards.filter((a) => a.player === id && isGold(a.medal)).length);
    return { ...power, player: id, total: state.settings.arcade ? service.minigames : power.total, place: 1 };
  });
  rows.sort((a, b) => b.total - a.total || last(a.player) - last(b.player) || a.player - b.player);
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    const tied = above && above.total === row.total && last(above.player) === last(row.player);
    row.place = tied ? above.place : i + 1;
  });
  return rows;
}

const MERIT: Readonly<Record<Medal, (p: Country) => number>> = {
  minigames: ({ service }) => service.minigames,
  conquest: ({ service }) => service.taken,
  damage: ({ service }) => service.hits,
  losses: ({ service }) => service.dead,
  hats: ({ service }) => service.hats,
  saver: ({ money }) => money,
  second: ({ service }) => service.seconds,
  hospital: ({ service }) => service.falls,
  generous: ({ service }) => service.given,
  last: ({ service }) => service.lasts,
  fence: ({ service }) => service.forts,
  presence: () => 1,
};

/**
 * Medale w kolejności rozdawania: najpierw pocieszenia, na końcu trzy złote. Przed końcem wojny nie ma żadnego.
 * Pocieszenie dostaje każdy, kto nie ma złotego, zawsze jedno. Remis o medal wygrywa słabsze państwo.
 */
export function medals(state: CampaignState): Award[] {
  if (state.phase !== 'over') return [];
  const power = powers(state);
  const best = (medal: Medal, among: readonly Country[]): Award | null => {
    const [first] = [...among].sort((a, b) => MERIT[medal](b) - MERIT[medal](a) || power[a.id]! - power[b.id]! || a.id - b.id);
    const n = first ? MERIT[medal](first) : 0;
    return first && n > 0 ? { medal, player: first.id, n } : null;
  };
  const gold = GOLD.map((medal) => best(medal, state.players)).filter((a) => a !== null);
  let empty = state.players.filter((p) => !gold.some((a) => a.player === p.id));
  const rest: Award[] = [];
  const give = (medal: Medal) => {
    const award = best(medal, empty);
    if (!award) return;
    rest.push(award);
    empty = empty.filter((p) => p.id !== award.player);
  };
  CONSOLATION.forEach(give);
  while (empty.length) give('presence');
  return [...rest, ...gold];
}

/** Trzy najwyższe wartości dostają punkty z `podium`. Równi dostają tyle samo, a zero nie dostaje nic. */
const podium = (values: readonly number[]): number[] => values.map((v) => (v > 0 ? CAMPAIGN.podium[values.filter((o) => o > v).length] ?? 0 : 0));

/** Sklep, w którym ten gracz może kupować: na jego ziemi albo tuż za granicą. Najpierw taki, w którym nikt nie weźmie haraczu. Bez dojścia -1. */
export function shopFor(state: CampaignState, player: number): number {
  const open = state.shops.filter((id) => state.land[id]!.owner === player || provincesOf(state)[id]!.next.some((n) => state.land[n]!.owner === player));
  return open.find((id) => state.land[id]!.owner === player) ?? open.find((id) => state.land[id]!.owner < 0) ?? open[0] ?? -1;
}

/** Czy tego gracza stać na ten zakup i czy ma gdzie go zrobić. */
export function canBuy(state: CampaignState, player: number, buy: Buy): boolean {
  const country = state.players[player];
  if (!country || state.phase !== 'minigame' || state.kits.length || shopFor(state, player) < 0) return false;
  if (buy.what === 'soup' && !state.settings.soup) return false;
  if (country.money < CAMPAIGN.prices[buy.what]) return false;
  return buy.what === 'gear' || (buy.player !== player && state.players[buy.player] !== undefined);
}

/** Czy przed tą minigrą jest na co wydać pieniądze. W pierwszej rundzie wszyscy czytają zasady. */
export const trades = (state: CampaignState): boolean => state.round > 1 && !state.settings.arcade && (state.shops.length > 0 || state.settings.bets);

/** Czy ten gracz może postawić na to, że ostatni będzie gracz `on`. `spent` to pieniądze wydane już w sklepie. */
export function canBet(state: CampaignState, player: number, on: number, spent = 0): boolean {
  const { settings, players, round, phase } = state;
  if (!settings.bets || settings.arcade || round < 2 || phase !== 'minigame' || state.bets.length) return false;
  return on !== player && players[on] !== undefined && players[player] !== undefined && players[player].money - spent >= CAMPAIGN.bet.price;
}

/** Zamyka sklepy przed minigrą: pobiera pieniądze, oddaje haracz i zapisuje, kto z czym wchodzi do gry i na kogo postawił. */
export function shop(state: CampaignState, buys: readonly (Buy | null | undefined)[], bets: readonly number[] = []): void {
  if (state.phase !== 'minigame' || state.kits.length) throw new Error('Sklepy są już zamknięte');
  // Każdy płaci tym, co miał przed zakupami. Haracz przyda się dopiero w następnej rundzie.
  const legal = state.players.map((p) => {
    const buy = buys[p.id];
    return buy && canBuy(state, p.id, buy) ? buy : null;
  });
  const placed = state.players.map(({ id }) => {
    const buy = legal[id];
    const on = bets[id] ?? -1;
    return canBet(state, id, on, buy ? CAMPAIGN.prices[buy.what] : 0) ? on : -1;
  });
  for (const [id, on] of placed.entries()) if (on >= 0) state.players[id]!.money -= CAMPAIGN.bet.price;
  state.bets = placed;
  state.kits = state.players.map(() => ({ gear: false, soup: 0 }));
  state.events = [];
  for (const [player, buy] of legal.entries()) {
    if (!buy) continue;
    const at = shopFor(state, player);
    const holder = state.land[at]!.owner;
    const owner = holder === player ? -1 : holder;
    state.players[player]!.money -= CAMPAIGN.prices[buy.what];
    if (owner >= 0) earn(state.players[owner]!, CAMPAIGN.tax);
    if (buy.what === 'gear') state.kits[player]!.gear = true;
    else state.kits[buy.player]!.soup = Math.min(CAMPAIGN.maxSoup, state.kits[buy.player]!.soup + 1);
    state.events.push({ type: 'buy', player, buy, shop: at, owner });
  }
}

/** Dopisuje zarobione pieniądze. */
export function earn(country: Country, money: number): void {
  country.money += money;
  country.service.earned += money;
}

/** Ile kosztuje utrzymanie armii tej wielkości. */
export const upkeepFor = (units: number): number => Math.max(0, Math.ceil((units - CAMPAIGN.upkeep.free) / CAMPAIGN.upkeep.per));

/** Ile gracz dostanie za to miejsce w minigrze razem z fabrykami, po odjęciu utrzymania armii. */
export function incomeOf(state: CampaignState, player: number, place: number): Income {
  const minigame = payFor(place, state.players.length) * stakes(state);
  const factories = count(state, player, 'factory') * CAMPAIGN.factoryPay;
  const upkeep = upkeepFor(armyOf(state, player));
  return { minigame, factories, upkeep, bet: null, total: Math.max(CAMPAIGN.leastIncome, minigame + factories - upkeep) };
}

/** Ile razy więcej płaci ta minigra. */
export const stakes = (state: CampaignState): number => (state.twist === 'double' ? 2 : 1);

/** Ile gracz dostaje z zakładu, albo null, gdy nie stawiał. Gdy wszyscy mają to samo miejsce, nikt nie jest ostatni i stawka wraca. */
export function betWon(state: CampaignState, player: number, places: readonly number[]): number | null {
  const on = state.bets[player] ?? -1;
  if (on < 0) return null;
  const last = Math.max(...places);
  if (last === 1) return CAMPAIGN.bet.price;
  return places[on] === last ? betPay(state.players.length) : 0;
}

/** Wpisuje wynik minigry, wypłaca pieniądze i wypuszcza rekrutów z koszar. */
export function applyResult(state: CampaignState, result: MinigameResult): void {
  if (state.phase !== 'minigame') throw new Error('Teraz nie pora na wynik minigry');
  const n = state.players.length;
  if (result.places.length !== n || result.places.some((p) => !Number.isInteger(p) || p < 1 || p > n)) {
    throw new Error('Wynik minigry nie pasuje do graczy');
  }
  const { tally } = result;
  if (tally && tally.length !== n) throw new Error('Liczba trafień nie pasuje do graczy');
  const hits = podium(tally?.map((t) => t.hits) ?? []);
  const falls = podium(tally?.map((t) => t.falls) ?? []);
  const last = Math.max(...result.places);
  for (const country of state.players) {
    const { id, service } = country;
    const place = result.places[id]!;
    if (!state.settings.arcade) {
      const income = incomeOf(state, id, place);
      const bet = betWon(state, id, result.places);
      country.income = { ...income, bet, total: income.total + (bet ?? 0) };
      earn(country, country.income.total);
    }
    // W samych minigrach nie ma pieniędzy, więc podwójna stawka podwaja punkty.
    service.minigames += result.places.filter((p) => p > place).length * (state.settings.arcade ? stakes(state) : 1);
    if (place === 1) service.firsts++;
    if (place === 2) service.seconds++;
    if (place === last && last > 1) service.lasts++;
    service.hits += hits[id] ?? 0;
    service.falls += falls[id] ?? 0;
    service.hats += tally?.[id]!.hats ?? 0;
  }
  state.places = [...result.places];
  state.log.push([...result.places]);
  for (const land of state.land) if (land.building === 'barracks' && land.owner >= 0) land.soldiers += CAMPAIGN.barracksGive;
  state.kits = [];
  state.events = [];
  state.bets = [];
  state.phase = 'orders';
}

/** Po wynikach turnieju pomijamy rozkazy i marsz. Punkty to liczba pokonanych rywali. */
export function nextArcade(state: CampaignState): void {
  if (state.round === state.settings.rounds) {
    state.phase = 'over';
    return;
  }
  state.round++;
  state.phase = 'minigame';
  nextMinigame(state);
}

/** Marsz kilku oddziałów jednego gracza na jedną prowincję. */
type March = Army & { player: number; from: number; to: number };

/** Państwo jednego gracza w trakcie wydawania rozkazów: pieniądze już wydane, budynki stoją, a wysłane wojsko wyszło. */
export type Draft = { player: number; money: number; land: Land[]; orders: Order[]; marches: March[] };

/** Cena budynku. Każda następna fabryka jest droższa. */
export const priceOf = (land: readonly Land[], player: number, what: Building | 'fort'): number =>
  CAMPAIGN.build[what] + (what === 'factory' ? CAMPAIGN.build.more * land.filter((l) => l.owner === player && l.building === 'factory').length : 0);

/** Co można postawić na tej prowincji. Sklep zajmuje miejsce na budynek, a stolicy nie trzeba umacniać. */
export function canBuild(state: CampaignState, { player, land }: Draft, at: number, what: Building | 'fort'): boolean {
  const here = land[at];
  if (!here || here.owner !== player) return false;
  return what === 'fort' ? !here.fort && !isCapital(state, at) : !here.building && !state.shops.includes(at);
}

/** Prowincje najwyżej o tyle granic stąd, bez tej jednej. */
export function within(state: CampaignState, from: number, steps: number): number[] {
  const provinces = provincesOf(state);
  let edge = [from];
  const found = new Set(edge);
  for (let i = 0; i < steps; i++) {
    edge = edge.flatMap((id) => provinces[id]!.next.filter((n) => !found.has(n)));
    for (const id of edge) found.add(id);
  }
  found.delete(from);
  return [...found].sort((a, b) => a - b);
}

/** W co może strzelić bateria z tej prowincji. Musi stać od zeszłej rundy i strzela raz na rundę. */
export function aims(state: CampaignState, { player, orders }: Draft, from: number): number[] {
  const here = state.land[from];
  if (here?.owner !== player || here.building !== 'battery' || orders.some((o) => o.act === 'shell' && o.from === from)) return [];
  return within(state, from, CAMPAIGN.shell.range).filter((id) => state.land[id]!.owner !== player);
}

/** Rekruci stają w stolicy albo w koszarach. */
export const canRecruit = (state: CampaignState, { player, land }: Draft, at: number): boolean =>
  land[at]?.owner === player && (state.players[player]!.capital === at || land[at]!.building === 'barracks');

/** Dokąd dojdzie wojsko z tej prowincji: po własnej ziemi wszędzie, a na cudzą tylko przez granicę. Cudze stolice są nie do ruszenia. */
export function reach(state: CampaignState, { player, land }: Pick<Draft, 'player' | 'land'>, from: number): number[] {
  const provinces = provincesOf(state);
  if (land[from]?.owner !== player) return [];
  const seen = new Set([from]);
  for (const id of seen) if (land[id]!.owner === player) for (const n of provinces[id]!.next) if (land[n]!.owner === player || !isCapital(state, n)) seen.add(n);
  seen.delete(from);
  return [...seen].sort((a, b) => a - b);
}

const whole = (n: number): boolean => Number.isInteger(n) && n >= 0;

/** Dopisuje rozkaz, jeśli wolno. Rozkazy przychodzą też z sieci, więc nie wierzymy im na słowo. */
export function addOrder(state: CampaignState, draft: Draft, order: Order): boolean {
  if (draft.orders.length >= CAMPAIGN.orders) return false;
  if (order.act === 'build') {
    const price = priceOf(draft.land, draft.player, order.what);
    if (draft.money < price || !canBuild(state, draft, order.at, order.what)) return false;
    draft.money -= price;
    if (order.what === 'fort') draft.land[order.at]!.fort = true;
    else draft.land[order.at]!.building = order.what;
  } else if (order.act === 'recruit') {
    const price = order.n * CAMPAIGN.units[order.unit].price;
    if (!whole(order.n) || !order.n || draft.money < price || !canRecruit(state, draft, order.at)) return false;
    draft.money -= price;
    draft.land[order.at]![order.unit === 'tank' ? 'tanks' : 'soldiers'] += order.n;
  } else if (order.act === 'shell') {
    if (draft.money < CAMPAIGN.shell.price || !aims(state, draft, order.from).includes(order.at)) return false;
    draft.money -= CAMPAIGN.shell.price;
  } else if (order.act === 'spy') {
    if (draft.money < CAMPAIGN.spy.price || order.player === draft.player || !state.players[order.player] || draft.orders.some((o) => o.act === 'spy')) return false;
    draft.money -= CAMPAIGN.spy.price;
  } else {
    const { from, to, soldiers, tanks } = order;
    const here = draft.land[from];
    if (!here || !whole(soldiers) || !whole(tanks) || !(soldiers + tanks) || soldiers > here.soldiers || tanks > here.tanks) return false;
    if (!reach(state, draft, from).includes(to)) return false;
    here.soldiers -= soldiers;
    here.tanks -= tanks;
    draft.marches.push({ player: draft.player, from, to, soldiers, tanks });
  }
  draft.orders.push(order);
  return true;
}

/** Jak będzie wyglądało państwo po tych rozkazach. Niedozwolone po prostu przepadają. */
export function draftOf(state: CampaignState, player: number, orders: Orders): Draft {
  const draft: Draft = { player, money: state.players[player]!.money, land: state.land.map((l) => ({ ...l })), orders: [], marches: [] };
  for (const order of orders) addOrder(state, draft, order);
  return draft;
}

export const legalOrders = (state: CampaignState, player: number, orders: Orders): Orders => draftOf(state, player, orders).orders;

const { soldier, tank } = CAMPAIGN.units;
export const attackOf = ({ soldiers, tanks }: Army): number => soldiers * soldier.attack + tanks * tank.attack;
/** Siła, z jaką broni się prowincja z takim wojskiem. */
export const defenceOf = ({ soldiers, tanks, fort }: Army & { fort?: boolean }, ground: number = CAMPAIGN.ground): number => ground + soldiers * soldier.defence + tanks * tank.defence + (fort ? CAMPAIGN.fort : 0);

/** Kto przeżył: najpierw giną żołnierze, a czołg dopiero, gdy straty są tak duże jak cała jego siła. */
function survivors({ soldiers, tanks }: Army, loss: number, tough: number): Army {
  const shot = Math.min(soldiers, loss);
  return { soldiers: soldiers - shot, tanks: Math.max(0, tanks - Math.floor((loss - shot) / tough)) };
}

/**
 * Bitwa bez losowania: wygrywa większa siła, a przy równej obrońca. Przegrany traci wszystkich,
 * a zwycięzca tyle, ile wynosi połowa siły przegranego, zaokrąglona w górę. `ground` to obrona samej ziemi.
 */
export function fight(sent: Army, met: Army & { fort?: boolean }, ground?: number): { attack: number; defence: number; won: boolean; left: Army } {
  const [attack, defence] = [attackOf(sent), defenceOf(met, ground)];
  const won = attack > defence;
  const left = won ? survivors(sent, Math.ceil(defence / 2), tank.attack) : survivors(met, Math.ceil(attack / 2), tank.defence);
  return { attack, defence, won, left };
}

/** Kto bije się po kim: od ostatniego miejsca w minigrze do pierwszego. Zwycięzca wchodzi na gotowe. Remisy rozstrzyga los. */
export function marchOrder(state: CampaignState): number[] {
  return shuffle(state, state.players.map((p) => p.id)).sort((a, b) => state.places[b]! - state.places[a]!);
}

/** Wykonuje rozkazy wszystkich naraz i przechodzi do następnej rundy albo kończy kampanię. */
export function resolve(state: CampaignState, all: readonly (Orders | undefined)[]): void {
  if (state.phase !== 'orders') throw new Error('Teraz nie pora na rozkazy');
  state.events = [];
  const before = powers(state);
  const drafts = state.players.map((p) => draftOf(state, p.id, all[p.id] ?? NO_ORDERS));
  // Najpierw budowy i pobór, potem wszystkie oddziały naraz wychodzą z domu.
  for (const { player, money, land, orders } of drafts) {
    state.players[player]!.money = money;
    state.land = state.land.map((old, id) => (old.owner === player ? land[id]! : old));
    for (const order of orders) {
      if (order.act === 'build') state.events.push({ type: 'build', player, province: order.at, what: order.what });
      if (order.act === 'recruit') state.events.push({ type: 'recruit', player, province: order.at, unit: order.unit, n: order.n });
    }
  }
  const marches = drafts.flatMap((d) => d.marches);
  for (const { player, from, to, soldiers, tanks } of marches) {
    const goal = state.land[to]!;
    if (goal.owner !== player) continue;
    goal.soldiers += soldiers;
    goal.tanks += tanks;
    state.events.push({ type: 'move', player, from, province: to, soldiers, tanks });
  }
  for (const { player, orders } of drafts) for (const order of orders) if (order.act === 'shell') shell(state, player, order.from, order.at);
  const attacks = marches.filter((m) => state.land[m.to]!.owner !== m.player);
  for (const player of marchOrder(state)) {
    const mine = attacks.filter((m) => m.player === player);
    for (const to of new Set(mine.map((m) => m.to))) {
      battle(state, player, mine.filter((m) => m.to === to).map(({ from, soldiers, tanks }) => ({ from, soldiers, tanks })), to);
    }
  }

  checkTasks(state, before);
  state.history.push(powers(state));
  if (state.round === state.settings.rounds) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
    return;
  }
  for (const p of state.players) if (p.spy && p.spy.until <= state.round) p.spy = null;
  for (const { player, orders } of drafts) for (const order of orders) {
    if (order.act !== 'spy') continue;
    state.players[player]!.spy = { on: order.player, until: state.round + CAMPAIGN.spy.lasts };
    state.events.push({ type: 'spy', player, on: order.player });
  }
  state.round++;
  for (const p of state.players) if (!p.task || state.round - p.task.since >= CAMPAIGN.task.lasts) giveTask(state, p.id);
  state.phase = 'minigame';
  nextMinigame(state);
}

/** Pocisk burzy mur, a gdzie muru nie ma, zabiera żołnierzy. Czołgom nic nie robi. */
function shell(state: CampaignState, player: number, from: number, province: number): void {
  const land = state.land[province]!;
  const { owner, fort } = land;
  const killed = fort ? 0 : Math.min(land.soldiers, CAMPAIGN.shell.kills);
  land.fort = false;
  land.soldiers -= killed;
  state.land[from]!.lit = state.round + CAMPAIGN.shell.seen;
  if (fort && owner >= 0) state.players[player]!.service.forts++;
  if (owner >= 0) state.players[owner]!.service.dead += killed;
  state.events.push({ type: 'shell', player, from, province, owner, fort, killed });
}

function battle(state: CampaignState, player: number, parts: ({ from: number } & Army)[], province: number): void {
  const sent: Army = { soldiers: parts.reduce((n, m) => n + m.soldiers, 0), tanks: parts.reduce((n, m) => n + m.tanks, 0) };
  const land = state.land[province]!;
  const { owner, fort, building } = land;
  const met: Army = { soldiers: land.soldiers, tanks: land.tanks };
  // Kto wszedł tu przed chwilą, nie zdążył się okopać. Dlatego zwycięzca minigry, który bije się ostatni, ma na spornej ziemi przewagę.
  const fresh = state.events.some((e) => e.type === 'battle' && e.won && e.province === province);
  const { attack, defence, won, left } = fight(sent, land, fresh ? 0 : undefined);
  const attacker = state.players[player]!.service;
  const defender = state.players[owner]?.service;
  attacker.dead += unitsOf(sent) - (won ? unitsOf(left) : 0);
  if (defender) defender.dead += unitsOf(met) - (won ? 0 : unitsOf(left));
  // Wygrana liczy się tylko wtedy, gdy po drugiej stronie ktoś był. Bicie miejscowych to nie wojna.
  if (won && defender && unitsOf(met)) attacker.battles++;
  if (!won && defender) defender.battles++;
  if (won) {
    if (defender) {
      attacker.taken++;
      defender.given++;
      if (fort) attacker.forts++;
    }
    // Budynek przechodzi na zdobywcę, a fortyfikacje trzeba stawiać od nowa.
    Object.assign(land, { owner: player, fort: false });
  }
  Object.assign(land, left);
  state.events.push({ type: 'battle', player, parts, province, owner, attack, defence, won, sent, met, left, fort, building });
}

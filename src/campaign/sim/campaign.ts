import { nextRandom } from '../../sim/rng.ts';
import { ITEM_KINDS } from '../data/items.ts';
import { CONSOLATION, GOLD, isGold, type Medal } from '../data/medals.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { attacksFor, CAMPAIGN, DEFAULTS, payFor } from '../data/rules.ts';
import { mapCount, mapOf, seatsOf, shopsOf, type Province } from './map.ts';
import type { Award, Buy, CampaignState, Country, Item, ItemUse, MinigameResult, Orders } from './types.ts';

type Random = { rng: number };

export const NO_ORDERS: Orders = { attacks: [], items: [] };

const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(nextRandom(random) * list.length)]!;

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

/** Mapę losuje samo ziarno, więc przy innej liczbie graczy jest ta sama. */
export function createCampaign(players: number, seed: number, map = Math.floor(nextRandom({ rng: seed ^ 0x2f6b1d }) * mapCount()), settings = DEFAULTS): CampaignState {
  if (!(players >= CAMPAIGN.minPlayers && players <= CAMPAIGN.maxPlayers)) throw new Error(`Kampania jest dla ${CAMPAIGN.minPlayers}–${CAMPAIGN.maxPlayers} graczy`);
  const { provinces } = mapOf(map);
  const state: CampaignState = {
    version: 4,
    settings,
    map,
    round: 1,
    phase: 'minigame',
    rng: seed | 0,
    players: [],
    owner: provinces.map(() => -1),
    fence: provinces.map(() => false),
    crates: [],
    shops: [],
    stock: 'shield',
    kits: [],
    minigame: 0,
    bag: [],
    places: [],
    attacks: [],
    history: [],
    events: [],
  };
  shuffle(state, seatsOf(map, players)).forEach((capital, id) => {
    state.players.push({ id, capital, items: [], money: CAMPAIGN.startMoney, service: { minigames: 0, seconds: 0, lasts: 0, hits: 0, falls: 0, hats: 0, taken: 0, given: 0, fences: 0, mines: 0 } });
    state.owner[capital] = id;
  });
  state.minigame = drawMinigame(state);
  if (settings.shops && !settings.arcade) state.shops = shopsOf(map, players);
  state.stock = pick(state, ITEM_KINDS);
  dropCrates(state);
  return state;
}

/** Losuje jak z worka: nic nie wróci, dopóki nie zagracie we wszystko. Na wierzchu leży po jednej minigrze z każdego rodzaju. */
function drawMinigame(state: CampaignState): number {
  if (state.round === 1) {
    const drawn = shuffle(state, [...MINIGAMES.keys()].filter((id) => !state.settings.excluded.includes(id)));
    const isFirst = (id: number, i: number) => drawn.findIndex((other) => MINIGAMES[other]!.kind === MINIGAMES[id]!.kind) === i;
    // Bierze się od końca.
    state.bag = [...drawn.filter((id, i) => !isFirst(id, i)), ...drawn.filter(isFirst)];
  }
  return state.bag.pop()!;
}

export const landOf = (state: CampaignState, player: number): number[] =>
  state.owner.flatMap((owner, id) => (owner === player ? [id] : []));

export const sizes = (state: CampaignState): number[] =>
  state.players.map((p) => state.owner.reduce((sum, o) => sum + (o === p.id ? 1 : 0), 0));

export const isCapital = (state: CampaignState, province: number): boolean =>
  state.players.some((p) => p.capital === province);

/** Tabela państw. Złote medale liczą się jak ziemia. Przy remisie decyduje lepsze miejsce w ostatniej minigrze. */
export function ranking(state: CampaignState, awards: readonly Award[] = medals(state)): { player: number; land: number; gold: number; total: number; place: number }[] {
  const land = sizes(state);
  const last = (id: number) => state.places[id] ?? 1;
  const rows = state.players.map((p) => {
    if (state.settings.arcade) return { player: p.id, land: 0, gold: 0, total: p.service.minigames, place: 1 };
    const gold = awards.filter((a) => a.player === p.id && isGold(a.medal)).length;
    return { player: p.id, land: land[p.id]!, gold, total: land[p.id]! + gold * CAMPAIGN.medalLand, place: 1 };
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
  mine: ({ service }) => service.mines,
  hats: ({ service }) => service.hats,
  saver: ({ items }) => items.length,
  second: ({ service }) => service.seconds,
  hospital: ({ service }) => service.falls,
  generous: ({ service }) => service.given,
  last: ({ service }) => service.lasts,
  fence: ({ service }) => service.fences,
  presence: () => 1,
};

/**
 * Medale w kolejności rozdawania: najpierw pocieszenia, na końcu trzy złote. Przed końcem wojny nie ma żadnego.
 * Pocieszenie dostaje każdy, kto nie ma złotego, zawsze jedno. Remis o medal wygrywa mniejsze państwo.
 */
export function medals(state: CampaignState): Award[] {
  if (state.phase !== 'over') return [];
  const land = sizes(state);
  const best = (medal: Medal, among: readonly Country[]): Award | null => {
    const [first] = [...among].sort((a, b) => MERIT[medal](b) - MERIT[medal](a) || land[a.id]! - land[b.id]! || a.id - b.id);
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

function dropCrates(state: CampaignState): void {
  const provinces = provincesOf(state);
  const land = sizes(state);
  const smallest = Math.min(...land);
  const free = (id: number) => !isCapital(state, id) && !state.shops.includes(id) && !state.crates.some((c) => c.province === id);
  for (let i = 0; i < CAMPAIGN.cratesFor(state.players.length); i++) {
    let places = provinces.map((p) => p.id).filter(free);
    if (i === 0) {
      // Pierwsza skrzynia ląduje pod nosem kogoś, komu idzie najgorzej.
      const poor = pick(state, state.players.filter((p) => land[p.id] === smallest));
      const near = places.filter((id) => state.owner[id] !== poor.id && provinces[id]!.next.some((n) => state.owner[n] === poor.id));
      if (near.length) places = near;
    }
    if (!places.length) return;
    const crate = { province: pick(state, places), item: pick(state, ITEM_KINDS) };
    state.crates.push(crate);
    state.events.push({ type: 'crate', ...crate });
  }
}

/** Sklep, w którym ten gracz może kupować: na jego ziemi albo tuż za granicą. Najpierw taki, w którym nikt nie weźmie haraczu. Bez dojścia -1. */
export function shopFor(state: CampaignState, player: number): number {
  const open = state.shops.filter((id) => state.owner[id] === player || provincesOf(state)[id]!.next.some((n) => state.owner[n] === player));
  return open.find((id) => state.owner[id] === player) ?? open.find((id) => state.owner[id]! < 0) ?? open[0] ?? -1;
}

/** Czy tego gracza stać na ten zakup i czy ma gdzie go zrobić. */
export function canBuy(state: CampaignState, player: number, buy: Buy): boolean {
  const country = state.players[player];
  if (!country || state.phase !== 'minigame' || state.kits.length || shopFor(state, player) < 0) return false;
  if (buy.what === 'soup' && !state.settings.soup) return false;
  if (country.money < CAMPAIGN.prices[buy.what]) return false;
  if (buy.what === 'item') return country.items.length < CAMPAIGN.maxItems;
  return buy.what === 'gear' || (buy.player !== player && state.players[buy.player] !== undefined);
}

/** Zamyka sklepy przed minigrą: pobiera pieniądze, oddaje haracz i zapisuje, kto z czym wchodzi do gry. */
export function shop(state: CampaignState, buys: readonly (Buy | null | undefined)[]): void {
  if (state.phase !== 'minigame' || state.kits.length) throw new Error('Sklepy są już zamknięte');
  // Każdy płaci tym, co miał przed zakupami. Haracz przyda się dopiero w następnej rundzie.
  const legal = state.players.map((p) => {
    const buy = buys[p.id];
    return buy && canBuy(state, p.id, buy) ? buy : null;
  });
  state.kits = state.players.map(() => ({ gear: false, soup: 0 }));
  state.events = [];
  for (const [player, buy] of legal.entries()) {
    if (!buy) continue;
    const at = shopFor(state, player);
    const owner = state.owner[at] === player ? -1 : state.owner[at]!;
    state.players[player]!.money -= CAMPAIGN.prices[buy.what];
    if (owner >= 0) state.players[owner]!.money += CAMPAIGN.tax;
    if (buy.what === 'gear') state.kits[player]!.gear = true;
    else if (buy.what === 'item') state.players[player]!.items.push(state.stock);
    else state.kits[buy.player]!.soup = Math.min(CAMPAIGN.maxSoup, state.kits[buy.player]!.soup + 1);
    state.events.push({ type: 'buy', player, buy, shop: at, owner });
  }
}

/** Wpisuje wynik minigry, wypłaca żołd i rozdaje ataki. */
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
    country.money += payFor(place, n);
    service.minigames += result.places.filter((p) => p > place).length;
    if (place === 2) service.seconds++;
    if (place === last && last > 1) service.lasts++;
    service.hits += hits[id] ?? 0;
    service.falls += falls[id] ?? 0;
    service.hats += tally?.[id]!.hats ?? 0;
  }
  state.places = [...result.places];
  state.attacks = state.places.map((place) => attacksFor(place, n));
  state.kits = [];
  state.events = [];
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
  state.minigame = drawMinigame(state);
}

/** Czy ten przedmiot można położyć w tym miejscu. */
export function canUse(state: CampaignState, player: number, use: ItemUse): boolean {
  if (!state.players[player]?.items.includes(use.item)) return false;
  if (use.item === 'choice') return state.round < state.settings.rounds && state.bag.includes(use.minigame);
  const owner = state.owner[use.province];
  if (owner === undefined || isCapital(state, use.province)) return false;
  return use.item === 'drop' ? owner !== player : owner === player;
}

/** Prowincje, które można teraz wskazać jako następny cel ataku. */
export function targets(state: CampaignState, player: number, orders: Orders): number[] {
  if (orders.attacks.length >= (state.attacks[player] ?? 0)) return [];
  const taken = plannedLand(state, orders);
  const reach = (id: number) => state.owner[id] === player || taken.includes(id);
  return provincesOf(state).filter((p) => !reach(p.id) && !isCapital(state, p.id) && p.next.some(reach)).map((p) => p.id);
}

/** Prowincje, które te rozkazy zajmą, jeśli nikt nie przeszkodzi. */
export function plannedLand(state: CampaignState, orders: Orders): number[] {
  const hits = [...orders.items.flatMap((use) => (use.item === 'drop' ? [use.province] : [])), ...orders.attacks];
  return [...new Set(hits)].filter((id) => hits.filter((h) => h === id).length > (state.fence[id] ? 1 : 0));
}

/** Zostawia tylko to, co wolno. Rozkazy przyjdą kiedyś z sieci, więc nie wierzymy im na słowo. */
export function legalOrders(state: CampaignState, player: number, orders: Orders): Orders {
  const legal: Orders = { attacks: [], items: [] };
  const left = [...(state.players[player]?.items ?? [])];
  for (const use of orders.items) {
    const at = left.indexOf(use.item);
    if (at < 0 || !canUse(state, player, use)) continue;
    // Jedna prowincja to jedna niespodzianka.
    if (use.item !== 'choice' && legal.items.some((u) => u.item !== 'choice' && u.province === use.province)) continue;
    left.splice(at, 1);
    legal.items.push(use);
  }
  for (const id of orders.attacks) if (targets(state, player, legal).includes(id)) legal.attacks.push(id);
  return legal;
}

/** Kto rusza po kim: od ostatniego miejsca w minigrze do pierwszego. Remisy rozstrzyga los. */
export function marchOrder(state: CampaignState): number[] {
  return shuffle(state, state.players.map((p) => p.id)).sort((a, b) => state.places[b]! - state.places[a]!);
}

/** Wykonuje rozkazy wszystkich naraz i przechodzi do następnej rundy albo kończy kampanię. */
export function resolve(state: CampaignState, all: readonly (Orders | undefined)[]): void {
  if (state.phase !== 'orders') throw new Error('Teraz nie pora na rozkazy');
  state.events = [];
  const provinces = provincesOf(state);
  const orders = state.players.map((p) => legalOrders(state, p.id, all[p.id] ?? NO_ORDERS));
  const shields = new Set<number>();
  const traps = new Set<number>();
  const choices: { player: number; minigame: number }[] = [];
  for (const { id, items } of state.players) {
    for (const use of orders[id]!.items) {
      items.splice(items.indexOf(use.item), 1);
      if (use.item === 'shield') shields.add(use.province);
      if (use.item === 'trap') traps.add(use.province);
      if (use.item === 'choice') choices.push({ player: id, minigame: use.minigame });
    }
  }

  const touched = new Set<number>();
  for (const player of marchOrder(state)) {
    const mine = orders[player]!;
    const route = [
      ...mine.items.flatMap((use) => (use.item === 'drop' ? [{ province: use.province, dropped: true }] : [])),
      ...mine.attacks.map((province) => ({ province, dropped: false })),
    ];
    for (const [i, { province, dropped }] of route.entries()) {
      const owner = state.owner[province]!;
      if (owner === player) {
        state.events.push({ type: 'spare', player, province });
      } else if (!dropped && !provinces[province]!.next.some((id) => state.owner[id] === player)) {
        state.events.push({ type: 'cutoff', player, province });
      } else if (shields.has(province)) {
        state.events.push({ type: 'blocked', player, province, owner });
      } else if (traps.delete(province)) {
        state.players[player]!.service.mines++;
        state.events.push({ type: 'trapped', player, province, owner, lost: route.length - i - 1 });
        break;
      } else if (state.fence[province]) {
        state.fence[province] = false;
        touched.add(province);
        state.players[player]!.service.fences++;
        state.events.push({ type: 'breach', player, province, owner });
      } else {
        touched.add(province);
        state.owner[province] = player;
        if (owner >= 0) {
          state.players[player]!.service.taken++;
          state.players[owner]!.service.given++;
        }
        state.events.push({ type: 'take', player, province, from: owner, dropped });
      }
    }
  }

  // Płot staje tam, gdzie przez całą rundę nikt nie wszedł. Stolica go nie potrzebuje.
  state.fence = provinces.map(({ id }) => state.owner[id]! >= 0 && !touched.has(id) && !isCapital(state, id));
  openCrates(state);
  state.history.push(sizes(state));
  if (state.round === state.settings.rounds) {
    state.phase = 'over';
    state.events.push({ type: 'over' });
    return;
  }
  state.round++;
  state.phase = 'minigame';
  if (choices.length) {
    // Gdy wybiera kilka osób naraz, los wskazuje jedną.
    const choice = pick(state, choices);
    state.minigame = choice.minigame;
    state.bag = state.bag.filter((id) => id !== choice.minigame);
    state.events.push({ type: 'choice', ...choice });
  } else state.minigame = drawMinigame(state);
  const last = state.round === state.settings.rounds;
  // W ostatniej rundzie nie ma już następnej minigry do wybrania.
  state.stock = pick(state, ITEM_KINDS.filter((item) => !last || item !== 'choice'));
  // Skrzynia z ostatniej rundy nie miałaby już zastosowania.
  if (!last) dropCrates(state);
}

/** Skrzynię bierze ten, kto po wszystkich atakach trzyma prowincję, na której stoi. */
function openCrates(state: CampaignState): void {
  const left: CampaignState['crates'] = [];
  for (const crate of state.crates) {
    const owner = state.players[state.owner[crate.province]!];
    if (!owner) {
      left.push(crate);
    } else if (owner.items.length >= CAMPAIGN.maxItems) {
      left.push(crate);
      state.events.push({ type: 'full', player: owner.id, province: crate.province });
    } else {
      owner.items.push(crate.item);
      state.events.push({ type: 'item', player: owner.id, province: crate.province, item: crate.item as Item });
    }
  }
  state.crates = left;
}

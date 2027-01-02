import { nextRandom } from '../../sim/rng.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { addOrder, aims, armyOf, attackOf, canBet, canBuild, canBuy, canRecruit, count, defenceOf, draftOf, fight, isCapital, landOf, powers, priceOf, provincesOf, reach, unitsOf, upkeepFor, within, type Draft } from './campaign.ts';
import { foggy } from './fog.ts';
import type { Army, Buy, CampaignState, Order, Orders } from './types.ts';

/** Głowa jednego bota. Osobna od stanu kampanii, bo gracz też nie zapisuje swoich myśli w grze. */
export type CampaignBot = {
  rng: number;
  /** 0 klika na oślep, 1 gra rozsądnie. */
  wits: number;
  /** Ile razy kto zabrał mi ziemię w ostatniej rundzie. */
  grudge: number[];
  /** Tylko do pomiarów: nic nie robi, nie atakuje graczy, niczego nie buduje, tylko buduje, ciągle szpieguje, ciągle strzela z baterii albo nie robi ani jednego, ani drugiego. */
  style?: Style | undefined;
};
export type Style = 'idle' | 'peaceful' | 'warlord' | 'builder' | 'spy' | 'gunner' | 'plain';

export const createCampaignBot = (seed: number, wits = 1, style?: Style): CampaignBot => ({ rng: seed | 0, wits, grudge: [], style });

/** Bot zapamiętuje, kto go okradł. Wołaj po każdym `resolve`. */
export function remember(bot: CampaignBot, state: CampaignState, player: number): void {
  bot.grudge = state.players.map((p) =>
    state.events.filter((e) => e.type === 'battle' && e.won && e.player === p.id && e.owner === player).length);
}

/** Zakup bota przed minigrą. Grochówkę dostaje ten, kto jest najpotężniejszy albo ostatnio go okradł. */
export function botBuy(bot: CampaignBot, state: CampaignState, player: number): Buy | null {
  const power = powers(state);
  const options: Buy[] = [{ what: 'gear' }, ...state.players.map((p): Buy => ({ what: 'soup', player: p.id }))];
  let best: Buy | null = null;
  // Poniżej tej wartości woli odłożyć pieniądze na wojnę.
  let score = 0.9;
  for (const buy of options) {
    if (!canBuy(state, player, buy)) continue;
    const spare = 0.06 * (state.players[player]!.money - CAMPAIGN.prices[buy.what]);
    const worth = buy.what === 'gear' ? 0.75 : 0.2 + 0.03 * (power[buy.player]! - power[player]!) + 0.25 * (bot.grudge[buy.player] ?? 0);
    const value = (worth + spare) * bot.wits + nextRandom(bot) * (1.1 - 0.6 * bot.wits);
    if (value > score) [best, score] = [buy, value];
  }
  return best;
}

/** Zakład bota: najczęściej na kogoś, komu dotąd szło najgorzej. Nie stawia ostatnich pieniędzy i nie co rundę. -1 znaczy, że nie stawia. */
export function botBet(bot: CampaignBot, state: CampaignState, player: number, buy: Buy | null): number {
  const spent = buy ? CAMPAIGN.prices[buy.what] : 0;
  const keen = nextRandom(bot);
  if (keen > 0.45 || state.players[player]!.money - spent < 5) return -1;
  let [best, score] = [-1, -Infinity];
  for (const { id } of state.players) {
    if (!canBet(state, player, id, spent)) continue;
    const average = state.log.reduce((sum, places) => sum + places[id]!, 0) / Math.max(1, state.log.length);
    const value = (average / state.players.length) * bot.wits + nextRandom(bot) * 0.5;
    if (value > score) [best, score] = [id, value];
  }
  return best;
}

/** Rozkazy na oślep, ale zgodne z zasadami. */
function blindOrders(bot: CampaignBot, state: CampaignState, draft: Draft): void {
  const any = <T>(list: readonly T[]): T | undefined => list[Math.floor(nextRandom(bot) * list.length)];
  for (let tries = 0; tries < 12 && draft.orders.length < CAMPAIGN.orders; tries++) {
    const at = any(landOf(state, draft.player))!;
    const what = Math.floor(nextRandom(bot) * 5);
    if (what < 3) addOrder(state, draft, { act: 'build', what: (['factory', 'barracks', 'fort'] as const)[what]!, at });
    else if (what === 3) addOrder(state, draft, { act: 'recruit', unit: any(['soldier', 'tank'] as const)!, n: 1 + Math.floor(nextRandom(bot) * 4), at: state.players[draft.player]!.capital });
    else {
      const to = any(reach(state, draft, at));
      const here = draft.land[at]!;
      if (to !== undefined) addOrder(state, draft, { act: 'march', from: at, to, soldiers: Math.ceil(nextRandom(bot) * here.soldiers), tanks: here.tanks });
    }
  }
}

/**
 * Bot liczy w punktach potęgi. Po kolei wybiera najlepszy następny ruch: atak, atak z poborem przed nim,
 * budowę, umocnienie albo wzmocnienie granicy, i dopisuje go, dopóki ma rozkazy i dopóki coś się opłaca.
 * Widzi tyle co człowiek: resztę zgaduje. `plan` to rozkazy tego, u kogo siedzi jego szpieg.
 */
export function botOrders(bot: CampaignBot, truth: CampaignState, player: number, plan: Orders = []): Orders {
  const state = foggy(truth, player);
  const draft = draftOf(state, player, []);
  if (bot.style === 'idle') return [];
  if (bot.wits < 0.5) {
    blindOrders(bot, state, draft);
    return draft.orders;
  }
  const provinces = provincesOf(state);
  const { power, units, build, factoryPay, barracksGive, shell, spy, task: reward } = CAMPAIGN;
  const all = powers(truth);
  const top = Math.max(...all);
  const task = state.players[player]!.task;
  const left = state.settings.rounds - state.round;
  /** Ile punktów jest warta złotówka. W ostatniej rundzie pieniądze już się nie przydadzą. */
  const coin = left ? 0.45 : 0.02;
  const prize = power.task + reward.pay * coin;
  const noise = () => 0.75 + nextRandom(bot) * 0.5;
  const strongest = Math.max(...all.filter((_, id) => id !== player));

  // Szpieg widzi same strzałki, bez liczb, więc zakłada, że idą wszyscy, którzy tam stoją.
  const spied = state.players[player]!.spy?.on ?? -1;
  const coming = new Map<number, number>();
  for (const order of plan) {
    if (order.act !== 'march') continue;
    const force = attackOf(state.land[order.from]!);
    if (state.land[order.to]!.owner !== spied) coming.set(order.to, (coming.get(order.to) ?? 0) + force);
    else Object.assign(draft.land[order.to]!, { soldiers: draft.land[order.to]!.soldiers + state.land[order.from]!.soldiers, tanks: draft.land[order.to]!.tanks + state.land[order.from]!.tanks });
    Object.assign(draft.land[order.from]!, { soldiers: 0, tanks: 0 });
  }

  /** Siła, z jaką rywale mogą przyjść na tę prowincję. Rzadko posyłają wszystko w jedno miejsce. */
  const threat = (id: number): number => {
    const rivals = new Set(provinces[id]!.next.map((n) => draft.land[n]!.owner).filter((o) => o >= 0 && o !== player && !(plan.length && o === spied)));
    let most = coming.get(id) ?? 0;
    for (const rival of rivals) most = Math.max(most, state.land.reduce((sum, l) => sum + (l.owner === rival ? attackOf(l) : 0), 0) * 0.45 + 1);
    return isCapital(state, id) ? 0 : most;
  };
  /** Szansa, że prowincja z taką obroną przetrwa rundę. */
  const safety = (id: number, defence: number): number => {
    const danger = threat(id);
    const sure = coming.get(id);
    if (sure !== undefined && danger === sure) return defence >= sure ? 0.95 : 0.1;
    return danger ? (defence + 0.6) / (defence + 0.6 + danger * 0.55) : 1;
  };
  const worth = (id: number): number => {
    const { building } = draft.land[id]!;
    const pay = building === 'factory' ? power.factory + factoryPay * left * coin : building === 'barracks' ? barracksGive * left * coin * 0.7 : 0;
    return power.land + pay + (state.shops.includes(id) ? 0.4 : 0);
  };

  /** Ile boli strata tej prowincji. Kto ma zadanie „nic nie strać”, temu bardziej. */
  const dear = (id: number): number => worth(id) + (task?.key === 'hold' ? prize : 0);

  type Plan = { value: number; orders: Order[] };
  const plans = (): Plan[] => {
    const found: Plan[] = [];
    const { land, money } = draft;
    const free = CAMPAIGN.orders - draft.orders.length;
    const mine = land.flatMap((l, id) => (l.owner === player ? [id] : []));
    const cost = (units: number) => (upkeepFor(armyOf(state, player) + units) - upkeepFor(armyOf(state, player))) * left * coin * 0.5;

    // Ataki. Zapas na niespodzianki jest za każdym razem inny, więc bot nie jest do przewidzenia.
    const goals = new Set(mine.flatMap((id) => (id === mine[0] || isCapital(state, id) ? reach(state, draft, id) : [])).filter((id) => land[id]!.owner !== player));
    for (const id of mine) for (const n of provinces[id]!.next) if (land[n]!.owner !== player && !isCapital(state, n)) goals.add(n);
    for (const to of goals) {
      if (draft.marches.some((m) => m.to === to)) continue;
      const goal = land[to]!;
      const rival = goal.owner;
      if ((bot.style === 'peaceful' && rival >= 0) || bot.style === 'builder') continue;
      const defence = defenceOf(goal);
      const full = defence + 1 + (rival < 0 ? 0 : Math.floor(nextRandom(bot) * 3));
      let gain = worth(to);
      if (rival >= 0) {
        gain += (all[rival] === top ? 1.1 : 0) + 0.05 * (all[rival]! - all[player]!) + 0.5 * (bot.grudge[rival] ?? 0) + (unitsOf(goal) ? power.battle : 0);
        if (task?.key === 'rival' && task.n === rival) gain += prize;
        if (task?.key === 'factory' && goal.building === 'factory') gain += prize;
        if (task?.key === 'leader' && all[rival] === strongest && unitsOf(goal)) gain += prize;
      }
      if (task?.key === 'take') gain += prize;
      if (task?.key === 'coast' && provinces[to]!.coast) gain += prize / 2;
      // Najpierw ostrzał: mur padnie albo zginie dwóch, więc potem wystarczy mniej ludzi.
      const gun = bot.style !== 'plain' && free > 1 && money >= shell.price && (goal.fort || goal.soldiers) ? mine.find((id) => aims(state, draft, id).includes(to)) : undefined;
      const hits = goal.fort ? CAMPAIGN.fort : Math.min(goal.soldiers, shell.kills);
      const softer = goal.fort ? { ...goal, fort: false } : { ...goal, soldiers: goal.soldiers - hits };
      for (const shot of gun === undefined ? [false] : [false, true]) for (const from of mine) {
        const here = land[from]!;
        if (!reach(state, draft, from).includes(to)) continue;
        const [goal, need, money] = shot ? [softer, full - hits, draft.money - shell.price] : [land[to]!, full, draft.money];
        const recruits = canRecruit(state, draft, from) && free > (shot ? 2 : 1);
        const missing = Math.max(0, need - attackOf(here));
        const tanks = recruits && missing ? Math.min(Math.floor(money / units.tank.price), Math.ceil(missing / units.tank.attack)) : 0;
        const soldiers = recruits && missing ? missing : 0;
        // Brakującą siłę dokupuje czołgami albo żołnierzami, czym wyjdzie.
        const hire: { unit: 'soldier' | 'tank'; n: number } | null = !missing ? null : tanks * units.tank.attack >= missing && (missing > 2 || nextRandom(bot) < 0.4) ? { unit: 'tank', n: tanks } : soldiers && soldiers <= money ? { unit: 'soldier', n: soldiers } : null;
        if (missing && !hire) continue;
        const pool: Army = { soldiers: here.soldiers + (hire?.unit === 'soldier' ? hire.n : 0), tanks: here.tanks + (hire?.unit === 'tank' ? hire.n : 0) };
        // Ze stolicy idą wszyscy, bo jej nikt nie zabierze. Z granicy tylko tylu, ilu trzeba.
        const sent = { ...pool };
        if (!isCapital(state, from) && threat(from)) {
          while (sent.soldiers && attackOf(sent) > need) sent.soldiers--;
        }
        const result = fight(sent, goal);
        if (!result.won) continue;
        const stays = { soldiers: pool.soldiers - sent.soldiers, tanks: pool.tanks - sent.tanks, fort: here.fort };
        const risk = isCapital(state, from) ? 0 : dear(from) * (safety(from, defenceOf(here)) - safety(from, defenceOf(stays)));
        const lost = (unitsOf(sent) - unitsOf(result.left)) * coin;
        const price = hire ? hire.n * units[hire.unit].price * coin : 0;
        const value = gain * (0.35 + 0.65 * safety(to, defenceOf(result.left))) * (rival < 0 ? 1 : 0.85) - risk - lost - price * 0.8 - (hire ? cost(hire.n) : 0) - (shot ? shell.price * coin : 0);
        const orders: Order[] = [{ act: 'march', from, to, ...sent }];
        if (hire) orders.unshift({ act: 'recruit', at: from, ...hire });
        if (shot) orders.unshift({ act: 'shell', from: gun!, at: to });
        found.push({ value: value * noise(), orders });
      }
    }

    // Budowy. Fabryka najlepiej z dala od granicy, a koszary tam, gdzie się walczy.
    for (const at of bot.style === 'warlord' ? [] : mine) {
      const calm = safety(at, defenceOf(land[at]!));
      const tasked = task?.key === 'build' && !draft.orders.some((o) => o.act === 'build') ? prize : 0;
      if (canBuild(state, draft, at, 'factory')) {
        const price = priceOf(land, player, 'factory');
        if (price <= money) found.push({ value: ((power.factory + factoryPay * left * coin) * (0.4 + 0.6 * calm) - price * coin * 0.9 + tasked) * noise(), orders: [{ act: 'build', what: 'factory', at }] });
      }
      if (canBuild(state, draft, at, 'barracks') && build.barracks <= money && count(state, player, 'barracks') < 2) {
        found.push({ value: (barracksGive * left * coin * 0.62 * (0.5 + 0.5 * calm) - build.barracks * coin + tasked) * noise(), orders: [{ act: 'build', what: 'barracks', at }] });
      }
      if (bot.style !== 'plain' && canBuild(state, draft, at, 'battery') && build.battery <= money && !count(state, player, 'battery') && !draft.orders.some((o) => o.act === 'build' && o.what === 'battery')) {
        const near = within(state, at, shell.range).filter((id) => land[id]!.owner >= 0 && land[id]!.owner !== player).length;
        const value = (bot.style === 'gunner' ? 3 : 0) + 0.085 * left * Math.min(8, near) * (0.5 + 0.5 * calm) - build.battery * coin;
        found.push({ value: (value + tasked) * noise(), orders: [{ act: 'build', what: 'battery', at }] });
      }
      if (canBuild(state, draft, at, 'fort') && build.fort <= money && threat(at)) {
        const held = defenceOf(land[at]!);
        found.push({ value: (dear(at) * (safety(at, held + CAMPAIGN.fort) - safety(at, held)) * (1 + 0.25 * left) - build.fort * coin + tasked) * noise(), orders: [{ act: 'build', what: 'fort', at }] });
      }
    }

    // Sam ostrzał: uszczupla tego, kto stoi pod granicą, albo otwiera mur na następną rundę.
    if (money >= shell.price && bot.style !== 'plain') for (const from of mine) for (const at of aims(state, draft, from)) {
      const goal = land[at]!;
      const killed = goal.fort ? 0 : Math.min(goal.soldiers, shell.kills);
      if (goal.owner < 0 || (!goal.fort && !killed)) continue;
      const close = provinces[at]!.next.some((n) => land[n]!.owner === player);
      const value = (goal.fort ? build.fort * 0.7 : killed * 1.1) * coin + (close ? 0.25 : 0) + (all[goal.owner] === strongest ? 0.2 : 0) - shell.price * coin - (bot.style === 'gunner' ? 0 : 0.35);
      found.push({ value: value * noise(), orders: [{ act: 'shell', from, at }] });
    }

    // Szpieg do najgroźniejszego sąsiada.
    if (left > 1 && money >= spy.price && bot.style !== 'plain' && !state.players[player]!.spy && !draft.orders.some((o) => o.act === 'spy')) {
      const rivals = new Set(mine.flatMap((id) => provinces[id]!.next.map((n) => land[n]!.owner)).filter((o) => o >= 0 && o !== player));
      for (const rival of rivals) {
        const value = bot.style === 'spy' ? 10 : 0.5 + 0.04 * (all[rival]! - all[player]!) + 0.25 * (bot.grudge[rival] ?? 0);
        found.push({ value: (value - spy.price * coin * 0.5) * noise(), orders: [{ act: 'spy', player: rival }] });
      }
    }

    // Wzmocnienie granicy: ze stolicy na najcenniejszą zagrożoną prowincję.
    const home = land[state.players[player]!.capital]!;
    if (unitsOf(home)) {
      const from = state.players[player]!.capital;
      const near = reach(state, draft, from);
      for (const to of mine) {
        if (to === from || !near.includes(to) || !threat(to) || draft.marches.some((m) => m.to === to)) continue;
        const now = defenceOf(land[to]!);
        found.push({ value: dear(to) * (safety(to, now + defenceOf(home)) - safety(to, now)) * 0.9 * noise(), orders: [{ act: 'march', from, to, soldiers: home.soldiers, tanks: home.tanks }] });
      }
    }

    // Pobór na zapas, gdy zadanie każe mieć armię.
    const at = state.players[player]!.capital;
    const missing = task?.key === 'muster' ? task.n - armyOf(state, player) : task?.key === 'army' ? Math.max(...state.players.map((p) => armyOf(state, p.id))) + 2 - armyOf(state, player) : 0;
    if (missing > 0 && missing <= money) found.push({ value: (prize - missing * units.soldier.price * coin * 0.6 - cost(missing)) * noise(), orders: [{ act: 'recruit', unit: 'soldier', n: missing, at }] });
    const tanks = task?.key === 'tanks' ? task.n - mine.reduce((n, id) => n + land[id]!.tanks, 0) : 0;
    if (tanks > 0 && tanks * units.tank.price <= money) found.push({ value: (prize - tanks * coin * 1.2) * noise(), orders: [{ act: 'recruit', unit: 'tank', n: tanks, at }] });
    return found.filter((p) => p.orders.length <= free);
  };

  while (draft.orders.length < CAMPAIGN.orders) {
    let best: Plan | null = null;
    // Dwa rozkazy muszą dać wyraźnie więcej niż jeden.
    const rate = (p: Plan) => p.value * [1, 0.72, 0.55][p.orders.length - 1]!;
    for (const plan of plans()) if (plan.value > 0.15 && (!best || rate(plan) > rate(best))) best = plan;
    if (!best) break;
    // Kto ma za dużo pieniędzy, od razu posyła więcej ludzi, niż trzeba.
    const [hire, march] = best.orders.slice(-2);
    if (hire?.act === 'recruit' && march?.act === 'march' && hire.unit === 'soldier') {
      const extra = Math.max(0, Math.floor((draft.money - hire.n - 4) / 2));
      hire.n += extra;
      march.soldiers += extra;
    }
    for (const order of best.orders) addOrder(state, draft, order);
  }
  // Został rozkaz i pieniądze: rekruci zawsze się przydadzą, chyba że wojna się kończy.
  const spare = Math.min(draft.money - 3, CAMPAIGN.upkeep.free + 2 - armyOf(state, player));
  if (left && spare > 0) addOrder(state, draft, { act: 'recruit', unit: 'soldier', n: spare, at: state.players[player]!.capital });
  return draft.orders;
}

/**
 * Rozkazy na koniec rundy. `plans` to rozkazy botów ułożone na początku, a `given` rozkazy ludzi; null znaczy, że decyduje bot.
 * Bot ze szpiegiem układa swoje jeszcze raz, gdy widać już strzałki tego, kogo podgląda.
 */
export function finalOrders(bots: readonly CampaignBot[], state: CampaignState, plans: readonly Orders[], given: readonly (Orders | null | undefined)[] = []): Orders[] {
  const first = bots.map((_, id) => given[id] ?? plans[id]!);
  return first.map((orders, id) => {
    const on = state.players[id]!.spy?.on;
    return given[id] || on === undefined ? orders : botOrders(bots[id]!, state, id, first[on]);
  });
}
export const botPlans = (bots: readonly CampaignBot[], state: CampaignState): Orders[] => bots.map((bot, id) => botOrders(bot, state, id));

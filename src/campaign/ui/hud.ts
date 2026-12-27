import { settingsPanel } from './settings.ts';
import { GENERALS, OWN } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { isTouch } from '../../ui/device.ts';
import { PADS } from '../../ui/pads.ts';
import { plain } from '../../ui/plain.ts';
import { LIMITS } from '../../wardrobe/data/own.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import type { RoomInfo } from '../../online/session.ts';
import { MEDALS } from '../data/medals.ts';
import { GEAR, SHOP_NAMES, SOUP } from '../data/shop.ts';
import { APEL, armyText, BUILDINGS, landText, ONLINE, orderText, powerText, RULES_TEXT, SHOP, taskText, TEXTS, UNITS, WAR } from '../data/texts.ts';
import { armyOf, canBuild, canRecruit, isCapital, landOf, medals, priceOf, ranking, shopFor, unitsOf } from '../sim/campaign.ts';
import { progressOf } from '../sim/tasks.ts';
import { medalPicture } from './ceremony.ts';
import { icon, type Icon } from './icons.ts';
import type { Planner } from './planner.ts';
import type { Army, Buy, CampaignState } from '../sim/types.ts';

export type Setup = { general: number; players: number; level: number };
export type Portraits = { generals: string[]; hats: string[] };
export type Names = { player: (id: number) => string; victim: (id: number) => string; place: (id: number) => string };
/** Znaczek nad mapą: wojsko prowincji w kolorze właściciela albo siła ataku na strzałce. */
export type Mark = { x: number; y: number; html: string; kind: 'army' | 'attack'; color: string };

/** Ile czego stoi, znakami: hełm z liczbą i czołg z liczbą. */
export const armyMark = ({ soldiers, tanks }: Army): string => `${soldiers ? `${icon('soldier')}${soldiers}` : ''}${tanks ? `${icon('tank')}${tanks}` : ''}`;

/** Paski i przyciski nad makietą. Nazwisko i państwo własnego generała wpisuje gracz, więc w HTML zawsze przez `plain`. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly round: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly badges: HTMLElement;
  private readonly label: HTMLElement;
  private readonly curtain: HTMLElement;
  private readonly art: Portraits;
  onAct: (act: string, value: string) => void = () => {};
  onReel: (last: boolean) => void = () => {};

  constructor(root: HTMLElement, art: Portraits) {
    this.root = root;
    this.art = art;
    root.innerHTML = `
      <header class="bar" hidden><strong class="round"></strong><ol class="chips"></ol><button type="button" class="second exit" data-act="exit" hidden>${ONLINE.leave}</button></header>
      <div class="badges" aria-hidden="true"></div>
      <p class="label" hidden></p>
      <section class="panel" hidden aria-live="polite"></section>
      <section class="curtain away"><div class="inside"></div></section>
      <p class="lost" role="status" hidden>${ONLINE.lost}</p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.chips = find('.chips');
    this.round = find('.round');
    this.panel = find('.panel');
    this.badges = find('.badges');
    this.label = find('.label');
    this.curtain = find('.curtain');
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      if (button) this.onAct(button.dataset.act!, button.value);
    });
    root.addEventListener('submit', (e) => {
      e.preventDefault();
      this.onAct('nick', (e.target as Element).querySelector('input')!.value);
    });
  }

  /** Ile miejsca zajmują paski, żeby mapa się pod nimi nie chowała. */
  margins(): { top: number; bottom: number } {
    const bar = this.root.querySelector<HTMLElement>('.bar')!;
    return { top: bar.offsetHeight, bottom: this.panel.offsetHeight };
  }

  private options(act: string, list: readonly (readonly [string, string])[], now: string): string {
    return `<div class="levels">${list.map(([value, name]) => `<button type="button" data-act="${act}" value="${value}" aria-pressed="${value === now}">${name}</button>`).join('')}</div>`;
  }

  /** Portrety do wyboru. `last` to numer ostatniego, bo goście z pokoju też są na liście generałów. */
  private generals(chosen: number, last: number): string {
    const buttons = GENERALS.slice(0, last + 1).map((g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === chosen}" aria-label="${plain(g.name)}"><img src="${this.art.generals[i]}" alt="" width="85" height="116"></button>`);
    return `<div class="generals" style="--n:${buttons.length}">${buttons.join('')}</div>`;
  }

  /** Ilu graczy i jak mocne boty. */
  private table(players: number, level: number, least: number = CAMPAIGN.minPlayers): string {
    const sizes = Array.from({ length: CAMPAIGN.maxPlayers - least + 1 }, (_, i) => String(least + i));
    return `<div class="pair">
        <div><h2>${TEXTS.howMany}</h2>${this.options('players', sizes.map((n) => [n, n] as const), String(players))}</div>
        <div><h2>${TEXTS.rivals}</h2>${this.options('level', Object.values(COMMON.difficulty).map((name, i) => [String(i), name] as const), String(level))}</div>
      </div>`;
  }

  /** `online` mówi, czy jest serwer, a `problem` to powód, dla którego nie udało się wejść do pokoju. */
  menu(setup: Setup, muted: boolean, online: boolean, problem = ''): void {
    this.root.querySelector<HTMLElement>('.bar')!.hidden = true;
    this.panel.hidden = true;
    const general = GENERALS[setup.general]!;
    this.open(`
      <h1>${TEXTS.title}</h1>
      <p class="lead">${TEXTS.lead}</p>
      ${problem ? `<p class="problem" role="alert">${problem}</p>` : ''}
      <div class="who"><h2>${TEXTS.whoAreYou}</h2><div class="levels"><button type="button" data-act="dress">${OWN in GENERALS ? TEXTS.redress : TEXTS.dress}</button></div></div>
      ${this.generals(setup.general, OWN)}
      <p>gen. ${plain(general.name)}, ${plain(general.country)}. ${general.role}</p>
      ${this.table(setup.players, setup.level)}
      <h2>${TEXTS.practice}</h2>
      <div class="levels small">${MINIGAMES.map(({ name }, i) => `<button type="button" data-act="practice" value="${i}">${name}</button>`).join('')}</div>
      <h2>${TEXTS.rules}</h2>
      <ul class="rules">${RULES_TEXT.map((line) => `<li>${line}</li>`).join('')}</ul>
      <div class="go"><button type="button" class="main" data-act="start">${TEXTS.start}</button> ${online ? `<button type="button" class="main other" data-act="online">${ONLINE.open}</button>` : ''} <button type="button" class="second" data-act="mute">${muted ? COMMON.soundOff : COMMON.soundOn}</button></div>`);
  }

  /** Pytanie o nick: przed założeniem pokoju, przed wejściem z linku albo w poczekalni. */
  nick(now: string, why: 'create' | 'join' | 'rename', problem = ''): void {
    const { nick } = ONLINE;
    this.root.querySelector<HTMLElement>('.bar')!.hidden = true;
    this.panel.hidden = true;
    this.open(`
      <h1>${nick.title}</h1>
      <p class="lead">${nick.lead}</p>
      <form class="link nick" autocomplete="off"><input value="${plain(now)}" maxlength="${LIMITS.name}" aria-label="${nick.label}" placeholder="${nick.label}" enterkeyhint="go" spellcheck="false"><button type="submit" class="main">${nick[why]}</button></form>
      ${problem ? `<p class="problem" role="alert">${problem}</p>` : ''}
      ${why === 'rename' ? '' : `<div class="go"><button type="button" class="second" data-act="menu">${TEXTS.menu}</button></div>`}`);
    const input = this.curtain.querySelector<HTMLInputElement>('.nick input')!;
    input.focus({ preventScroll: true });
    input.select();
  }

  /** Poczekalnia. `cast[gracz]` to numer generała, a `mine` ten, którego chciał gracz. */
  lobby(room: RoomInfo, cast: readonly number[], mine: number, last: number, link: string): void {
    const { guests, me, host, options } = room;
    this.root.querySelector<HTMLElement>('.bar')!.hidden = true;
    this.panel.hidden = true;
    const names = cast.map((general) => plain(GENERALS[general]!.name));
    const open = !!this.curtain.querySelector('.settings details[open]');
    const people = names.map((name, i) => `<li class="${i === me ? 'me' : ''}"><img src="${this.art.generals[cast[i]!]}" alt="" width="85" height="116"><b>${name}</b>${guests[i]!.ready ? '<span class="confirmed">✓ Gotowość</span>' : ''}${i === me ? `<button type="button" class="second" data-act="rename">${ONLINE.nick.change}</button>` : i === host ? `<span>${ONLINE.host}</span>` : ''}</li>`);
    this.open(`
      <h1>${ONLINE.title}</h1>
      <p class="lead">${ONLINE.lead}</p>
      <div class="link"><input readonly value="${plain(link)}" aria-label="Link do pokoju"><button type="button" class="main" data-act="copy">${ONLINE.copy}</button></div>
      <h2>${ONLINE.people(guests.length)}</h2>
      <ul class="people">${people.join('')}</ul>
      ${GENERALS[cast[me]!]!.uniform !== GENERALS[mine]!.uniform ? `<p class="problem">${ONLINE.changed}</p>` : ''}
      <p class="quiet">${ONLINE.bots(options.players - guests.length)}</p>
      <div class="who"><h2>${TEXTS.whoAreYou}</h2><div class="levels"><button type="button" data-act="dress">${last >= OWN ? TEXTS.redress : TEXTS.dress}</button></div></div>
      ${this.generals(mine, last)}
      ${me === host ? this.table(options.players, options.level, Math.max(CAMPAIGN.minPlayers, guests.length)) : `<p>${options.players} graczy · Boty: ${Object.values(COMMON.difficulty)[options.level]}</p>`}
      ${settingsPanel(room, open)}
      <div class="go launch"><button class="second" data-act="present">${guests[me]!.ready ? 'Cofnij gotowość' : 'Gotowe'}</button>
        ${me === host ? `<button type="button" class="main" data-act="start">${TEXTS.start}</button>` : ''} <button type="button" class="second" data-act="exit">${ONLINE.leave}</button></div>`);
  }

  /** Sam napis na panelu, gdy trzeba na coś poczekać. */
  wait(text: string): void {
    this.root.querySelector<HTMLElement>('.bar')!.hidden = true;
    this.panel.hidden = true;
    this.open(`<h1>${TEXTS.title}</h1><p class="lead">${text}</p><div class="go"><button type="button" class="second" data-act="exit">${TEXTS.menu}</button></div>`);
  }

  /** Czekanie w trakcie kampanii: `ready` z `all` osób już kliknęło. */
  waiting(title: string, ready: number, all: number): void {
    this.say(`<div class="words"><h2>${title}</h2><p class="ready">${ONLINE.waitFor(ready, all)}</p></div>`);
  }

  /** Podmienia sam licznik gotowych, bez przerysowania panelu. */
  count(ready: number, all: number): void {
    const text = this.panel.querySelector('.ready');
    if (text) text.textContent = ONLINE.waitFor(ready, all);
  }

  set lost(lost: boolean) {
    this.root.querySelector<HTMLElement>('.lost')!.hidden = !lost;
  }
  set online(online: boolean) {
    this.root.querySelector<HTMLElement>('.exit')!.hidden = !online;
  }

  private open(html: string): void {
    const inside = this.curtain.querySelector<HTMLElement>('.inside')!;
    const scroll = this.curtain.scrollTop;
    inside.innerHTML = html;
    this.curtain.scrollTop = scroll;
    this.curtain.classList.remove('away');
    this.curtain.inert = false;
  }

  close(): void {
    this.curtain.classList.add('away');
    this.curtain.inert = true;
  }

  /** Pasek z państwami. `power` to potęga widoczna teraz na mapie, która w czasie pokazu goni stan. */
  bar(state: CampaignState, cast: readonly number[], power: readonly number[], human: number, active = -1): void {
    this.root.querySelector<HTMLElement>('.bar')!.hidden = false;
    const { arcade, rounds } = state.settings;
    const round = state.phase === 'over' ? rounds : state.round;
    this.round.innerHTML = `Runda ${round} z ${rounds}<small>${arcade ? 'Punkty' : WAR.power}</small>`;
    if (arcade) power = state.players.map((p) => p.service.minigames);
    const top = Math.max(...power);
    const order = state.players.map((p) => p.id).sort((a, b) => power[b]! - power[a]! || a - b);
    this.chips.innerHTML = order.map((id) => {
      const general = cast[id]!;
      const name = plain(GENERALS[general]!.name);
      const { money } = state.players[id]!;
      const label = arcade ? `${name}: ${power[id]} pkt` : `${name}. ${WAR.power}: ${powerText(power[id]!)}, ${landText(landOf(state, id).length)}, wojsko: ${armyOf(state, id)}, ${SHOP.money(money)}`;
      return `<li class="${id === human ? 'me' : ''}${id === active ? ' active' : ''}${power[id] === top ? ' top' : ''}" style="--c:${GENERALS[general]!.uniform}" title="${label}" aria-label="${label}">
        <img src="${this.art.hats[general]}" alt="" width="52" height="39"><span>${name}</span><b>${power[id]}</b>${arcade ? '' : `<div class="has">${SHOP.money(money)}</div>`}</li>`;
    }).join('');
  }

  private say(html: string): void {
    this.panel.hidden = false;
    this.panel.innerHTML = html;
  }

  /** Losowanie na oczach gracza, a potem zasady wylosowanej minigry. */
  async draw(state: CampaignState, calm: boolean, online = false): Promise<void> {
    this.shelfHtml = '';
    if (!calm) {
      this.say(`<div class="words"><h2>${TEXTS.drawing}</h2><p class="reel" aria-hidden="true"></p></div>`);
      const reel = this.panel.querySelector<HTMLElement>('.reel')!;
      const turns = 13;
      for (let i = 0; i <= turns; i++) {
        // Liczone od końca, żeby zatrzymało się na tej wylosowanej.
        const shown = (((state.minigame - turns + i) % MINIGAMES.length) + MINIGAMES.length) % MINIGAMES.length;
        reel.textContent = MINIGAMES[shown]!.name;
        this.onReel(i === turns);
        await new Promise((done) => setTimeout(done, i === turns ? 700 : 50 + i * i * 1.6));
        if (!reel.isConnected) return;
      }
    }
    const { key, name, how, controls: keys } = MINIGAMES[state.minigame]!;
    const controls = isTouch ? PADS[key].how : keys;
    this.say(`<div class="shelf"></div><div class="words"><h2>${name}</h2><p>${how}</p></div>
      <ul class="controls">${controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul>
      <div class="send">
        ${online
          ? `<p class="ready"></p><b class="shop-clock"></b><button type="button" class="main" data-act="seen">${ONLINE.ready}</button>`
          : `<button type="button" class="second" data-act="draw">${TEXTS.draw}</button><button type="button" class="main" data-act="play">${TEXTS.play}</button>`}
      </div>`);
    this.panel.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
  }

  private shelfHtml = '';
  /** Półka w sklepie nad zasadami minigry. Pusta w pierwszej rundzie, gdy nikogo na nic nie stać. */
  shelf(state: CampaignState, cast: readonly number[], me: number, chosen: Buy | null, asking: boolean): void {
    const root = this.panel.querySelector<HTMLElement>('.shelf');
    if (!root || !state.shops.length) return;
    const { money } = state.players[me]!;
    const at = shopFor(state, me);
    const { gear, soup } = CAMPAIGN.prices;
    const card = (what: Buy['what'], name: string, how: string, price: number) =>
      `<button type="button" class="card" data-act="buy" value="${what}" aria-pressed="${chosen?.what === what || (asking && what === 'soup')}" ${money < price ? 'disabled' : ''}><b>${name}<em>${SHOP.money(price)}</em></b><span>${how}</span></button>`;
    let html = '';
    if (state.round > 1 && at < 0) html = `<p class="quiet">${SHOP.far(money)}</p>`;
    else if (state.round > 1) {
      const { owner } = state.land[at]!;
      const what = GEAR[MINIGAMES[state.minigame]!.key];
      const victims = state.players.filter((p) => p.id !== me).map((p) => `<button type="button" data-act="victim" value="${p.id}" title="${plain(GENERALS[cast[p.id]!]!.name)}" aria-label="${plain(GENERALS[cast[p.id]!]!.name)}" aria-pressed="${chosen?.what === 'soup' && chosen.player === p.id}"><img src="${this.art.hats[cast[p.id]!]}" alt="" width="52" height="39"></button>`);
      html = `<div class="till"><b>${SHOP_NAMES[state.shops.indexOf(at)]}</b><span>${money < Math.min(gear, state.settings.soup ? soup : gear) ? SHOP.poor(money) : SHOP.have(money)}${owner >= 0 && owner !== me ? ` ${SHOP.tax(plain(GENERALS[cast[owner]!]!.name))}` : ''}</span></div>
        ${asking || chosen?.what === 'soup' ? `<div class="victims"><b>${SOUP.name}. ${SHOP.victim}</b><div>${victims.join('')}</div></div><button type="button" class="second" data-act="buy" value="soup">${TEXTS.cancel}</button>` : `${card('gear', what.name, what.how, gear)}${state.settings.soup ? card('soup', SOUP.name, SOUP.how, soup) : ''}`}`;
    }
    if (html === this.shelfHtml) return;
    this.shelfHtml = root.innerHTML = html;
  }

  /** Panel z rozkazami: pieniądze i tajne zadanie, wybrana prowincja, lista rozkazów i zegar. */
  orders(planner: Planner, names: Names): void {
    const { state, me, draft, orders } = planner;
    const { income, task } = state.players[me]!;
    const slots = Array.from({ length: CAMPAIGN.orders }, (_, i) => {
      const order = orders[i];
      if (!order) return `<li class="empty">${WAR.empty}</li>`;
      const sign: Icon = order.act === 'build' ? order.what : order.act === 'recruit' ? order.unit : 'march';
      return `<li>${icon(sign)}<span>${plain(orderText(order, names.place, (id) => state.land[id]!.owner === me))}</span><button type="button" data-act="drop" value="${i}" aria-label="${TEXTS.undo}">×</button></li>`;
    });
    const had = task && progressOf(state, me, task);
    const secret = task ? `<h3>${icon('task')}${WAR.task}</h3><p>${plain(taskText(task, names.victim))}</p><small>${had === null ? '' : `${WAR.had(had, task.n)} `}${WAR.taskPay}</small>` : `<h3>${icon('task')}${WAR.task}</h3><p>${WAR.noTask}</p>`;
    this.say(`
      <div class="purse"><b>${SHOP.money(draft.money)}</b><small>${WAR.income(income)}</small></div>
      <div class="secret">${secret}</div>
      <div class="desk">${this.desk(planner, names)}</div>
      <ol class="plan">${slots.join('')}</ol>
      <div class="send"><button type="button" class="main" data-act="ready">${TEXTS.ready} <span class="clock" role="timer"></span></button></div>`);
  }

  /** Środek panelu: co można zrobić z tym, co właśnie jest wybrane. */
  private desk(planner: Planner, names: Names): string {
    const { state, draft, desk, full, me } = planner;
    const words = (title: string, text: string) => `<div class="words"><h2>${plain(title)}</h2><p>${plain(text)}</p></div>`;
    const step = (unit: 'soldier' | 'tank', n: number, most: number) => `<div class="step"><button type="button" data-act="less" value="${unit}" aria-label="Mniej" ${n > 0 ? '' : 'disabled'}>−</button><b>${icon(unit)}${n}</b><button type="button" data-act="more" value="${unit}" aria-label="Więcej" ${n < most ? '' : 'disabled'}>+</button><small>${UNITS[unit].name}, najwyżej ${most}</small></div>`;
    const cancel = `<button type="button" class="second" data-act="cancel">${TEXTS.cancel}</button>`;
    if (desk.kind === 'none') return words(WAR.start, full ? WAR.full : WAR.hint);
    if (desk.kind === 'closed') return words(names.place(desk.at), WAR[desk.why]) + cancel;
    if (desk.kind === 'recruit') {
      const { price } = CAMPAIGN.units[desk.unit];
      return `${words(`${UNITS[desk.unit].name}: ${names.place(desk.at)}`, UNITS[desk.unit].how)}${step(desk.unit, desk.n, desk.most)}<button type="button" class="main small" data-act="confirm">${WAR.recruit(desk.n * price)}</button>${cancel}`;
    }
    if (desk.kind === 'march') {
      const odds = planner.odds();
      const text = odds ? WAR.odds(odds.attack, odds.defence, odds.won, odds.left) : `Idzie ${armyText(desk.army)}.`;
      return `${words(WAR.from(names.place(desk.from), names.place(desk.to)), text)}
        <div class="steps">${desk.most.soldiers ? step('soldier', desk.army.soldiers, desk.most.soldiers) : ''}${desk.most.tanks ? step('tank', desk.army.tanks, desk.most.tanks) : ''}</div>
        <button type="button" class="main small" data-act="confirm">${odds ? WAR.attack : WAR.send}</button>${cancel}`;
    }
    const { at } = desk;
    const land = draft.land[at]!;
    const tool = (act: string, value: string, sign: Icon, name: string, price: number, how: string, title: string, on = false) =>
      `<button type="button" class="tool" data-act="${act}" value="${value}" title="${title}" aria-pressed="${on}" ${full || price > draft.money ? 'disabled' : ''}>${icon(sign)}<b>${name}</b>${price ? `<em>${SHOP.money(price)}</em>` : ''}<small>${how}</small></button>`;
    const tools = [
      ...(['factory', 'barracks', 'fort'] as const).filter((what) => canBuild(state, draft, at, what)).map((what) => tool('build', what, what, BUILDINGS[what].name, priceOf(draft.land, me, what), BUILDINGS[what].short, BUILDINGS[what].how)),
      ...(canRecruit(state, draft, at) ? (['soldier', 'tank'] as const).map((unit) => tool('recruit', unit, unit, UNITS[unit].name, CAMPAIGN.units[unit].price, UNITS[unit].short, UNITS[unit].how)) : []),
      ...(unitsOf(land) ? [tool('move', '', 'march', WAR.move, 0, WAR.moveHow, WAR.moveHow, desk.moving)] : []),
    ];
    const here = [...(land.building ? [BUILDINGS[land.building].name] : []), ...(land.fort ? [BUILDINGS.fort.name] : [])];
    const text = full ? WAR.full : desk.moving ? WAR.moveTo : `${WAR.garrison(land, isCapital(state, at) ? 0 : planner.defence(at))}${here.length ? ` ${here.join(' i ')}.` : ''}`;
    return `${words(names.place(at), text)}<div class="tools">${tools.join('')}</div>`;
  }

  clock(seconds: number): void {
    const clock = this.panel.querySelector('.clock');
    if (!clock) return;
    const text = `${Math.max(0, Math.ceil(seconds))} s`;
    if (clock.textContent !== text) clock.textContent = text;
    clock.classList.toggle('late', seconds <= 5);
  }

  story(title: string, text: string | readonly string[], fast: boolean): void {
    const lines = typeof text === 'string' ? [text] : text;
    this.say(`<div class="words told"><h2>${plain(title)}</h2>${lines.map((line) => `<p>${plain(line)}</p>`).join('')}</div>
      <button type="button" class="second" data-act="faster" aria-pressed="${fast}">${TEXTS.faster}</button>`);
  }

  /** Sama mapa, bez pasków: na apel i wyniki. */
  clear(): void {
    this.panel.hidden = true;
    this.root.querySelector<HTMLElement>('.bar')!.hidden = true;
  }

  /** `room` jest tylko w grze przez internet: następną wojnę zaczyna ten, kto założył pokój. */
  over(state: CampaignState, cast: readonly number[], human: number, room: RoomInfo | null = null): void {
    const table = ranking(state);
    const mine = table.find((row) => row.player === human)!;
    const winner = GENERALS[cast[table[0]!.player]!]!;
    if (state.settings.arcade && room) {
      this.clear();
      this.open(`<h1>${APEL.wins(plain(winner.name))}</h1>
        <p class="lead">Punkt za każdego pokonanego rywala. Remis rozstrzyga ostatnia minigra.</p>
        <table class="end"><tbody>${table.map((row) => `<tr class="${row.player === human ? 'me' : ''}"><td>${row.place}.</td><td>${plain(GENERALS[cast[row.player]!]!.name)}</td><td><b>${row.total} pkt</b></td></tr>`).join('')}</tbody></table>
        <div class="go">${room.me === room.host ? `<button class="main" data-act="lobby">${ONLINE.again}</button>` : ''}<button class="second" data-act="exit">${ONLINE.leave}</button></div>`);
      return;
    }
    const awards = medals(state);
    this.clear();
    this.open(`
      <h1>${mine.place === 1 ? APEL.youWin : APEL.wins(plain(winner.name))}</h1>
      <p class="lead">${plain(winner.country)}. ${APEL.score(table[0]!.total)}.</p>
      <table class="end war"><thead><tr><th></th><th></th>${Object.values(APEL.columns).map((name) => `<th>${name}</th>`).join('')}<th>${APEL.total}</th></tr></thead><tbody>${table.map((row) => `
        <tr class="${row.player === human ? 'me' : ''}"><td>${row.place}.</td><td><img src="${this.art.hats[cast[row.player]!]}" alt="" width="52" height="39"><span>${plain(GENERALS[cast[row.player]!]!.name)}</span></td>${(['land', 'factories', 'battles', 'tasks', 'minigames'] as const).map((key) => `<td>${row[key]}</td>`).join('')}<td class="won">${awards.filter((a) => a.player === row.player).map((a) => `<span title="${MEDALS[a.medal].name}">${medalPicture(a.medal)}</span>`).join('')}</td><td><b>${row.total}</b></td></tr>`).join('')}</tbody></table>
      <p class="quiet">${APEL.ties}</p>
      <div class="go">${room
        ? `${room.me === room.host ? `<button type="button" class="main" data-act="lobby">${ONLINE.again}</button>` : `<p>${ONLINE.hostStarts(plain(GENERALS[cast[room.host]!]!.name))}</p>`} <button type="button" class="second" data-act="exit">${ONLINE.leave}</button>`
        : `<button type="button" class="main" data-act="start">${TEXTS.again}</button> <button type="button" class="second" data-act="menu">${TEXTS.menu}</button>`}</div>`);
  }

  /** Znaczki nad mapą: wojsko na prowincjach i siły ataków. */
  marks(list: readonly Mark[]): void {
    while (this.badges.children.length > list.length) this.badges.lastChild!.remove();
    while (this.badges.children.length < list.length) this.badges.append(document.createElement('span'));
    list.forEach(({ x, y, html, kind, color }, i) => {
      const badge = this.badges.children[i] as HTMLElement;
      const key = `${kind} ${color} ${html}`;
      if (badge.dataset.key !== key) {
        badge.dataset.key = key;
        badge.className = kind;
        badge.style.setProperty('--c', color);
        badge.innerHTML = html;
      }
      badge.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    });
  }

  hint(at: { x: number; y: number } | null, title = '', text = ''): void {
    this.label.hidden = !at;
    if (!at) return;
    const html = `<b>${plain(title)}</b>${plain(text)}`;
    if (this.label.innerHTML !== html) this.label.innerHTML = html;
    const half = this.label.offsetWidth / 2 + 8;
    const x = Math.min(innerWidth - half, Math.max(half, at.x));
    const y = Math.max(this.margins().top + this.label.offsetHeight + 8, at.y);
    this.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}

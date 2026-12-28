import { settingsPanel } from './settings.ts';
import { GENERALS, OWN } from '../../data/generals.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { photoOf } from '../../game/photos.ts';
import { isTouch } from '../../ui/device.ts';
import { PADS } from '../../ui/pads.ts';
import { plain } from '../../ui/plain.ts';
import { LIMITS } from '../../wardrobe/data/own.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import type { RoomInfo } from '../../online/session.ts';
import { MEDALS } from '../data/medals.ts';
import { GEAR, SHOP_NAMES, SOUP } from '../data/shop.ts';
import { APEL, BUILDINGS, landText, ONLINE, orderText, orderWords, PITCH, powerText, RULES_TEXT, SHOP, taskText, TEXTS, UNITS, WAR } from '../data/texts.ts';
import { armyOf, canBuild, canRecruit, isCapital, landOf, medals, priceOf, ranking, shopFor, unitsOf } from '../sim/campaign.ts';
import { progressOf } from '../sim/tasks.ts';
import { medalPicture } from './ceremony.ts';
import { icon, type Icon } from './icons.ts';
import type { Planner } from './planner.ts';
import type { Army, Buy, CampaignState } from '../sim/types.ts';

export type Setup = { general: number; players: number; level: number };
export type Portraits = { generals: string[]; hats: string[]; heads: string[] };
export type Names = { player: (id: number) => string; victim: (id: number) => string; place: (id: number) => string };
/** Znaczek nad mapą: wojsko prowincji w kolorze właściciela albo siła ataku na strzałce. */
type Spot = { x: number; y: number };
export type Mark = Spot & { html: string; kind: 'army' | 'attack'; color: string };

/** Ile czego stoi, znakami: hełm z liczbą i czołg z liczbą. */
export const armyMark = ({ soldiers, tanks }: Army): string => `${soldiers ? `${icon('soldier')}${soldiers}` : ''}${tanks ? `${icon('tank')}${tanks}` : ''}`;

/** Rozmiar, w którym rysowany jest układ. Większe okno powiększa wszystko naraz, więc na każdym ekranie wygląda tak samo. */
const DESIGN = { width: 1280, height: 720, least: 0.72 };
/** Miejsce na mapę, gdy dookoła leżą ranking i kartki. W pikselach układu. */
const ROOM = { top: 26, bottom: 116, left: 200 };
/** Gdzie może stać okienko przy prowincji: po której jest stronie. Pierwsze jest najchętniej. */
const SIDES = ['right', 'left', 'below', 'above'] as const;

/** Wszystko, co leży dookoła makiety i na niej. Nazwisko i państwo własnego generała wpisuje gracz, więc w HTML zawsze przez `plain`. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly list: HTMLElement;
  private readonly album: HTMLElement;
  private readonly round: HTMLElement;
  private readonly secret: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly pop: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly card: HTMLElement;
  private readonly badges: HTMLElement;
  private readonly label: HTMLElement;
  private readonly curtain: HTMLElement;
  private readonly art: Portraits;
  /** Ile razy układ jest powiększony. */
  private zoom = 1;
  onAct: (act: string, value: string) => void = () => {};
  onReel: (last: boolean) => void = () => {};

  constructor(root: HTMLElement, art: Portraits) {
    this.root = root;
    this.art = art;
    root.innerHTML = `
      <div class="table">
        <div class="badges" aria-hidden="true"></div>
        <p class="label" hidden></p>
        <strong class="round" hidden></strong>
        <ol class="rank" hidden></ol>
        <ul class="album" hidden></ul>
        <aside class="secret" hidden></aside>
        <section class="hand" hidden></section>
        <section class="pop" hidden aria-live="polite"></section>
        <section class="panel" hidden aria-live="polite"></section>
        <section class="draw" hidden></section>
        <button type="button" class="link-like exit" data-act="exit" hidden>${ONLINE.leave}</button>
      </div>
      <section class="curtain away"><div class="inside"></div></section>
      <p class="lost" role="status" hidden>${ONLINE.lost}</p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.sheet = find('.table');
    this.list = find('.rank');
    this.album = find('.album');
    this.round = find('.round');
    this.secret = find('.secret');
    this.hand = find('.hand');
    this.pop = find('.pop');
    this.panel = find('.panel');
    this.card = find('.draw');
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

  /** Dopasowuje układ do okna i mówi, ile miejsca zostawić dookoła mapy, żeby się pod nim nie chowała. */
  fit(width: number, height: number): { top: number; bottom: number; left: number } {
    this.zoom = Math.max(DESIGN.least, Math.min(width / DESIGN.width, height / DESIGN.height));
    this.sheet.style.width = `${width / this.zoom}px`;
    this.sheet.style.height = `${height / this.zoom}px`;
    this.sheet.style.transform = `scale(${this.zoom})`;
    if (!this.curtain.classList.contains('away')) return { top: 0, bottom: 0, left: width > 1000 ? this.curtain.offsetWidth : 0 };
    if (this.list.hidden) return { top: 0, bottom: 0, left: 0 };
    return { top: ROOM.top * this.zoom, bottom: ROOM.bottom * this.zoom, left: ROOM.left * this.zoom };
  }

  /** Leży karta minigry, więc mapy pod nią nie trzeba rysować. */
  get covered(): boolean {
    return !this.card.hidden;
  }

  /** Zabiera ze stołu wszystko poza rankingiem i zdjęciami. */
  private tidy(): void {
    this.panel.hidden = this.card.hidden = this.pop.hidden = this.hand.hidden = this.secret.hidden = true;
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
    this.clear();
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
    this.clear();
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
    this.clear();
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
    this.clear();
    this.open(`<h1>${TEXTS.title}</h1><p class="lead">${text}</p><div class="go"><button type="button" class="second" data-act="exit">${TEXTS.menu}</button></div>`);
  }

  /** Czekanie w trakcie kampanii: `ready` z `all` osób już kliknęło. */
  waiting(title: string, ready: number, all: number): void {
    this.say(`<div class="words"><h2>${title}</h2><p class="ready">${ONLINE.waitFor(ready, all)}</p></div>`);
  }

  /** Podmienia sam licznik gotowych, bez przerysowania reszty. `ready[gracz]` mówi, kto już kliknął, i jest tylko dla ludzi. */
  count(ready: readonly (boolean | null)[]): void {
    const here = ready.filter((r) => r !== null);
    const text = this.root.querySelector('.ready');
    if (text) text.textContent = ONLINE.waitFor(here.filter(Boolean).length, here.length);
    this.root.querySelectorAll<HTMLElement>('.crowd li').forEach((li, id) => {
      li.hidden = ready[id] === null || ready[id] === undefined;
      li.classList.toggle('yes', Boolean(ready[id]));
    });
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

  private readonly strips: HTMLElement[] = [];
  private readonly drawn: { html: string; power: number }[] = [];
  /** Ranking państw po lewej. `power` to potęga widoczna teraz na mapie, która w czasie pokazu goni stan. */
  rank(state: CampaignState, cast: readonly number[], power: readonly number[], human: number, active = -1): void {
    this.round.hidden = this.list.hidden = this.album.hidden = false;
    const { arcade, rounds } = state.settings;
    this.round.innerHTML = `Runda ${state.phase === 'over' ? rounds : state.round}<small>z ${rounds}</small>`;
    if (arcade) power = state.players.map((p) => p.service.minigames);
    const top = Math.max(1, ...power);
    while (this.strips.length > state.players.length) this.strips.pop()!.remove();
    while (this.strips.length < state.players.length) {
      const li = document.createElement('li');
      this.strips.push(li);
      this.list.append(li);
      this.drawn[this.strips.length - 1] = { html: '', power: -1 };
    }
    const order = state.players.map((p) => p.id).sort((a, b) => power[b]! - power[a]! || a - b);
    let down = 0;
    order.forEach((id, i) => {
      const [li, before] = [this.strips[id]!, this.drawn[id]!];
      const general = cast[id]!;
      const name = plain(GENERALS[general]!.name);
      const money = SHOP.money(state.players[id]!.money);
      const place = order.findIndex((other) => power[other] === power[id]) + 1;
      const label = `${place}. ${arcade ? `${name}: ${power[id]} pkt` : `${name}. ${WAR.power}: ${powerText(power[id]!)}, ${landText(landOf(state, id).length)}, wojsko: ${armyOf(state, id)}, ${money}`}`;
      const html = `<i>${place}</i><img src="${this.art.heads[general]}" alt="" width="50" height="50"><span>${name}${arcade ? '' : `<small>${money}</small>`}</span><b>${power[id]}</b>`;
      if (before.html !== html) li.innerHTML = html;
      // Zmieniona potęga podskakuje, bo w czasie pokazu patrzy się na mapę.
      if (before.power >= 0 && before.power !== power[id]) li.querySelector('b')!.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
      this.drawn[id] = { html, power: power[id]! };
      li.className = `${id === human ? 'me' : ''}${id === active ? ' active' : ''}`;
      li.title = label;
      li.setAttribute('aria-label', label);
      li.style.setProperty('--c', GENERALS[general]!.uniform);
      li.style.width = `${Math.max(id === human ? 224 : 206, 72 + (power[id]! / top) * 164)}px`;
      li.style.transform = `translate(${id === active ? 18 : 0}px, ${down + (id === human ? 3 : 0)}px)`;
      li.style.zIndex = String(i);
      down += id === human ? 67 : 49;
    });
  }

  /** Nowe zdjęcie z rundy nad mapą. Oddaje pustą ramkę, w którą wpada to, co widać było na końcu minigry. */
  frame(name: string): HTMLElement {
    const li = document.createElement('li');
    li.title = name;
    li.style.setProperty('--turn', `${[-5, 4, -2, 6, -4, 3][this.album.children.length % 6]}deg`);
    li.style.aspectRatio = `${innerWidth} / ${innerHeight}`;
    this.album.append(li);
    return li;
  }
  /** Pod ostatnim zdjęciem zostaje kolor tego, kto wygrał rundę. */
  won(color: string, text: string): void {
    const last = this.album.lastElementChild as HTMLElement | null;
    if (!last) return;
    last.style.setProperty('--c', color);
    last.title = text;
  }
  forget(): void {
    this.album.replaceChildren();
  }

  /** Telegram na dole mapy: pokaz bitew albo czekanie. */
  private say(html: string): void {
    this.tidy();
    this.panel.hidden = false;
    this.panel.innerHTML = html;
  }

  /** Losowanie na oczach gracza: zdjęcia migają, a z ostatniego robi się karta minigry. */
  async draw(state: CampaignState, cast: readonly number[], calm: boolean, online = false): Promise<void> {
    this.shelfHtml = '';
    this.tidy();
    this.card.hidden = false;
    const { key, name, how, controls: keys } = MINIGAMES[state.minigame]!;
    this.card.innerHTML = `
      <div class="print"><figure class="front"><img alt="" width="728" height="452"><figcaption>${TEXTS.round(state.round, state.settings.rounds)}</figcaption></figure><div class="reverse" aria-hidden="true"><h2>${TEXTS.exact}</h2><p>${how}</p></div><button type="button" class="link-like" data-act="exact" aria-pressed="false" hidden>${TEXTS.exact}</button></div>
      <div class="brief"><h1></h1><div class="rest"></div></div>`;
    const find = <T extends HTMLElement>(what: string) => this.card.querySelector<T>(what)!;
    const [photo, title] = [find<HTMLImageElement>('.print img'), find('h1')];
    const show = (i: number) => {
      const { key, name } = MINIGAMES[i]!;
      photo.src = photoOf(key);
      title.textContent = name;
      // Długie słowa muszą się zmieścić obok zdjęcia.
      title.style.fontSize = `${Math.min(104, 830 / Math.max(...name.split(' ').map((word) => word.length)))}px`;
    };
    if (!calm) {
      const turns = 13;
      for (let i = 0; i <= turns; i++) {
        // Liczone od końca, żeby zatrzymało się na tej wylosowanej.
        show((((state.minigame - turns + i) % MINIGAMES.length) + MINIGAMES.length) % MINIGAMES.length);
        this.onReel(i === turns);
        await new Promise((done) => setTimeout(done, i === turns ? 500 : 50 + i * i * 1.6));
        if (!photo.isConnected) return;
      }
    } else show(state.minigame);
    const controls = isTouch ? PADS[key].how : keys;
    find('.rest').innerHTML = `<p>${PITCH[key]}</p>
      <ul class="controls${controls.length > 4 ? ' many' : ''}">${controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul>`;
    this.card.insertAdjacentHTML('beforeend', `<div class="shelf"></div>
      ${online ? `<div class="crowd"><ul>${cast.map((general) => `<li hidden style="--c:${GENERALS[general]!.uniform}"><img src="${this.art.heads[general]}" alt="${plain(GENERALS[general]!.name)}" width="50" height="50"></li>`).join('')}</ul><p class="ready"></p></div>` : ''}
      <div class="foot">
        ${online ? '' : `<button type="button" class="link-like" data-act="draw">${TEXTS.draw}</button>`}
        ${online ? `<button type="button" class="press" data-act="seen">${ONLINE.ready}<b class="shop-clock"></b></button>` : `<button type="button" class="press" data-act="play">${TEXTS.play}</button>`}
      </div>`);
    find('.print button').hidden = false;
    this.card.setAttribute('aria-label', name);
    this.card.querySelector<HTMLElement>('.press')?.focus({ preventScroll: true });
  }

  /** Odwraca zdjęcie: na drugiej stronie są dokładne zasady. */
  turn(): void {
    const print = this.card.querySelector<HTMLElement>('.print');
    const button = this.card.querySelector<HTMLElement>('button[data-act=exact]');
    if (!print || !button) return;
    const turned = print.classList.toggle('turned');
    print.querySelector('.reverse')!.setAttribute('aria-hidden', String(!turned));
    button.setAttribute('aria-pressed', String(turned));
    button.textContent = turned ? TEXTS.turnBack : TEXTS.exact;
  }

  private shelfHtml = '';
  /** Półka w sklepie nad zasadami minigry. Pusta w pierwszej rundzie, gdy nikogo na nic nie stać. */
  shelf(state: CampaignState, cast: readonly number[], me: number, chosen: Buy | null, asking: boolean): void {
    const root = this.card.querySelector<HTMLElement>('.shelf');
    if (!root || !state.shops.length) return;
    const { money } = state.players[me]!;
    const at = shopFor(state, me);
    const { gear, soup } = CAMPAIGN.prices;
    const card = (what: Buy['what'], name: string, how: string, price: number) =>
      `<button type="button" class="tag${how.length > 70 ? ' long' : ''}" data-act="buy" value="${what}" aria-pressed="${chosen?.what === what || (asking && what === 'soup')}" ${money < price ? 'disabled' : ''}><b>${name}</b><span>${how}</span><em>${SHOP.money(price)}</em></button>`;
    let html = '';
    if (state.round > 1 && at < 0) html = `<p class="far">${SHOP.far(money)}</p>`;
    else if (state.round > 1) {
      const { owner } = state.land[at]!;
      const what = GEAR[MINIGAMES[state.minigame]!.key];
      const victims = state.players.filter((p) => p.id !== me).map((p) => `<button type="button" data-act="victim" value="${p.id}" title="${plain(GENERALS[cast[p.id]!]!.name)}" aria-label="${plain(GENERALS[cast[p.id]!]!.name)}" aria-pressed="${chosen?.what === 'soup' && chosen.player === p.id}"><img src="${this.art.heads[cast[p.id]!]}" alt="" width="50" height="50"></button>`);
      html = `<div class="till"><b>${SHOP_NAMES[state.shops.indexOf(at)]}</b><span>${money < Math.min(gear, state.settings.soup ? soup : gear) ? SHOP.poor(money) : SHOP.have(money)}${owner >= 0 && owner !== me ? ` ${SHOP.tax(plain(GENERALS[cast[owner]!]!.name))}` : ''}</span></div>
        ${asking || chosen?.what === 'soup' ? `<div class="victims"><b>${SOUP.name}. ${SHOP.victim}</b><div>${victims.join('')}</div></div><button type="button" class="link-like" data-act="buy" value="soup">${TEXTS.cancel}</button>` : `${card('gear', what.name, what.how, gear)}${state.settings.soup ? card('soup', SOUP.name, SOUP.how, soup) : ''}`}`;
    }
    if (html === this.shelfHtml) return;
    this.shelfHtml = root.innerHTML = html;
  }

  /** Ile kartek z rozkazami leżało przed chwilą. Nowa wjeżdża z ręki. */
  private dealt = 0;
  /** Rozkazy: kartka z tajnym zadaniem, trzy kartki z rozkazami, kasa i okienko przy wybranej prowincji. */
  orders(planner: Planner, names: Names): void {
    const { state, me, draft, orders, desk } = planner;
    const { income, task } = state.players[me]!;
    if (this.hand.hidden) {
      this.tidy();
      this.dealt = 0;
    }
    this.hand.hidden = this.secret.hidden = false;
    const own = (id: number) => state.land[id]!.owner === me;
    const slots = WAR.empty.slice(0, CAMPAIGN.orders).map((empty, i) => {
      const order = orders[i];
      if (!order) return `<li class="empty">${empty}</li>`;
      const sign: Icon = order.act === 'build' ? order.what : order.act === 'recruit' ? order.unit : 'march';
      const [what, where] = orderWords(order, names.place, own);
      return `<li class="${i >= this.dealt ? 'new' : ''}" title="${plain(orderText(order, names.place, own))}">${icon(sign)}${order.act === 'march' ? `<em>${armyMark(order)}</em>` : ''}<b>${what}</b><span>${plain(where)}</span><button type="button" data-act="drop" value="${i}" aria-label="${TEXTS.undo}">×</button></li>`;
    });
    this.dealt = orders.length;
    const had = task && progressOf(state, me, task);
    this.secret.innerHTML = `<em>${WAR.task}</em>${task ? `<b>${plain(taskText(task, names.victim))}</b><span>${had === null ? '' : `${WAR.had(had, task.n)} `}${WAR.taskPay}</span>` : `<span>${WAR.noTask}</span>`}`;
    // Podpowiedź na początek wojny, dopóki gracz niczego nie zrobi.
    const tip = state.round <= 2 && desk.kind === 'none' && !orders.length ? WAR.hint : '';
    this.hand.innerHTML = `${tip ? `<p class="tip">${tip}</p>` : ''}
      <ol class="plan">${slots.join('')}</ol>
      <div class="end"><small>${WAR.income(income)}</small><p class="cash"><b>${draft.money}</b> zł</p><button type="button" class="press" data-act="ready">${TEXTS.ready} <span class="clock" role="timer"></span></button></div>`;
    this.pop.hidden = desk.kind === 'none';
    this.pop.innerHTML = this.desk(planner, names);
  }

  /** Okienko przy prowincji: co można zrobić z tym, co właśnie jest wybrane. */
  private desk(planner: Planner, names: Names): string {
    const { state, draft, desk, full, me } = planner;
    if (desk.kind === 'none') return '';
    const head = (title: string, text = '') => `<button type="button" class="close" data-act="cancel" aria-label="${TEXTS.close}">×</button><h2>${plain(title)}</h2>${text ? `<p>${plain(text)}</p>` : ''}`;
    const step = (unit: 'soldier' | 'tank', n: number, most: number, least = 0) => `<div class="step"><button type="button" data-act="less" value="${unit}" aria-label="Mniej" ${n > least ? '' : 'disabled'}>−</button><b title="${UNITS[unit].name}, najwyżej ${most}">${icon(unit)}${n}</b><button type="button" data-act="more" value="${unit}" aria-label="Więcej" ${n < most ? '' : 'disabled'}>+</button></div>`;
    const confirm = (text: string) => `<button type="button" class="yes" data-act="confirm">${text}</button>`;
    if (desk.kind === 'closed') return head(names.place(desk.at), WAR[desk.why]);
    if (desk.kind === 'recruit') return `${head(`${UNITS[desk.unit].name}: ${names.place(desk.at)}`, UNITS[desk.unit].how)}<div class="act">${step(desk.unit, desk.n, desk.most, 1)}${confirm(WAR.recruit(desk.n * CAMPAIGN.units[desk.unit].price))}</div>`;
    if (desk.kind === 'march') {
      const odds = planner.odds();
      const steps = `${desk.most.soldiers ? step('soldier', desk.army.soldiers, desk.most.soldiers) : ''}${desk.most.tanks ? step('tank', desk.army.tanks, desk.most.tanks) : ''}`;
      const both = desk.most.soldiers > 0 && desk.most.tanks > 0;
      return `${head((odds ? WAR.attackOn : WAR.sendTo)(names.place(desk.to)))}
        ${odds ? `<div class="odds"><span><b>${odds.attack}</b>${WAR.you}</span><i>na</i><span><b>${odds.defence}</b>${WAR.they}</span><strong class="${odds.won ? 'win' : ''}">${odds.won ? WAR.won : WAR.lost}</strong></div><p>${WAR.odds(odds.defence, odds.won, odds.left)}</p>` : ''}
        <div class="act${both ? ' both' : ''}">${steps}${confirm(odds ? WAR.attack : WAR.send)}</div>`;
    }
    const { at } = desk;
    if (desk.moving) return head(names.place(at), WAR.moveTo);
    const land = draft.land[at]!;
    const tool = (act: string, value: string, sign: Icon, name: string, price: number, how: string, title: string) =>
      `<button type="button" class="tool" data-act="${act}" value="${value}" title="${title}" ${full || price > draft.money ? 'disabled' : ''}>${icon(sign)}<b>${name}</b><small>${how}</small>${price ? `<em>${SHOP.money(price)}</em>` : ''}</button>`;
    const tools = [
      ...(['factory', 'barracks', 'fort'] as const).filter((what) => canBuild(state, draft, at, what)).map((what) => tool('build', what, what, BUILDINGS[what].name, priceOf(draft.land, me, what), BUILDINGS[what].short, BUILDINGS[what].how)),
      ...(canRecruit(state, draft, at) ? (['soldier', 'tank'] as const).map((unit) => tool('recruit', unit, unit, UNITS[unit].name, CAMPAIGN.units[unit].price, UNITS[unit].short, UNITS[unit].how)) : []),
      ...(unitsOf(land) ? [tool('move', '', 'march', WAR.move, 0, WAR.moveHow, WAR.moveHow)] : []),
    ];
    const here = [...(land.building ? [BUILDINGS[land.building].name] : []), ...(land.fort ? [BUILDINGS.fort.name] : [])];
    return `${head(names.place(at), full ? WAR.full : `${WAR.garrison(land, isCapital(state, at) ? 0 : planner.defence(at))}${here.length ? ` ${here.join(' i ')}.` : ''}`)}<div class="tools">${tools.join('')}</div>`;
  }

  /** Stawia okienko przy prowincji, z tej strony, z której zasłoni najmniej tego, co da się jeszcze kliknąć. */
  pin(at: Spot | null, others: readonly Spot[] = []): void {
    if (!at || this.pop.hidden) return;
    const z = this.zoom;
    const [x, y] = [at.x / z, at.y / z];
    const [w, h] = [this.pop.offsetWidth, this.pop.offsetHeight];
    const [width, height] = [innerWidth / z, innerHeight / z];
    const gap = 36;
    const spots = SIDES.map((side) => {
      const left = side === 'right' ? x + gap : side === 'left' ? x - gap - w : x - w / 2;
      const top = side === 'below' ? y + gap : side === 'above' ? y - gap - h - 40 : y - h / 2;
      const l = Math.max(12, Math.min(width - w - 12, left));
      const t = Math.max(12, Math.min(height - h - 12, top));
      const over = (p: Spot, margin: number) => p.x / z > l - margin && p.x / z < l + w + margin && p.y / z > t - margin && p.y / z < t + h + margin;
      const cost = (over(at, 8) ? 40 : 0) + others.filter((p) => over(p, 14)).length * 2 + (l < 236 ? 5 : 0) + (t + h > height - 128 ? 5 : 0) + (Math.abs(l - left) + Math.abs(t - top)) / 60;
      return { side, l, t, cost };
    });
    const best = spots.reduce((a, b) => (b.cost < a.cost ? b : a));
    this.pop.dataset.side = best.side;
    this.pop.style.left = `${best.l}px`;
    this.pop.style.top = `${best.t}px`;
    const across = best.side === 'right' || best.side === 'left';
    this.pop.style.setProperty('--tip', `${Math.max(26, Math.min((across ? h : w) - 26, across ? y - best.t : x - best.l))}px`);
  }

  clock(seconds: number): void {
    const clock = this.hand.querySelector('.clock');
    if (!clock) return;
    const text = `${Math.max(0, Math.ceil(seconds))} s`;
    if (clock.textContent !== text) clock.textContent = text;
    clock.classList.toggle('late', seconds <= 5);
  }

  story(title: string, text: string | readonly string[], fast: boolean): void {
    const lines = typeof text === 'string' ? [text] : text;
    this.say(`<div class="words told"><h2>${plain(title)}</h2>${lines.map((line) => `<p>${plain(line)}</p>`).join('')}</div>
      <button type="button" class="link-like" data-act="faster" aria-pressed="${fast}">${TEXTS.faster}</button>`);
  }

  /** Mapa i ranking, bez kartek. */
  bare(): void {
    this.tidy();
    this.hint(null);
  }

  /** Sama mapa: na menu, apel i wyniki. */
  clear(): void {
    this.bare();
    this.round.hidden = this.list.hidden = this.album.hidden = true;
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
        <tr class="${row.player === human ? 'me' : ''}"><td>${row.place}.</td><td><img src="${this.art.heads[cast[row.player]!]}" alt="" width="46" height="46"><span>${plain(GENERALS[cast[row.player]!]!.name)}</span></td>${(['land', 'factories', 'battles', 'tasks', 'minigames'] as const).map((key) => `<td>${row[key]}</td>`).join('')}<td class="won">${awards.filter((a) => a.player === row.player).map((a) => `<span title="${MEDALS[a.medal].name}">${medalPicture(a.medal)}</span>`).join('')}</td><td><b>${row.total}</b></td></tr>`).join('')}</tbody></table>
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
      badge.style.transform = `translate(${x / this.zoom}px, ${y / this.zoom}px) translate(-50%, -50%)`;
    });
  }

  hint(at: { x: number; y: number } | null, title = '', text = ''): void {
    this.label.hidden = !at;
    if (!at) return;
    const html = `<b>${plain(title)}</b>${plain(text)}`;
    if (this.label.innerHTML !== html) this.label.innerHTML = html;
    const half = this.label.offsetWidth / 2 + 8;
    const x = Math.min(innerWidth / this.zoom - half, Math.max(half, at.x / this.zoom));
    const y = Math.max(this.label.offsetHeight + 8, at.y / this.zoom);
    this.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}

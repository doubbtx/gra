import { printHtml, restHtml, titleSize, turnPrint } from './brief.ts';
import { Front, type Hook } from './front.ts';
import { GENERALS } from '../../data/generals.ts';
import { photoOf, playFilm } from '../../game/photos.ts';
import { plain } from '../../ui/plain.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { GEAR, SHOP_NAMES, SOUP } from '../data/shop.ts';
import { TWIST } from '../data/twists.ts';
import { BUILDINGS, landText, ONLINE, type Names, orderText, orderWords, powerText, SHOP, taskText, TEXTS, UNITS, WAR } from '../data/texts.ts';
import { canBuild, canRecruit, isCapital, landOf, priceOf, shopFor, trades, unitsOf } from '../sim/campaign.ts';
import { wasWatched } from '../sim/fog.ts';
import { progressOf } from '../sim/tasks.ts';
import { icon, type Icon } from './icons.ts';
import type { Planner } from './planner.ts';
import type { Army, Buy, CampaignState, Orders } from '../sim/types.ts';

/** Co gracz wybrał przed minigrą. `bet` to gracz, na którego postawił, albo -1, a `asking` to pytanie, na które właśnie odpowiada. */
export type Choice = { buy: Buy | null; bet: number; asking: '' | 'soup' | 'bet' };
export type Setup = { general: number; players: number; level: number };
export type Portraits = { generals: string[]; hats: string[]; heads: string[] };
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

/** Kto zarobił na zakładach w ostatniej minigrze. Puste, gdy nikt nie stawiał. */
function betNews({ players }: CampaignState, names: Names): string {
  if (players.every((p) => p.income.bet === null)) return '';
  const lucky = players.filter((p) => p.income.bet);
  return lucky.length ? SHOP.betWon(lucky.map((p) => names.player(p.id)).join(', '), lucky[0]!.income.bet!) : SHOP.betLost;
}

/** Na tak jasnym mundurze biały napis ginie. */
const isLight = (color: string): boolean => 0.3 * parseInt(color.slice(1, 3), 16) + 0.59 * parseInt(color.slice(3, 5), 16) + 0.11 * parseInt(color.slice(5, 7), 16) > 175;

/** Wszystko, co leży dookoła makiety i na niej. Nazwisko i państwo własnego generała wpisuje gracz, więc w HTML zawsze przez `plain`. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly list: HTMLElement;
  private readonly album: HTMLElement;
  private readonly round: HTMLElement;
  private readonly secret: HTMLElement;
  private readonly intel: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly pop: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly card: HTMLElement;
  private readonly badges: HTMLElement;
  private readonly label: HTMLElement;
  private readonly art: Portraits;
  /** Menu, same minigry i poczekalnia. */
  readonly front: Front;
  /** Ile razy układ jest powiększony. */
  private zoom = 1;
  onAct: (act: string, value: string) => void = () => {};
  onReel: (last: boolean) => void = () => {};
  onStamp: () => void = () => {};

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
        <aside class="intel" hidden></aside>
        <section class="hand" hidden></section>
        <section class="pop" hidden aria-live="polite"></section>
        <section class="panel" hidden aria-live="polite"></section>
        <section class="draw" hidden></section>
        <section class="front-table"></section>
        <button type="button" class="link-like exit" data-act="exit" hidden>${ONLINE.leave}</button>
      </div>
      <p class="lost" role="status" hidden>${ONLINE.lost}</p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.sheet = find('.table');
    this.list = find('.rank');
    this.album = find('.album');
    this.round = find('.round');
    this.secret = find('.secret');
    this.intel = find('.intel');
    this.hand = find('.hand');
    this.pop = find('.pop');
    this.panel = find('.panel');
    this.card = find('.draw');
    this.badges = find('.badges');
    this.label = find('.label');
    this.front = new Front(find('.front-table'));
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
    if (this.list.hidden) return { top: 0, bottom: 0, left: 0 };
    return { top: ROOM.top * this.zoom, bottom: ROOM.bottom * this.zoom, left: ROOM.left * this.zoom };
  }

  /** Ile razy napisy są większe niż w układzie 1280 na 720. */
  get scale(): number {
    return this.zoom;
  }

  /** Wiesza przywieszki i podpisy z menu przy rzeczach na stole. */
  hang(find: (hook: Hook) => { x: number; y: number }): void {
    this.front.place(find, this.zoom);
  }

  /** Kto zagra w wojnie, którą gracz właśnie wybiera: sam spis, bez rundy i zdjęć. */
  guests(state: CampaignState, cast: readonly number[], power: readonly number[], human: number): void {
    this.rank(state, cast, power, human);
    this.round.hidden = this.album.hidden = true;
  }

  /** Leży karta minigry, więc mapy pod nią nie trzeba rysować. */
  get covered(): boolean {
    return !this.card.hidden;
  }

  /** Zabiera ze stołu wszystko poza rankingiem i zdjęciami. */
  private tidy(): void {
    this.panel.hidden = this.card.hidden = this.pop.hidden = this.hand.hidden = this.secret.hidden = this.intel.hidden = true;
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

  /** Sam stół, na którym menu ułoży swoje rzeczy. */
  sweep(): void {
    this.clear();
  }

  close(): void {
    if (this.front.open) this.front.close();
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
    // Do ośmiu osób paski są wysokie. Dalej robią się niższe, tak żeby wszystkie zmieściły się nad kartką z zadaniem.
    const crowd = order.length > 8;
    const tall = crowd ? Math.floor(440 / (order.length - 1)) : 49;
    this.list.classList.toggle('crowd-list', crowd);
    this.list.style.setProperty('--h', `${tall - 3}px`);
    order.forEach((id, i) => {
      const [li, before] = [this.strips[id]!, this.drawn[id]!];
      const general = cast[id]!;
      const name = plain(GENERALS[general]!.name);
      const money = SHOP.money(state.players[id]!.money);
      const place = order.findIndex((other) => power[other] === power[id]) + 1;
      const label = `${place}. ${arcade ? `${name}: ${power[id]} pkt` : `${name}. ${WAR.power}: ${powerText(power[id]!)}, ${landText(landOf(state, id).length)}, ${money}`}`;
      const html = `<i>${place}</i><img src="${this.art.heads[general]}" alt="" width="50" height="50"><span>${name}${arcade ? '' : `<small>${money}</small>`}</span><b>${power[id]}</b>${!arcade && id !== human && state.phase === 'orders' ? `<button type="button" data-act="country" value="${id}" aria-label="${WAR.spyOn(name)}">${icon('spy')}</button>` : ''}`;
      if (before.html !== html) li.innerHTML = html;
      // Zmieniona potęga podskakuje, bo w czasie pokazu patrzy się na mapę.
      if (before.power >= 0 && before.power !== power[id]) li.querySelector('b')!.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
      this.drawn[id] = { html, power: power[id]! };
      li.className = `${id === human ? 'me' : ''}${id === active ? ' active' : ''}${isLight(GENERALS[general]!.uniform) ? ' light' : ''}`;
      li.title = label;
      li.setAttribute('aria-label', label);
      li.style.setProperty('--c', GENERALS[general]!.uniform);
      li.style.width = `${Math.max(id === human ? 224 : 206, 122 + GENERALS[general]!.name.length * 9, 72 + (power[id]! / top) * 164)}px`;
      li.style.transform = `translate(${id === active ? 18 : 0}px, ${down + (id === human ? 3 : 0)}px)`;
      li.style.zIndex = String(i);
      down += id === human ? (crowd ? 44 : 67) : tall;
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
  /** Zdjęcia z tej wojny, od pierwszej rundy. */
  get photos(): (HTMLCanvasElement | HTMLImageElement)[] {
    return [...this.album.querySelectorAll<HTMLCanvasElement | HTMLImageElement>('canvas, img')];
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
    const { name, how } = MINIGAMES[state.minigame]!;
    this.card.innerHTML = `${printHtml(TEXTS.round(state.round, state.settings.rounds), how)}
      <div class="brief"><h1></h1><div class="rest"></div></div>`;
    const { twist } = state;
    const find = <T extends HTMLElement>(what: string) => this.card.querySelector<T>(what)!;
    const [photo, title] = [find<HTMLImageElement>('.print img'), find('h1')];
    const show = (i: number) => {
      const { key, name } = MINIGAMES[i]!;
      photo.src = photoOf(key);
      title.textContent = name;
      title.style.fontSize = titleSize(name);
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
    playFilm(photo, MINIGAMES[state.minigame]!.key);
    find('.rest').innerHTML = restHtml(state.minigame);
    this.card.insertAdjacentHTML('beforeend', `<div class="shelf"></div>
      ${online ? `<div class="crowd"><ul>${cast.map((general) => `<li hidden style="--c:${GENERALS[general]!.uniform}"><img src="${this.art.heads[general]}" alt="${plain(GENERALS[general]!.name)}" width="50" height="50"></li>`).join('')}</ul><p class="ready"></p></div>` : ''}
      <div class="foot">
        ${online ? '' : `<button type="button" class="link-like" data-act="draw">${TEXTS.draw}</button>`}
        ${online ? `<button type="button" class="press" data-act="seen">${ONLINE.ready}<b class="shop-clock"></b></button>` : `<button type="button" class="press" data-act="play">${TEXTS.play}</button>`}
      </div>`);
    find('.print button').hidden = false;
    if (twist) {
      find('.front').insertAdjacentHTML('beforeend', `<div class="stamp${calm ? '' : ' slam'}"><b>${TWIST[twist].name}</b><span>${TWIST[twist].how}</span></div>`);
      this.onStamp();
    }
    this.card.setAttribute('aria-label', name);
    this.card.querySelector<HTMLElement>('.press')?.focus({ preventScroll: true });
  }

  /** Odwraca zdjęcie: na drugiej stronie są dokładne zasady. */
  turn(): void {
    turnPrint(this.card);
  }

  private shelfHtml = '';
  /** Półka w sklepie i zakład, pod zdjęciem minigry. Pusta w pierwszej rundzie, gdy nikogo na nic nie stać. */
  shelf(state: CampaignState, cast: readonly number[], me: number, { buy: chosen, bet, asking }: Choice): void {
    const root = this.card.querySelector<HTMLElement>('.shelf');
    if (!root || !trades(state)) return;
    const { money } = state.players[me]!;
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const rivals = (act: 'victim' | 'loser', picked: number) => `<div>${state.players.filter((p) => p.id !== me).map((p) => `<button type="button" data-act="${act}" value="${p.id}" title="${name(p.id)}" aria-label="${name(p.id)}" aria-pressed="${picked === p.id}"><img src="${this.art.heads[cast[p.id]!]}" alt="" width="50" height="50"></button>`).join('')}</div>`;
    if (asking === 'bet') return this.stock(root, `<div class="victims bets"><b>${SHOP.betWho}</b>${rivals('loser', bet)}</div><button type="button" class="link-like" data-act="bet">${TEXTS.cancel}</button>`);
    const slip = state.settings.bets ? `<button type="button" class="tag slip" data-act="bet" aria-pressed="${bet >= 0}" ${bet < 0 && money - (chosen ? CAMPAIGN.prices[chosen.what] : 0) < CAMPAIGN.bet.price ? 'disabled' : ''}><b>${SHOP.bet}</b><span>${bet < 0 ? SHOP.betHow(state.players.length) : SHOP.betOn(name(bet))}</span><em>${bet < 0 ? SHOP.money(CAMPAIGN.bet.price) : `<img src="${this.art.heads[cast[bet]!]}" alt="" width="44" height="44">`}</em></button>` : '';
    if (!state.shops.length) return this.stock(root, slip);
    const at = shopFor(state, me);
    const { gear, soup } = CAMPAIGN.prices;
    const card = (what: Buy['what'], name: string, how: string, price: number) =>
      `<button type="button" class="tag${how.length > 70 ? ' long' : ''}" data-act="buy" value="${what}" aria-pressed="${chosen?.what === what}" ${money < price ? 'disabled' : ''}><b>${name}</b><span>${how}</span><em>${SHOP.money(price)}</em></button>`;
    let html = '';
    if (at < 0) html = `<p class="far">${SHOP.far(money)}</p>${slip}`;
    else {
      const { owner } = state.land[at]!;
      const what = GEAR[MINIGAMES[state.minigame]!.key];
      html = `<div class="till"><b>${SHOP_NAMES[state.shops.indexOf(at)]}</b><span>${money < Math.min(gear, state.settings.soup ? soup : gear) ? SHOP.poor(money) : SHOP.have(money)}${owner >= 0 && owner !== me ? ` ${SHOP.tax(name(owner))}` : ''}</span></div>
        ${asking === 'soup' ? `<div class="victims"><b>${SOUP.name}. ${SHOP.victim}</b>${rivals('victim', chosen?.what === 'soup' ? chosen.player : -1)}</div><button type="button" class="link-like" data-act="buy" value="soup">${TEXTS.cancel}</button>` : `${card('gear', what.name, what.how, gear)}${state.settings.soup ? card('soup', SOUP.name, chosen?.what === 'soup' ? SHOP.eater(name(chosen.player)) : SOUP.how, soup) : ''}${slip}`}`;
    }
    this.stock(root, html);
  }
  private stock(root: HTMLElement, html: string): void {
    if (html !== this.shelfHtml) this.shelfHtml = root.innerHTML = html;
  }

  /** Czy widać teraz cały stół, a nie tylko własną okolicę. */
  whole = false;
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
      const sign: Icon = order.act === 'build' ? order.what : order.act === 'recruit' ? order.unit : order.act;
      const [what, where] = orderWords(order, names, own);
      return `<li class="${i >= this.dealt ? 'new' : ''}" title="${plain(orderText(order, names, own))}">${icon(sign)}${order.act === 'march' ? `<em>${armyMark(order)}</em>` : ''}<b>${what}</b><span>${plain(where)}</span><button type="button" data-act="drop" value="${i}" aria-label="${TEXTS.undo}">×</button></li>`;
    });
    this.dealt = orders.length;
    const had = task && progressOf(state, me, task);
    this.secret.innerHTML = `<em>${WAR.task}</em>${task ? `<b>${plain(taskText(task, names.victim))}</b><span>${had === null ? '' : `${WAR.had(had, task.n)} `}${WAR.taskPay}</span>` : `<span>${WAR.noTask}</span>`}`;
    // Podpowiedź na początek wojny albo wynik zakładów, dopóki gracz niczego nie zrobi.
    const tip = desk.kind !== 'none' || orders.length ? '' : wasWatched(state, me) ? WAR.watched : betNews(state, names) || (state.round <= 2 ? WAR.hint : '');
    this.hand.innerHTML = `${tip ? `<p class="tip">${tip}</p>` : ''}
      <button type="button" class="whole" data-act="table" aria-pressed="${this.whole}">${this.whole ? WAR.closer : WAR.whole}<kbd>Q</kbd></button>
      <ol class="plan">${slots.join('')}</ol>
      <div class="end"><small>${WAR.income(income)}</small><p class="cash"><b>${draft.money}</b> zł</p><button type="button" class="press" data-act="ready">${TEXTS.ready} <span class="clock" role="timer"></span></button></div>`;
    this.pop.hidden = desk.kind === 'none';
    this.pop.innerHTML = this.desk(planner, names);
  }

  /** Meldunek szpiega: czyj to kraj, jakie ma zadanie i co właśnie rysuje. Null chowa kartkę. */
  report(state: CampaignState, me: number, seen: Orders, cast: readonly number[], names: Names): void {
    const { spy } = state.players[me]!;
    this.intel.hidden = !spy;
    if (!spy) return;
    const { task } = state.players[spy.on]!;
    const own = (id: number) => state.land[id]!.owner === spy.on;
    const shown = seen.filter((o) => o.act === 'march' || o.act === 'shell');
    const html = `<em>${WAR.report}</em><img src="${this.art.heads[cast[spy.on]!]}" alt="" width="50" height="50"><b>${plain(names.player(spy.on))}</b>
      <p>${task ? `<strong>${WAR.hasTask}</strong> ${plain(taskText(task, names.victim))}` : WAR.noTask}</p>
      ${shown.length ? `<ul>${shown.map((o) => `<li>${icon(o.act === 'shell' ? 'shell' : 'march')}${plain(orderText(o, names, own))}</li>`).join('')}</ul>` : `<small>${WAR.spyNothing}</small>`}
      ${spy.until === state.round ? `<small>${WAR.spyLast}</small>` : ''}`;
    if (this.intel.innerHTML !== html) this.intel.innerHTML = html;
  }

  /** Prawy brzeg paska tego gracza w rankingu, na ekranie. */
  strip(player: number): Spot {
    const { right, top, height } = this.strips[player]!.getBoundingClientRect();
    return { x: right - 30 * this.zoom, y: top + height / 2 };
  }

  /** Okienko przy prowincji: co można zrobić z tym, co właśnie jest wybrane. */
  private desk(planner: Planner, names: Names): string {
    const { state, draft, desk, full, me } = planner;
    if (desk.kind === 'none') return '';
    const head = (title: string, text = '') => `<button type="button" class="close" data-act="cancel" aria-label="${TEXTS.close}">×</button><h2>${plain(title)}</h2>${text ? `<p>${plain(text)}</p>` : ''}`;
    const step = (unit: 'soldier' | 'tank', n: number, most: number, least = 0) => `<div class="step"><button type="button" data-act="less" value="${unit}" aria-label="Mniej" ${n > least ? '' : 'disabled'}>−</button><b title="${UNITS[unit].name}, najwyżej ${most}">${icon(unit)}${n}</b><button type="button" data-act="more" value="${unit}" aria-label="Więcej" ${n < most ? '' : 'disabled'}>+</button></div>`;
    const confirm = (text: string) => `<button type="button" class="yes" data-act="confirm">${text}</button>`;
    const spyOn = (player: number) => {
      const { spy } = CAMPAIGN;
      const sent = planner.spying;
      return `<button type="button" class="tool" data-act="country" value="${player}" ${full || sent || draft.money < spy.price ? 'disabled' : ''}>${icon('spy')}<b>${WAR.spy}</b><small>${plain(names.player(player))}</small><em>${SHOP.money(spy.price)}</em></button>`;
    };
    if (desk.kind === 'closed') {
      const { owner } = state.land[desk.at]!;
      return `${head(names.place(desk.at), `${planner.seen[desk.at] ? '' : `${WAR.fog} `}${WAR[desk.why]}`)}${owner >= 0 ? `<div class="tools">${spyOn(owner)}</div>` : ''}`;
    }
    if (desk.kind === 'country') {
      const { spy } = state.players[me]!;
      const note = planner.spying ? WAR.spySent : full ? WAR.full : `${spy?.on === desk.player ? `${WAR.spyIn(names.player(desk.player))}. ` : ''}${WAR.spyHow}`;
      return `${head(WAR.spyOn(names.player(desk.player)), note)}${planner.spying || full ? '' : `<div class="act"><button type="button" class="yes" data-act="confirm" ${draft.money < CAMPAIGN.spy.price ? 'disabled' : ''}>${WAR.spySend}</button></div>`}`;
    }
    if (desk.kind === 'shell') {
      const { fort, soldiers } = draft.land[desk.at]!;
      return `${head(WAR.shellAt(names.place(desk.at)), WAR.shellWill(fort, soldiers))}<div class="act"><button type="button" class="yes" data-act="confirm" ${draft.money < CAMPAIGN.shell.price ? 'disabled' : ''}>${WAR.fire}</button></div>`;
    }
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
    if (desk.aiming) return head(names.place(at), WAR.aim);
    const land = draft.land[at]!;
    const tool = (act: string, value: string, sign: Icon, name: string, price: number, how: string, title: string) =>
      `<button type="button" class="tool" data-act="${act}" value="${value}" title="${title}" ${full || price > draft.money ? 'disabled' : ''}>${icon(sign)}<b>${name}</b><small>${how}</small>${price ? `<em>${SHOP.money(price)}</em>` : ''}</button>`;
    const tools = [
      ...(['factory', 'barracks', 'battery', 'fort'] as const).filter((what) => canBuild(state, draft, at, what)).map((what) => tool('build', what, what, BUILDINGS[what].name, priceOf(draft.land, me, what), BUILDINGS[what].short, BUILDINGS[what].how)),
      ...(canRecruit(state, draft, at) ? (['soldier', 'tank'] as const).map((unit) => tool('recruit', unit, unit, UNITS[unit].name, CAMPAIGN.units[unit].price, UNITS[unit].short, UNITS[unit].how)) : []),
      ...(planner.armed(at) ? [tool('aim', '', 'shell', WAR.shell, CAMPAIGN.shell.price, WAR.shellHow, BUILDINGS.battery.how)] : []),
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
    // Nie wchodzi na podpowiedź u góry.
    const y = Math.max(this.label.offsetHeight + 62, at.y / this.zoom);
    this.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}

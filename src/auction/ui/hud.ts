import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TRAITS, type Deed, type Trait } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { LABELS, THINGS } from '../data/things.ts';
import { askOf, buyersOf, canRaise, dealNow, deed, isOpen, offersOf, scoopOf, spareOf } from '../sim/auction.ts';
import type { AuctionState, Input } from '../sim/types.ts';
import type { World } from './world.ts';

const icon = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const ICONS: Record<Trait, string> = {
  weight: icon('<path d="M8.500 9.500a4 4 0 1 1 7 0H18l3 11H3l3-11zM10.500 7.500a1.700 1.700 0 1 0 3 0 1.700 1.700 0 0 0-3 0z" fill="currentColor" fill-rule="evenodd"/>'),
  sound: icon('<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8.500q3 3.500 0 7M18.500 6q5 6 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  origin: icon('<path d="M5 2v20" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><path d="M6 3h14l-4 4.500L20 12H6z" fill="currentColor"/>'),
  smell: icon('<path d="M6 20q-4-4 0-8t0-8M12 20q-4-4 0-8t0-8M18 20q-4-4 0-8t0-8" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>'),
};
const BOOT = icon('<path d="M7 2h7v10l6 3q2 1 2 5H7z" fill="currentColor"/>');
const YES = '<i class="yes">✓</i>';
const NO = '<i class="no">✗</i>';
const RAISE_KEYS = ['1', '2', '3'];
const BOOT_KEYS = ['Q', 'W', 'E'];
const price = TEXTS.money;
const word = (trait: number, value: number): string => TEXTS.short[TRAITS[trait]!][value]!;

/** Karty do pakowania, a potem kolumna pod każdą skrzynią. */
export class Hud {
  private readonly hats: readonly string[];
  private readonly thumbs: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  private readonly keys = new Map<string, string>();

  constructor(root: HTMLElement, hats: readonly string[], thumbs: readonly string[], send: (input: Input) => void) {
    this.hats = hats;
    this.thumbs = thumbs;
    const each = (html: (k: number) => string) => Array.from({ length: RULES.offers + 1 }, (_, k) => html(k)).join('');
    root.innerHTML = `
      <div class="state"><b class="phase"></b><u class="fuse"><s></s></u><span class="hint"></span><span class="purse"></span></div>
      <div class="pack"><section class="stock"></section><section class="labels"></section><div class="close"></div></div>
      <div class="scoop"></div>
      ${each((k) => `<div class="tag tag${k}"></div>`)}
      ${each((k) => `<section class="col col${k}"><div class="body${k}"></div><u class="fuse"><s></s></u></section>`)}`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
    const press = (e: Event) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-what]');
      if (!button || button.disabled) return;
      send(deed(button.dataset.what as Deed, Number(button.dataset.which)));
      button.blur();
    };
    // Cena zmienia się co chwilę, więc liczy się samo wciśnięcie, a nie puszczenie na tym samym przycisku.
    root.addEventListener('pointerdown', (e) => e.button === 0 && press(e));
    root.addEventListener('click', (e) => e.detail === 0 && press(e));
  }

  reset(): void {
    this.keys.clear();
  }

  /** Wpisuje HTML tylko wtedy, gdy się zmienił. */
  private write(name: string, html: string): void {
    if (this.keys.get(name) === html) return;
    this.keys.set(name, html);
    this.find(name).innerHTML = html;
  }

  update(state: AuctionState, human: number, cast: readonly number[], world: World): void {
    const row = [...offersOf(state, human), human];
    this.top(state, human, cast);
    this.packing(state, human, cast);
    for (let k = 0; k <= RULES.offers; k++) {
      const seller = row[k];
      const tag = this.find(`.tag${k}`);
      const col = this.find(`.col${k}`);
      const shown = seller !== undefined && (state.phase !== 'pack' || seller === human);
      tag.hidden = !shown;
      col.hidden = !shown || state.phase === 'pack';
      if (!shown) continue;
      const at = world.front(k);
      tag.style.transform = `translate(${at.x.toFixed(0)}px,${at.y.toFixed(0)}px) translate(-50%,-50%) rotate(${k % 2 ? 1 : -1.2}deg)`;
      this.write(`.tag${k}`, this.tag(dealNow(state, seller).label));
      if (col.hidden) continue;
      col.style.left = `${at.x.toFixed(0)}px`;
      const deal = dealNow(state, seller);
      const leads = state.phase === 'bid' && deal.leader === human;
      const className = `col col${k}${seller === human ? ' mine' : ''}${leads ? ' leads' : ''}${deal.done ? ' done' : ''}`;
      if (col.className !== className) col.className = className;
      this.write(`.body${k}`, seller === human ? this.own(state, human, cast) : this.offer(state, human, cast, k, seller));
      const fuse = col.querySelector<HTMLElement>('.fuse')!;
      fuse.hidden = state.phase !== 'bid' || deal.done;
      const left = (deal.endsAt - state.tick) / (deal.leader < 0 ? RULES.waitTicks : RULES.goingTicks);
      (fuse.firstElementChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, left * 100)).toFixed(1)}%`;
      fuse.className = `fuse${deal.leader >= 0 && deal.endsAt - state.tick < 130 ? ' hot' : ''}`;
    }
  }

  private top(state: AuctionState, human: number, cast: readonly number[]): void {
    const me = state.players[human]!;
    const phase = state.phase === 'over' ? 'open' : state.phase;
    const sick = state.round < me.sick;
    this.write('.phase', TEXTS.phases[phase]);
    this.write('.hint', phase === 'pack' ? TEXTS.waiting(state.players.filter((p) => p.deal.ready).length, state.players.length)
      : phase === 'look' ? (sick ? TEXTS.sick : me.left ? `${TEXTS.checks(me.left)}. ${TEXTS.checkHow}` : TEXTS.checks(0))
      : phase === 'bid' && state.tick < me.dazedUntil ? TEXTS.dazed : '');
    this.write('.purse', `${TEXTS.cash} <b>${price(spareOf(state, human))}</b>${phase === 'bid' ? `<em class="${me.boots ? '' : 'used'}">${BOOT}</em>` : ''}`);
    const fuse = this.find('.state .fuse');
    fuse.hidden = phase === 'bid' || phase === 'open';
    const whole = phase === 'pack' ? (state.round ? RULES.packTicks : RULES.firstPackTicks) : state.round ? RULES.lookTicks : RULES.firstLookTicks;
    (fuse.firstElementChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, (100 * (state.phaseEndsAt - state.tick)) / whole)).toFixed(1)}%`;
    const late = !fuse.hidden && state.phaseEndsAt - state.tick < 300;
    fuse.className = `fuse${late ? ' hot' : ''}`;

    const scoop = state.phase === 'open' && isOpen(state) ? scoopOf(state) : -1;
    const box = this.find('.scoop');
    box.hidden = scoop < 0;
    if (scoop < 0) return;
    const { item, label, price: paid, leader } = dealNow(state, scoop);
    const cheated = paid > THINGS[item]!.value;
    this.write('.scoop', `<img src="${this.thumbs[label]}" alt=""><span class="arrow" aria-hidden="true"></span><img src="${this.thumbs[item]}" alt="">
      <p><b class="${cheated ? 'bad' : 'good'}">${cheated ? TEXTS.scam : TEXTS.deal}</b>${plain(TEXTS.scamHow(this.name(cast, scoop), THINGS[item]!.name, price(paid)))}<br>${plain(TEXTS.bought(this.name(cast, leader), price(paid)))}. ${cheated ? TEXTS.loss(price(paid - THINGS[item]!.value)) : TEXTS.profit(price(THINGS[item]!.value - paid))}</p>`);
  }

  private name(cast: readonly number[], id: number): string {
    return GENERALS[cast[id]!]!.name;
  }
  private who(cast: readonly number[], id: number): string {
    return `<span class="who" style="--c:${GENERALS[cast[id]!]!.uniform}"><img src="${this.hats[cast[id]!]}" alt="">${plain(this.name(cast, id))}</span>`;
  }

  private tag(label: number): string {
    const { name, value } = THINGS[label]!;
    return `<img src="${this.thumbs[label]}" alt=""><b>${name}</b><strong>${price(value)}</strong>`;
  }

  /** Dwa wybory obok siebie: co idzie do skrzyni i co będzie na niej napisane. */
  private packing(state: AuctionState, human: number, cast: readonly number[]): void {
    const pack = this.find('.pack');
    pack.hidden = state.phase !== 'pack';
    if (pack.hidden) return;
    const { stock, deal, bribes } = state.players[human]!;
    const off = deal.ready ? ' disabled' : '';
    this.write('.stock', `<h2>${TEXTS.what}</h2>${stock.map((item, i) => {
      const { name, value, traits } = THINGS[item]!;
      return `<button type="button" data-what="item" data-which="${i}" aria-pressed="${item === deal.item}"${off}><img src="${this.thumbs[item]}" alt=""><span><b>${name}</b><small>${traits.map((v, k) => word(k, v)).join(', ')}</small></span><strong class="${value < 0 ? 'bad' : ''}">${price(value)}</strong></button>`;
    }).join('')}`);
    this.write('.labels', `<h2>${TEXTS.label}</h2>${LABELS[deal.item]!.map((label, i) => {
      const { name, value, traits } = THINGS[label]!;
      const wrong = traits.flatMap((v, k) => (v === THINGS[deal.item]!.traits[k] ? [] : [TEXTS.traits[TRAITS[k]!].toLowerCase()]));
      const note = i === 0 ? `<small class="yes">${TEXTS.honest}</small>` : wrong.length ? `<small class="no">${TEXTS.differs(wrong.length)}: ${wrong.join(', ')}</small>` : '';
      return `<button type="button" data-what="label" data-which="${i}" aria-pressed="${label === deal.label}"${off}><img src="${this.thumbs[label]}" alt=""><span><b>${name}</b>${note}</span><strong>${price(value)}</strong></button>`;
    }).join('')}`);
    const buyers = buyersOf(state, human).map((id) => this.who(cast, id)).join('');
    const canBribe = !deal.ready && (bribes > 0 || deal.bribed);
    this.write('.close', `<p>${TEXTS.buyers} ${buyers}</p>
      <button type="button" class="bribe" data-what="bribe" data-which="0" aria-pressed="${deal.bribed}"${canBribe ? '' : ' disabled'}><b>${deal.bribed ? TEXTS.bribed : bribes ? TEXTS.bribe : TEXTS.bribeGone}</b><small>${TEXTS.bribeHow}</small></button>
      <button type="button" class="go" data-what="ready" data-which="0"${off}>${deal.ready ? TEXTS.closed : `${TEXTS.close} <kbd>Enter</kbd>`}</button>`);
  }

  /** Cztery cechy z etykiety: czego magazynier jeszcze nie sprawdził, co się zgadza, a co nie. */
  private traits(state: AuctionState, human: number, side: number, label: number): string {
    const me = state.players[human]!;
    const ask = state.phase === 'look' && me.left > 0;
    return `<div class="traits">${THINGS[label]!.traits.map((value, k) => {
      const look = me.looks.find((l) => l.side === side && l.trait === k);
      const fits = look?.value === value;
      const inner = `${ICONS[TRAITS[k]!]}<span>${look && !fits ? `<del>${word(k, value)}</del> ${word(k, look.value)}` : word(k, value)}</span>${look ? (fits ? YES : NO) : ''}`;
      return `<button type="button" data-what="check" data-which="${side * TRAITS.length + k}" title="${TEXTS.traits[TRAITS[k]!]}" class="${look ? (fits ? 'fits' : 'wrong') : ''}"${ask && !look ? '' : ' disabled'}>${inner}</button>`;
    }).join('')}</div>`;
  }

  /** Cudza skrzynia. */
  private offer(state: AuctionState, human: number, cast: readonly number[], side: number, seller: number): string {
    const { deal, sales } = state.players[seller]!;
    const past = sales.filter((sale) => sale.round < state.round && sale.buyer >= 0);
    const head = `<header>${this.who(cast, seller)}${state.round && state.phase !== 'open' ? `<span class="past">${past.length ? `${TEXTS.before}${past.map((sale) => `<span title="${THINGS[sale.item]!.name}"><img src="${this.thumbs[sale.item]}" alt="">${sale.item === sale.label ? YES : NO}</span>`).join('')}` : TEXTS.never}</span>` : ''}</header>`;
    if (state.phase === 'open' || state.phase === 'over') return head + this.result(state, human, cast, seller);
    const traits = this.traits(state, human, side, deal.label);
    if (state.phase !== 'bid') return head + traits;
    return head + traits + this.money(state, human, cast, seller) + this.raise(state, human, cast, side, seller);
  }

  /** Cena i to, kto teraz prowadzi. */
  private money(state: AuctionState, human: number, cast: readonly number[], seller: number): string {
    const deal = dealNow(state, seller);
    const leader = deal.leader < 0 ? `<small>${deal.done ? TEXTS.back : TEXTS.nobody}</small>` : deal.leader === human ? `<small class="yes">${deal.done ? TEXTS.yours : TEXTS.leading}</small>` : this.who(cast, deal.leader);
    return `<div class="money"><strong>${deal.leader < 0 ? '–' : price(deal.price)}</strong>${leader}</div>`;
  }

  private raise(state: AuctionState, human: number, cast: readonly number[], side: number, seller: number): string {
    const me = state.players[human]!;
    const deal = dealNow(state, seller);
    if (deal.done) return `<p class="final">${deal.leader < 0 ? TEXTS.unsold : TEXTS.sold}</p>`;
    const ask = askOf(deal);
    const can = canRaise(state, human, side);
    const text = deal.leader === human ? TEXTS.leading : state.tick < me.dazedUntil ? TEXTS.dazed : can ? (deal.leader < 0 ? TEXTS.first(price(ask)) : TEXTS.raise(price(ask))) : TEXTS.poor;
    const boot = me.boots && deal.leader >= 0 && deal.leader !== human ? `<button type="button" class="boot" data-what="boot" data-which="${side}" title="${plain(TEXTS.boot(this.name(cast, deal.leader)))}">${BOOT}<kbd>${BOOT_KEYS[side]}</kbd></button>` : '';
    return `<div class="act"><button type="button" class="go" data-what="raise" data-which="${side}"${can ? '' : ' disabled'}>${text}${can ? ` <kbd>${RAISE_KEYS[side]}</kbd>` : ''}</button>${boot}</div>`;
  }

  /** Własna skrzynia: co w niej naprawdę jest i ile za nią dają. */
  private own(state: AuctionState, human: number, cast: readonly number[]): string {
    const { deal } = state.players[human]!;
    const head = `<header><b>${TEXTS.mine}</b></header>`;
    if (state.phase === 'open' || state.phase === 'over') return head + this.result(state, human, cast, human);
    const { name, value } = THINGS[deal.item]!;
    const inside = `<div class="inside"><img src="${this.thumbs[deal.item]}" alt=""><p><small>${TEXTS.inside}</small><b>${name}</b><strong class="${value < 0 ? 'bad' : ''}">${price(value)}</strong></p></div>`;
    if (state.phase === 'look') return `${head}${inside}<p class="buyers">${TEXTS.buyers} ${buyersOf(state, human).map((id) => this.who(cast, id)).join('')}</p>`;
    return head + inside + this.money(state, human, cast, human) + (deal.done ? `<p class="final">${deal.leader < 0 ? TEXTS.unsold : TEXTS.sold}</p>` : '');
  }

  /** Po otwarciu: kto kupił, co było w środku i kto na tym zarobił. */
  private result(state: AuctionState, human: number, cast: readonly number[], seller: number): string {
    const { item, label, price: paid, leader } = dealNow(state, seller);
    if (leader < 0) return `<p class="final">${TEXTS.unsold}</p><p class="bought">${TEXTS.back}</p>`;
    const bought = `<p class="bought">${leader === human ? TEXTS.youBought(price(paid)) : plain(TEXTS.bought(this.name(cast, leader), price(paid)))}</p>`;
    if (!isOpen(state)) return bought;
    const { name, value } = THINGS[item]!;
    const gain = value - paid;
    const sum = seller === human ? `<strong class="sum good">${TEXTS.earned(price(paid))}</strong>` : `<strong class="sum ${gain >= 0 ? 'good' : 'bad'}${leader === human ? ' yours' : ''}">${gain >= 0 ? TEXTS.profit(price(gain)) : TEXTS.loss(price(-gain))}</strong>`;
    return `${bought}<div class="inside"><img src="${this.thumbs[item]}" alt=""><p><small>${TEXTS.inside} ${item === label ? YES : NO}</small><b>${name}</b><strong class="${value < 0 ? 'bad' : ''}">${price(value)}</strong></p></div>${sum}`;
  }
}

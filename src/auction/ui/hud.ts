import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, STEP, type Deed } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { extraOf, kindOf, KINDS, SORTS, THINGS, type Sort } from '../data/things.ts';
import { bonusOf, canOffer, crateOf, deed, isMine, isSick, itemsOf, leftOf, onTable, shownOf } from '../sim/auction.ts';
import type { AuctionState, Input } from '../sim/types.ts';
import type { World } from './world.ts';

const icon = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const BOOT = icon('<path d="M7 2h7v10l6 3q2 1 2 5H7z" fill="currentColor"/>');
/** Skarb, rzecz średnia, grat i kłopot: gwiazda, moneta, kapeć i czaszka. Rodzaj widać po kształcie, a nie tylko po kolorze. */
const SIGNS = [
  icon('<path d="M12 2l3 6.700 7.300.800-5.400 5 1.500 7.200L12 18l-6.400 3.700L7.100 14.500 1.700 9.500 9 8.700z" fill="currentColor"/>'),
  icon('<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M9 8h6L9 16h6" fill="none" stroke="#fff" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"/>'),
  icon('<path d="M3 15q0-5 5-5 3 0 5 2t6 2q3 0 3 3v2H3z" fill="currentColor"/><path d="M4 9q2-3 5-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  icon('<path d="M12 2a9 9 0 0 0-5 16.400V22h10v-3.600A9 9 0 0 0 12 2zM8.500 14a2.300 2.300 0 1 1 0-4.600 2.300 2.300 0 0 1 0 4.600zm7 0a2.300 2.300 0 1 1 0-4.600 2.300 2.300 0 0 1 0 4.600zM12 14.500l1.300 2.700h-2.600z" fill="currentColor" fill-rule="evenodd"/>'),
];
/** Co kupuje klient: sztućce, klucz, diament, dom i czaszka. */
const SORT_SIGNS: Record<Sort, string> = {
  food: icon('<path d="M5 2v6a3 3 0 0 0 2 2.800V22h2.500V10.800a3 3 0 0 0 2-2.800V2H10v5.500H9V2H7.500v5.500h-1V2zM15 2c3 1 4.500 5 4.500 9.500 0 1.500-1 2.500-2 2.500V22H15z" fill="currentColor"/>'),
  gear: icon('<path d="M21 6.500a6 6 0 0 1-8 6.300L6.500 20a2.500 2.500 0 0 1-3.600-3.600L10 10a6 6 0 0 1 7-7.700l-3.400 3.400 1.200 3.500 3.500 1.200z" fill="currentColor"/>'),
  shiny: icon('<path d="M6.500 3.500h11L22 9.500 12 21.500 2 9.500z" fill="currentColor"/><path d="M2 9.500h20M9 9.500l3 12 3-12" fill="none" stroke="#0005" stroke-width="1.400"/>'),
  home: icon('<path d="M12 3L1.500 12H5v9h5v-6h4v6h5v-9h3.500z" fill="currentColor"/>'),
  odd: SIGNS[3]!,
};
const sign = (kind: number, more = ''): string => `<i class="sign ${KINDS[kind]}${more}">${SIGNS[kind]}</i>`;
const { money } = TEXTS;
const cost = (item: number): string => `<strong class="${THINGS[item]!.value < 0 ? 'bad' : ''}">${money(THINGS[item]!.value)}</strong>`;

/** Pakowanie po bokach ekranu, a w licytacji kartki pod rzeczami i jeden panel z ceną. */
export class Hud {
  private readonly hats: readonly string[];
  private readonly thumbs: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  private readonly keys = new Map<string, string>();
  /** Do tego ticku przycisk mówi, że ktoś był szybszy. */
  private lateUntil = 0;

  constructor(root: HTMLElement, hats: readonly string[], thumbs: readonly string[], send: (input: Input) => void) {
    this.hats = hats;
    this.thumbs = thumbs;
    root.innerHTML = `
      <div class="state"></div><div class="client"></div>
      <section class="stock"></section><section class="slots"></section><div class="close"></div>
      ${Array.from({ length: RULES.slots }, (_, k) => `<div class="tag tag${k}"></div>`).join('')}
      <div class="lead"></div>
      <section class="bid"><div class="seen"></div><div class="price"><div class="now"></div><u class="fuse"><s></s></u></div><div class="act"></div></section>`;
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
    this.lateUntil = 0;
  }
  late(tick: number): void {
    this.lateUntil = tick + 45;
  }

  /** Wpisuje HTML tylko wtedy, gdy się zmienił. */
  private write(name: string, html: string): void {
    if (this.keys.get(name) === html) return;
    this.keys.set(name, html);
    this.find(name).innerHTML = html;
  }
  private show(name: string, on: boolean): boolean {
    this.find(name).hidden = !on;
    return on;
  }
  private who(cast: readonly number[], id: number): string {
    const { name, uniform } = GENERALS[cast[id]!]!;
    return `<span class="who" style="--c:${uniform}"><img src="${this.hats[cast[id]!]}" alt="">${plain(name)}</span>`;
  }

  update(state: AuctionState, human: number, cast: readonly number[], world: World): void {
    const packing = state.phase === 'pack';
    this.top(state, human, cast);
    for (const name of ['.stock', '.slots', '.close']) this.show(name, packing);
    if (packing) this.packing(state, human, cast);
    this.client(state, human);
    this.tags(state, human, world);
    if (this.show('.bid', state.phase === 'lot' || state.phase === 'spill')) this.bidding(state, human, cast);
    const leads = state.phase === 'lot' && state.leader >= 0;
    if (this.show('.lead', leads)) {
      const at = world.above(state.leader);
      this.find('.lead').style.transform = `translate(${at.x.toFixed(0)}px,${at.y.toFixed(0)}px) translate(-50%,-100%)`;
      this.find('.lead').classList.toggle('mine', state.leader === human);
      this.write('.lead', `${plain(GENERALS[cast[state.leader]!]!.name)} <b>${money(state.price)}</b>`);
    }
  }

  /** Czyja to skrzynia i z jakiego zapasu była pakowana. To, co już wyszło, jest skreślone. */
  private top(state: AuctionState, human: number, cast: readonly number[]): void {
    if (state.phase === 'pack') {
      this.write('.state', `<span>${TEXTS.waiting(state.players.filter((p) => p.ready).length, state.players.length)}</span>`);
      return;
    }
    const { owners } = onTable(state);
    const out = itemsOf(onTable(state)).slice(0, state.seen).map(kindOf);
    const pool = RULES.stock.map((many, kind) => {
      const gone = out.filter((k) => k === kind).length;
      return `<span title="${TEXTS.kindsMany[KINDS[kind]!]}">${Array.from({ length: many }, (_, i) => sign(kind, i < gone ? ' gone' : '')).join('')}</span>`;
    }).join('');
    const seller = owners.includes(human) ? `<b class="yours">${TEXTS.yourCrate}</b>` : `<span>${TEXTS.sells}</span>${owners.map((id) => this.who(cast, id)).join('')}`;
    this.write('.state', `${seller}<span class="pool" title="${TEXTS.composition}">${pool}</span>`);
  }

  /** Tajny klient. Cudzych nie pokazujemy nigdzie, dopóki kupujący nie policzy, ile zarobił. */
  private client(state: AuctionState, human: number): void {
    const sort = SORTS[state.players[human]!.client]!;
    if (!this.show('.client', state.phase !== 'over' && !(state.phase !== 'pack' && onTable(state).owners.includes(human)))) return;
    // Przy pakowaniu stoi pod skrzynią, a w licytacji z boku, żeby nie zasłaniać sprzedawcy.
    this.find('.client').classList.toggle('packs', state.phase === 'pack');
    this.write('.client', `<i class="sort">${SORT_SIGNS[sort]}</i><span>${TEXTS.client} <b>${TEXTS.sorts[sort]}</b></span><strong>${TEXTS.each}</strong>${state.phase === 'pack' ? `<small>${TEXTS.clientLater}</small>` : ''}`);
  }

  private packing(state: AuctionState, human: number, cast: readonly number[]): void {
    const crate = crateOf(state, human);
    const { ready } = state.players[human]!;
    const partner = crate.owners.find((id) => id !== human);
    const mine = crate.slots.filter((_, i) => isMine(crate, human, i));
    const missing = mine.filter((item) => item < 0).length;
    this.write('.stock', `<h2>${partner === undefined ? TEXTS.stock : plain(TEXTS.stockPair(GENERALS[cast[partner]!]!.name))}</h2><div>${crate.stock.map((item, i) => {
      const used = crate.slots.includes(i);
      return `<button type="button" class="${KINDS[kindOf(item)]}" data-what="put" data-which="${i}"${used || ready || !missing ? ' disabled' : ''}${used ? ' data-used' : ''}>${sign(kindOf(item))}<img src="${this.thumbs[item]}" alt=""><b>${THINGS[item]!.name}</b>${cost(item)}</button>`;
    }).join('')}</div>`);
    this.write('.slots', `<h2>${TEXTS.crate}</h2><p>${TEXTS.order}</p><ol>${crate.slots.map((i, slot) => {
      const own = isMine(crate, human, slot);
      const edge = slot === 0 ? TEXTS.top : slot === RULES.slots - 1 ? TEXTS.bottom : '';
      const item = crate.stock[i];
      const inner = item === undefined ? `<em>${own ? TEXTS.empty : TEXTS.partner}</em>` : `<img src="${this.thumbs[item]}" alt=""><b>${THINGS[item]!.name}</b>${cost(item)}`;
      return `<li><span>${slot + 1}<small>${edge}</small></span><button type="button" class="${item === undefined ? '' : KINDS[kindOf(item)]}${own ? '' : ' other'}" data-what="take" data-which="${slot}"${item === undefined || !own || ready ? ' disabled' : ''}>${inner}</button></li>`;
    }).join('')}</ol>`);
    const fuse = `<u class="fuse${state.phaseEndsAt - state.tick < 300 ? ' hot' : ''}"><s></s></u>`;
    this.write('.close', `${fuse}<button type="button" class="go" data-what="ready" data-which="0"${ready || missing ? ' disabled' : ''}>${ready ? TEXTS.closed : missing ? TEXTS.missing(missing) : `${TEXTS.close} <kbd>Enter</kbd>`}</button><p>${TEXTS.left(leftOf(crate))}</p>`);
    this.fuse('.close .fuse', (state.phaseEndsAt - state.tick) / (state.round ? RULES.packTicks : RULES.firstPackTicks));
  }
  private fuse(name: string, left: number): void {
    (this.find(name).firstElementChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, left * 100)).toFixed(1)}%`;
  }

  /** Kartka z nazwą i ceną pod każdą rzeczą na ladzie. Zakryte miejsca mają znak zapytania. */
  private tags(state: AuctionState, human: number, world: World): void {
    const packing = state.phase === 'pack';
    const items = packing ? [] : itemsOf(onTable(state));
    const own = !packing && onTable(state).owners.includes(human);
    // Po młotku widać, za co dopłacił klient kupującego.
    const bought = state.phase === 'spill' && state.leader >= 0;
    const { client } = state.players[bought ? state.leader : human]!;
    // Kartki stykają się bokami, obojętnie jak daleko stoi kamera.
    const wide = Math.min(168, world.front(1).x - world.front(0).x - 4);
    for (let slot = 0; slot < RULES.slots; slot++) {
      const name = `.tag${slot}`;
      if (!this.show(name, !packing)) continue;
      const at = world.front(slot);
      const tag = this.find(name);
      tag.style.width = `${wide.toFixed(0)}px`;
      tag.style.transform = `translate(${at.x.toFixed(0)}px,${at.y.toFixed(0)}px) translate(-50%,0)`;
      const item = items[slot]!;
      const open = slot < state.seen;
      const heard = slot === RULES.slots - 1 && state.players[human]!.stethoscope;
      const extra = open && (!own || bought) ? extraOf([item], client) : 0;
      const className = `tag tag${slot} ${open || own || heard ? KINDS[kindOf(item)] : ''}${open ? '' : ' shut'}${extra ? ' wanted' : ''}`;
      if (tag.className !== className) tag.className = className;
      // Własnej skrzyni nie trzeba pamiętać, a stetoskop mówi tylko, jakiego rodzaju rzecz leży na dnie.
      this.write(name, open ? `<b>${THINGS[item]!.name}</b>${cost(item)}${extra ? `<em>${TEXTS.plus(extra)}</em>` : ''}` : own ? `<b>${THINGS[item]!.name}</b>${cost(item)}` : heard ? `${sign(kindOf(item))}<b>${TEXTS.kinds[KINDS[kindOf(item)]!]}</b>` : '<strong>?</strong>');
    }
  }

  private bidding(state: AuctionState, human: number, cast: readonly number[]): void {
    const me = state.players[human]!;
    const { price, leader } = state;
    const own = onTable(state).owners.includes(human);
    const hidden = RULES.slots - state.seen;
    // Po młotku liczy się to, ile zapłaci klient kupującego, a nie własny.
    const whose = state.phase === 'spill' && leader >= 0 ? leader : human;
    const bonus = own && whose === human ? 0 : bonusOf(state, whose);
    const shown = shownOf(state, whose) - (own && whose === human ? bonusOf(state, human) : 0);
    this.write('.seen', `<small>${state.phase === 'spill' && !hidden ? TEXTS.worth : TEXTS.shown}</small><strong class="${shown < 0 ? 'bad' : ''}">${money(shown)}</strong>${bonus ? `<small class="pays">${TEXTS.pays(bonus)}</small>` : ''}<small>${hidden ? TEXTS.hidden(hidden) : TEXTS.seenAll}</small>`);
    const box = this.find('.bid');
    const leads = leader === human && state.phase === 'lot';
    box.classList.toggle('leads', leads);
    const bar = this.find('.bid .fuse');
    bar.hidden = state.phase !== 'lot' || leader < 0;
    const left = state.phaseEndsAt - state.tick;
    bar.className = `fuse${left < 100 ? ' hot' : ''}`;
    if (!bar.hidden) this.fuse('.bid .fuse', left / RULES.goingTicks);

    if (state.phase === 'spill') {
      const counted = state.tick >= state.phaseEndsAt - RULES.countTicks;
      const gain = shown - price;
      const buyer = leader < 0 ? TEXTS.unsold : leader === human ? TEXTS.youBought(price) : plain(TEXTS.bought(GENERALS[cast[leader]!]!.name, price));
      this.write('.now', `<p class="final">${buyer}</p>`);
      const result = own && leader >= 0 ? `<strong class="sum good">${TEXTS.earned(price / onTable(state).owners.length)}</strong>` : leader < 0 ? '' : `<strong class="sum ${gain >= 0 ? 'good' : 'bad'}${leader === human ? ' yours' : ''}">${gain > 0 ? TEXTS.profit(gain) : gain < 0 ? TEXTS.loss(-gain) : TEXTS.even}</strong>`;
      this.write('.act', counted ? result : '');
      return;
    }
    this.write('.now', `<strong>${leader < 0 ? '0 zł' : money(price)}</strong>${leader < 0 ? `<small>${TEXTS.nobody}</small>` : leader === human ? `<small class="you">${TEXTS.you}</small>` : `<small>${TEXTS.leads}</small>${this.who(cast, leader)}`}`);
    const why = isSick(state, me) ? TEXTS.sick : state.tick < me.dazedUntil ? TEXTS.dazed : state.tick < this.lateUntil ? TEXTS.late : '';
    const [small, big] = RULES.raises;
    const button = (by: number, key: string) => {
      const can = canOffer(state, human, price + by);
      return `<button type="button" class="go${by === big ? ' much' : ''}" data-what="raise" data-which="${(price + by) / STEP}"${can ? '' : ' disabled'}><span>${leader !== human && me.cash < price + by ? TEXTS.poor : TEXTS.raise(price + by)}</span><kbd>${key}</kbd></button>`;
    };
    const boot = me.boots && leader >= 0 && leader !== human ? `<button type="button" class="boot" data-what="boot" data-which="0" aria-label="${TEXTS.boot}">${BOOT}<kbd>Q</kbd></button>` : '';
    this.write('.act', `<div>${button(small, 'Spacja')}${button(big, 'E')}${boot}</div><p class="${why ? 'why' : ''}">${why || `${TEXTS.cash} <b>${money(me.cash)}</b>`}</p>`);
  }
}

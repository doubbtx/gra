import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TRAITS, VALUES, type Trait } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { THINGS } from '../data/things.ts';
import { cluesOf, inGrace, kindOf, lotNow, mayBe, traitOf, worth } from '../sim/auction.ts';
import type { AuctionState } from '../sim/types.ts';
import type { World } from './world.ts';

const icon = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const ICONS: Record<Trait, string> = {
  weight: icon('<path d="M8.500 9.500a4 4 0 1 1 7 0H18l3 11H3l3-11zM10.500 7.500a1.700 1.700 0 1 0 3 0 1.700 1.700 0 0 0-3 0z" fill="currentColor" fill-rule="evenodd"/>'),
  sound: icon('<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8.500q3 3.500 0 7M18.500 6q5 6 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  origin: icon('<path d="M5 2v20" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><path d="M6 3h14l-4 4.500L20 12H6z" fill="currentColor"/>'),
  smell: icon('<path d="M6 20q-4-4 0-8t0-8M12 20q-4-4 0-8t0-8M18 20q-4-4 0-8t0-8" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>'),
};
const BOOT = icon('<path d="M7 2h7v10l6 3q2 1 2 5H7z" fill="currentColor"/>');
const EAR = icon('<path d="M7 9a5 5 0 0 1 10 0c0 4-4 4-4 8a3 3 0 0 1-6 0M10 9a2 2 0 0 1 4 0c0 2-2 2-2 4" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>');

/** Kartki, wskazówka, szepty, cena i wizytówki na stole. */
export class Hud {
  private readonly hats: readonly string[];
  private readonly thumbs: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  /** Co gracz zamierza szepnąć. Null to prawda, bo od niej się zaczyna. */
  private claim: number | null = null;
  private crate = -1;
  /** Kto mówił mi prawdę, a kto kłamał, przy poprzednich skrzyniach. */
  private readonly record = new Map<number, boolean[]>();
  private readonly keys = new Map<string, string>();

  constructor(root: HTMLElement, hats: readonly string[], thumbs: readonly string[]) {
    this.hats = hats;
    this.thumbs = thumbs;
    root.innerHTML = `
      <div class="plates"></div>
      <div class="lot"><div class="cards"></div><u class="fuse"></u></div>
      <div class="know"></div>
      <div class="side"></div>
      <div class="price" hidden><b></b><span></span></div>
      <div class="sale" hidden></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-claim]');
      if (button) this.claim = Number(button.dataset.claim);
      button?.blur();
    });
  }

  reset(): void {
    this.record.clear();
    this.keys.clear();
    this.crate = -1;
  }

  /** Co szepnąć klikniętemu generałowi. */
  claimNow(state: AuctionState, human: number): number {
    const kind = kindOf(state, human);
    return this.claim ?? (kind < 0 ? 0 : traitOf(state, kind));
  }

  /** Wpisuje HTML tylko wtedy, gdy się zmienił. */
  private write(name: string, html: string): void {
    if (this.keys.get(name) === html) return;
    this.keys.set(name, html);
    this.find(name).innerHTML = html;
  }

  update(state: AuctionState, human: number, cast: readonly number[], world: World, over: number): void {
    if (this.crate !== state.crate) {
      this.crate = state.crate;
      this.claim = null;
    }
    const opened = state.phase === 'over' || (state.phase === 'open' && state.tick >= state.phaseAt + RULES.lidTicks);
    if (opened && state.phase === 'open' && state.tick === state.phaseAt + RULES.lidTicks) this.learn(state, human);
    this.cards(state, human, cast, opened, over);
    this.know(state, human, cast, opened);
    this.side(state, human, cast);
    this.plates(state, human, cast, world, over);
    this.money(state, human, cast, world, opened);
    const fuse = this.find('.fuse');
    fuse.hidden = state.phase !== 'show';
    fuse.style.width = `${Math.max(0, (100 * (state.phaseEndsAt - state.tick)) / (state.crate ? RULES.showTicks : RULES.firstTicks))}%`;
  }

  private learn(state: AuctionState, human: number): void {
    state.players.forEach((p, id) => {
      if (p.whisper?.to !== human) return;
      const list = this.record.get(id) ?? [];
      if (list.length > state.crate) return;
      this.record.set(id, [...list, p.whisper.claim === traitOf(state, kindOf(state, id))]);
    });
  }

  private cards(state: AuctionState, human: number, cast: readonly number[], opened: boolean, over: number): void {
    const lot = lotNow(state);
    // Najechanie na generała podświetla cechę, którą on zna. Dzięki temu widać, co mogło go skusić albo wystraszyć.
    const kind = over >= 0 && over !== human ? kindOf(state, over) : -1;
    this.write('.cards', lot.items.map((item, i) => {
      const thing = THINGS[item]!;
      const value = worth(state.crate, item);
      const voices = state.players.flatMap((p, id) => {
        const k = kindOf(state, id);
        return p.whisper?.to === human && k >= 0 && thing.traits[k] === p.whisper.claim ? [`<img src="${this.hats[cast[id]!]}" alt="">`] : [];
      }).join('');
      const state_ = opened ? (i === lot.truth ? 'real' : 'not') : mayBe(state, human, item) ? '' : 'not';
      return `<div class="thing ${state_}"><img class="photo" src="${this.thumbs[item]}" alt=""><b>${thing.name}</b><strong class="${value < 0 ? 'bad' : value >= 250 ? 'rich' : ''}">${TEXTS.money(value)}</strong>
        <span class="traits">${thing.traits.map((v, k) => `<i class="${k === kind ? 'hot' : ''}">${TEXTS.short[TRAITS[k]!][v]}</i>`).join('')}</span><span class="voices">${voices}</span></div>`;
    }).join(''));
  }

  private know(state: AuctionState, human: number, cast: readonly number[], opened: boolean): void {
    const clues = cluesOf(state, human);
    const mine = clues.length
      ? `<small>${TEXTS.know}</small>${clues.map((k) => `<b>${ICONS[TRAITS[k]!]}${TEXTS.values[TRAITS[k]!][traitOf(state, k)]}</b>`).join('')}`
      : `<b class="sick">${TEXTS.sick}</b>`;
    const heard = state.players.flatMap((p, id) => {
      const k = kindOf(state, id);
      if (p.whisper?.to !== human || k < 0) return [];
      const past = (this.record.get(id) ?? []).slice(0, opened ? undefined : state.crate).map((ok) => `<i class="${ok ? 'yes' : 'no'}">${ok ? '✓' : '✗'}</i>`).join('');
      return [`<li>${EAR}${plain(TEXTS.heard(GENERALS[cast[id]!]!.name, TEXTS.values[TRAITS[k]!][p.whisper.claim]!))}<span>${past}</span></li>`];
    }).join('');
    this.write('.know', `<div class="mine">${mine}</div><ul>${heard}</ul>`);
  }

  private side(state: AuctionState, human: number, cast: readonly number[]): void {
    const me = state.players[human]!;
    const kind = kindOf(state, human);
    if (state.phase === 'bid') return this.write('.side', `<div class="shoes" title="">${Array.from({ length: RULES.boots }, (_, i) => `<i class="${i < me.boots ? '' : 'used'}">${BOOT}</i>`).join('')}<span><kbd>Lewy</kbd> rzut</span><span><kbd>S</kbd> schyl się</span></div>`);
    if (state.phase !== 'show' || kind < 0) return this.write('.side', '');
    if (me.whisper) return this.write('.side', `<p class="sent">${plain(TEXTS.sent(GENERALS[cast[me.whisper.to]!]!.name))}</p>`);
    const truth = traitOf(state, kind);
    const chosen = this.claimNow(state, human);
    this.write('.side', `<div class="whisper"><small>${TEXTS.whisper}</small><div>${Array.from({ length: VALUES[kind]! }, (_, v) => `<button type="button" data-claim="${v}" aria-pressed="${v === chosen}">${TEXTS.values[TRAITS[kind]!][v]}<em class="${v === truth ? 'yes' : 'no'}">${v === truth ? TEXTS.truth : TEXTS.lie}</em></button>`).join('')}</div><small>${TEXTS.pick}</small></div>`);
  }

  private plates(state: AuctionState, human: number, cast: readonly number[], world: World, over: number): void {
    const aiming = state.phase === 'show' ? !state.players[human]!.whisper && kindOf(state, human) >= 0 : state.phase === 'bid' && state.players[human]!.boots > 0;
    // Przy otwieraniu skrzyni wszyscy patrzą na nią, więc wizytówki schodzą z drogi.
    this.write('.plates', state.phase === 'open' || state.phase === 'over' ? '' : state.players.map((p, id) => {
      const spot = world.plate(id);
      const kind = kindOf(state, id);
      const what = kind < 0 ? TEXTS.sickShort : TEXTS.knows[TRAITS[kind]!];
      const kinds = [id === human ? 'me' : '', id === over && id !== human && aiming ? 'over' : '', state.phase === 'bid' && !inGrace(state) && !p.up ? 'out' : ''].join(' ');
      return `<span class="${kinds}" style="--c:${GENERALS[cast[id]!]!.uniform};transform:translate(${spot.x.toFixed(0)}px,${spot.y.toFixed(0)}px) translate(-50%,-50%)"><b>${plain(GENERALS[cast[id]!]!.name)}</b><strong>${TEXTS.money(p.cash)}</strong><i>${kind < 0 ? '' : ICONS[TRAITS[kind]!]}${what}</i></span>`;
    }).join(''));
  }

  private money(state: AuctionState, human: number, cast: readonly number[], world: World, opened: boolean): void {
    const me = state.players[human]!;
    const price = this.find('.price');
    price.hidden = state.phase !== 'bid';
    if (!price.hidden) {
      const { x, y } = world.above;
      price.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
      this.write('.price b', TEXTS.money(Math.round(state.price / 5) * 5));
      this.write('.price span', me.up ? TEXTS.holding : inGrace(state) && !me.out ? TEXTS.ready : TEXTS.gone);
      price.className = `price ${me.up ? 'in' : inGrace(state) ? 'soon' : 'out'}`;
    }
    const sale = this.find('.sale');
    sale.hidden = state.phase !== 'open';
    if (sale.hidden) return;
    const { sale: sold } = state;
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    if (!sold) return this.write('.sale', `<b>${TEXTS.unsold}</b>`);
    const lot = lotNow(state);
    const gain = worth(state.crate, lot.items[lot.truth]!) - sold.price;
    const result = opened ? `<strong class="${gain >= 0 ? 'good' : 'bad'}">${gain >= 0 ? TEXTS.profit(TEXTS.money(gain)) : TEXTS.loss(TEXTS.money(-gain))}</strong>` : '';
    this.write('.sale', `<b>${TEXTS.buys(name(sold.winner), TEXTS.money(sold.price))}</b>${sold.second >= 0 && sold.cut ? `<span>${TEXTS.cut(name(sold.second), TEXTS.money(sold.cut))}</span>` : ''}${result}`);
  }
}

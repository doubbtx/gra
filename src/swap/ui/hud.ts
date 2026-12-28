import { GENERALS } from '../../data/generals.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { WEAPONS } from '../data/weapons.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { plain } from '../../ui/plain.ts';
import { results, takers, weaponOf } from '../sim/brawl.ts';
import type { Hall, SwapState } from '../sim/types.ts';

type Handlers = CardHandlers & { onPick: (weapon: number) => void; };


/** Panel menu, wybór broni, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly gear: Record<'hit' | 'hat' | 'dash', HTMLElement>;
  private readonly armoury: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private armouryKey = '';
  private readonly photos: readonly string[];
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, photos: readonly string[], handlers: Handlers) {
    this.hats = art.hats;
    this.photos = photos;
    const slot = (name: 'hit' | 'hat' | 'dash', inner: string) => `<div class="slot ${name}"><span>${inner}</span><kbd>${TEXTS.gear[name]}</kbd></div>`;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span>${slot('hit', '<img alt="" width="64" height="45">')}${slot('hat', '<img alt="" width="56" height="42">')}${slot('dash', '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M3 6h7M1 12h8M3 18h7M12 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>')}<ol class="chips"></ol></header>
      <div class="armoury" hidden><h2><span></span><b></b></h2><p></p><div class="rack"></div></div>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.gear = { hit: find('.slot.hit'), hat: find('.slot.hat'), dash: find('.slot.dash') };
    this.armoury = find('.armoury');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'pick') handlers.onPick(Number(button!.value));
    });
    this.cards = new Cards(root, 'swap', choice, art, handlers);
  }

  private static ranking(state: SwapState): { places: number[]; order: number[] } {
    const { places } = results(state);
    return { places, order: state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: SwapState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: results(state).places,
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.swaps, TEXTS.columns.downs],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.swaps, p.downs];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = this.armouryKey = '';
    this.armoury.hidden = true;
  }

  /** Napisy, które zależą od sali. */
  place({ key }: Hall): void {
    const { choose, lead } = TEXTS.places[key];
    this.armoury.querySelector('h2 span')!.textContent = choose;
    this.armoury.querySelector('p')!.textContent = lead;
  }

  /** Karty z bronią. Zajętą przez dwie osoby da się obejrzeć, ale nie wziąć. */
  updateArmoury(state: SwapState, cast: readonly number[], human: number, wanted: number, seconds: number): void {
    const open = state.phase === 'choose';
    this.armoury.hidden = !open;
    if (!open) return;
    const clock = this.armoury.querySelector('b')!;
    if (clock.textContent !== String(seconds)) clock.textContent = String(seconds);
    const key = `${wanted} ${state.players.map((p) => p.pick).join()}`;
    if (key === this.armouryKey) return;
    this.armouryKey = key;
    this.armoury.querySelector('.rack')!.innerHTML = WEAPONS.map((weapon, i) => {
      const { name, how } = TEXTS.weapons[weapon.key];
      const mine = state.players[human]!.pick === i || (wanted === i && takers(state, i) < RULES.sameWeapon);
      const full = !mine && takers(state, i) >= RULES.sameWeapon;
      const owners = state.players.filter((p) => p.pick === i).map((p) => `<img src="${this.hats[cast[p.id]!]}" alt="${plain(GENERALS[cast[p.id]!]!.name)}" width="48" height="36">`).join('');
      return `<button type="button" data-act="pick" value="${i}" tabindex="-1" aria-pressed="${mine}" ${full ? 'disabled' : ''}><img src="${this.photos[i]}" alt="" width="240" height="170"><b>${name}</b><span>${how}</span><i>${owners}${full ? `<em>${TEXTS.taken}</em>` : ''}</i></button>`;
    }).join('');
  }

  update(state: SwapState, cast: readonly number[], human: number, seconds: number): void {
    const clock = String(seconds);
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'play' && seconds <= 10);
    this.updateGear(state, cast, human);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, state.players[id]!.points, id === human)).join('');
  }

  /** Co jest w ręce i co już gotowe. Pasek pod obrazkiem rośnie, aż znów można. */
  private updateGear(state: SwapState, cast: readonly number[], human: number): void {
    const me = state.bodies[state.players[human]!.body]!;
    const hat = state.hats[human]!;
    const weapon = weaponOf(me);
    const show = (slot: HTMLElement, src: string, left: number, total: number) => {
      const image = slot.querySelector('img');
      if (image && image.getAttribute('src') !== src) image.src = src;
      slot.classList.toggle('ready', left <= 0);
      slot.style.setProperty('--full', String(left <= 0 ? 1 : Math.round((1 - Math.min(1, left / total)) * 50) / 50));
    };
    show(this.gear.hit, this.photos[Math.max(0, me.weapon)]!, me.readyAt - state.tick, weapon.windup + weapon.second + weapon.rest);
    show(this.gear.hat, this.hats[cast[human]!]!, hat.mode === 'on' ? hat.readyAt - state.tick : Math.max(1, hat.readyAt - state.tick), (state.players[human]!.twin ? RULES.twin : RULES.hat).ready);
    show(this.gear.dash, '', me.dashReadyAt - state.tick, RULES.dashCooldown);
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 1900);
  }

  hint(text: string): void {
    if (this.tip.textContent === text) return;
    this.tip.textContent = text;
    this.tip.hidden = !text;
  }

  announce(text: string, small = false): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.toggle('small', small);
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}

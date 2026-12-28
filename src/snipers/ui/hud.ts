import type { Gun } from '../data/guns.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { placesOf } from '../sim/snipers.ts';
import type { SniperState } from '../sim/types.ts';

type Handlers = CardHandlers;


/** Prawdziwy minus zamiast łącznika, bo tu często schodzi się poniżej zera. */
const signed = (points: number): string => String(points).replace('-', '−');

/** Panel menu, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly held: HTMLElement;
  private readonly card: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol><b class="held"></b></header>
      <div class="big" aria-live="assertive"></div>
      <p class="gun" hidden><b></b><span></span></p>
      <p class="note"></p>
      <p class="tip" hidden></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.held = find('.held');
    this.card = find('.gun');
    this.cards = new Cards(root, 'snipers', choice, art, handlers);
  }

  private static ranking(state: SniperState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: SniperState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.hits, TEXTS.columns.shots, TEXTS.columns.farthest],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.hits, p.shots, p.farthest ? TEXTS.meters(p.farthest) : ''];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.card.hidden = true;
    this.chipsKey = '';
  }

  update(state: SniperState, cast: readonly number[], human: number): void {
    const seconds = state.phase === 'shoot' ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : RULES.shootTicks / TICKS_PER_SECOND;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'shoot' && seconds <= 10);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, signed(state.players[id]!.points), id === human)).join('');
  }

  /** Jaka broń jest w rękach. `card` pokazuje przy tym kartkę z nazwą i z tym, czego się spodziewać. */
  arm({ name, how }: Pick<Gun, 'name' | 'how'>, card: boolean): void {
    if (this.held.textContent !== name) {
      this.held.textContent = this.card.querySelector('b')!.textContent = name;
      this.card.querySelector('span')!.textContent = how;
    }
    this.card.hidden = !card;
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

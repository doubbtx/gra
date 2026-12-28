import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { placesOf } from '../sim/loop.ts';
import type { LoopState } from '../sim/types.ts';

type Handlers = CardHandlers;


/** Panel menu, pasek z punktami i napisy w grze. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly round: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><span class="round"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.round = find('.round');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.cards = new Cards(root, 'loop', choice, art, handlers);
  }

  private static ranking(state: LoopState): { places: number[]; order: number[] } {
    const places = placesOf(state);
    return { places, order: state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: LoopState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: placesOf(state),
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.own, TEXTS.columns.copies, TEXTS.columns.steals],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.points - p.copyPoints, p.copyPoints, p.steals];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = '';
  }

  update(state: LoopState, cast: readonly number[], human: number, seconds: number): void {
    const clock = String(seconds);
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'work' && seconds <= 3);
    const round = TEXTS.round(state.round + 1, RULES.rounds);
    if (this.round.textContent !== round) this.round.textContent = round;
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, state.players[id]!.points, id === human)).join('');
  }

  tell(text: string): void {
    this.note.textContent = text;
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), 2400);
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

import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { results } from '../sim/parade.ts';
import type { Show } from '../sim/types.ts';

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
  private readonly write: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>
      <p class="write" hidden><kbd></kbd><span></span></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.write = find('.write');
    this.cards = new Cards(root, 'parade', choice, art, handlers);
  }

  private static ranking(state: Show): { places: number[]; order: number[] } {
    const { places } = results(state);
    return { places, order: state.players.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b) };
  }

  showResults(state: Show, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: results(state).places,
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.catches, TEXTS.columns.caught, TEXTS.columns.wrong],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.catches, p.caught, p.wrong];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chalk('off');
    this.chipsKey = '';
  }

  update(state: Show, cast: readonly number[], human: number): void {
    const seconds = state.phase === 'march' ? Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND) : RULES.marchTicks / TICKS_PER_SECOND;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'march' && seconds <= 10);
    const { order } = Hud.ranking(state);
    const key = order.map((id) => `${id}:${state.players[id]!.points}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => chip(cast[id]!, this.hats[cast[id]!]!, signed(state.players[id]!.points), id === human)).join('');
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

  /** Przypomina o kredzie: `ready` to można ją wziąć, a `held`, że czeka na kierunek. */
  chalk(how: 'off' | 'ready' | 'held'): void {
    this.write.hidden = how === 'off';
    if (this.write.dataset.how === how) return;
    this.write.dataset.how = how;
    this.write.querySelector('kbd')!.textContent = how === 'held' ? 'W A S D' : 'Spacja';
    this.write.querySelector('span')!.textContent = how === 'held' ? TEXTS.chalkPick : TEXTS.chalkReady;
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

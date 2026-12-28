import { roundsFor } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { Cards, type CardHandlers, type Choice } from '../../ui/cards.ts';
import type { Portraits } from '../../ui/figure.ts';
import { chip } from '../../ui/chip.ts';
import { results } from '../sim/race.ts';
import type { RunState } from '../sim/types.ts';

/** Karta na dole: kim się jest i co teraz robić. `charge` od 0 do 1 mówi, ile brakuje dźwigni. */
export type Card = { name?: string; how: string; charge?: number };
type Handlers = CardHandlers;


/** Panel menu, pasek z punktami i napisy w biegu. */
export class Hud {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly round: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  private handKey = '';
  private charge = -1;
  /** Karta z zasadami, pauza i wyniki: wspólne dla wszystkich minigier. */
  readonly cards: Cards;

  constructor(root: HTMLElement, choice: Choice, art: Portraits, handlers: Handlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <header class="bar" hidden><span class="clock"></span><span class="round"></span><ol class="chips"></ol><span class="keys">${TEXTS.keysHint}</span></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="hand" hidden></p>`;
    this.bar = root.querySelector('.bar')!;
    this.clock = root.querySelector('.clock')!;
    this.round = root.querySelector('.round')!;
    this.chips = root.querySelector('.chips')!;
    this.big = root.querySelector('.big')!;
    this.note = root.querySelector('.note')!;
    this.hand = root.querySelector('.hand')!;
    this.cards = new Cards(root, 'trap-run', choice, art, handlers);
  }

  showResults(state: RunState, cast: readonly number[], human: number): void {
    this.setPlaying(false);
    this.cards.showResults({
      places: results(state).places,
      points: state.players.map((p) => p.points),
      columns: [TEXTS.columns.victims, TEXTS.columns.thrown],
      cells: (id) => {
        const p = state.players[id]!;
        return [p.victims, p.thrown];
      },
    }, cast, human);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.announce('');
    this.tell('');
    this.showCard(null);
    this.chipsKey = '';
  }

  update(state: RunState, cast: readonly number[], human: number, seconds: number): void {
    const clock = String(Math.max(0, seconds));
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('late', state.phase === 'race' && seconds <= 5);
    const round = state.phase === 'break' ? TEXTS.break : TEXTS.round(state.round + 1, roundsFor(state.players.length));
    if (this.round.textContent !== round) this.round.textContent = round;

    const { places } = results(state);
    const order = state.players.map((p) => p.id).sort((a, b) => places[a]! - places[b]! || a - b);
    const key = order.map((id) => `${id}:${state.players[id]!.points}:${state.players[id]!.side}:${state.players[id]!.place}:${state.bullets.includes(id)}`).join();
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.innerHTML = order.map((id) => {
      const { place, side, points } = state.players[id]!;
      const kind = [place === 'below' && 'out', side === 'tower' && 'tower'].filter(Boolean).join(' ');
      return chip(cast[id]!, this.hats[cast[id]!]!, points, id === human, kind, state.bullets.includes(id) ? '<i class="round-in" title="Ma nabój"></i>' : '');
    }).join('');
  }

  showCard(card: Card | null): void {
    const charge = card ? Math.round(Math.min(1, card.charge ?? 1) * 40) / 40 : 0;
    const key = card ? `${card.name}:${card.how}:${charge >= 1}:${card.charge === undefined}` : '';
    if (charge !== this.charge) {
      this.charge = charge;
      this.hand.style.setProperty('--charge', String(charge));
    }
    if (key === this.handKey) return;
    this.handKey = key;
    this.hand.hidden = !card;
    if (!card) return;
    this.hand.classList.toggle('plain', card.charge === undefined);
    this.hand.classList.toggle('ready', charge >= 1);
    this.hand.innerHTML = `${card.name ? `<b>${card.name}</b>` : ''}<span>${card.how}</span>`;
  }

  tell(text: string, more = ''): void {
    this.note.replaceChildren(text, ...(more ? [document.createElement('br'), more] : []));
    clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => this.tell(''), more ? 2600 : 1700);
  }

  announce(text: string): void {
    if (this.big.textContent === text) return;
    this.big.textContent = text;
    this.big.classList.remove('pop');
    void this.big.offsetWidth;
    if (text) this.big.classList.add('pop');
  }
}

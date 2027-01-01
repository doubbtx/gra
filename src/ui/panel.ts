import type { MinigameKey } from '../campaign/data/minigames.ts';
import { Cards, ordered, signed, type CardHandlers, type Choice } from './cards.ts';
import { chip } from './chip.ts';
import type { Portraits } from './figure.ts';

export const PANEL = {
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
} as const;

/** Karty, górna belka i napisy na środku. Wspólne dla minigier zbudowanych na `src/game/shell.ts`. */
export class Panel {
  private readonly bar: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly big: HTMLElement;
  private readonly note: HTMLElement;
  private readonly tip: HTMLElement;
  /** Miejsce na napisy i znaczki samej minigry. */
  readonly own: HTMLElement;
  private readonly hats: readonly string[];
  private noteTimer = 0;
  private chipsKey = '';
  /** Karta z zasadami, pauza i wyniki. */
  readonly cards: Cards;

  constructor(root: HTMLElement, key: MinigameKey, choice: Choice, art: Portraits, handlers: CardHandlers) {
    this.hats = art.hats;
    root.innerHTML = `
      <div class="own"></div>
      <header class="bar" hidden><span class="clock"></span><ol class="chips"></ol></header>
      <div class="big" aria-live="assertive"></div>
      <p class="note"></p>
      <p class="tip" hidden></p>`;
    const find = (name: string) => root.querySelector<HTMLElement>(name)!;
    this.own = find('.own');
    this.bar = find('.bar');
    this.clock = find('.clock');
    this.chips = find('.chips');
    this.big = find('.big');
    this.note = find('.note');
    this.tip = find('.tip');
    this.cards = new Cards(root, key, choice, art, handlers);
  }

  setPlaying(on: boolean): void {
    this.bar.hidden = !on;
    this.own.hidden = !on;
    this.announce('');
    this.tell('');
    this.hint('');
    this.chipsKey = '';
  }

  /** Kratki graczy. `more` to HTML dołożony przez minigrę, a `kind` to dodatkowe klasy. */
  score(places: readonly number[], points: readonly (number | string)[], cast: readonly number[], human: number, more: (player: number) => string = () => '', kind: (player: number) => string = () => ''): void {
    const html = ordered(places).map((id) => chip(cast[id]!, this.hats[cast[id]!]!, typeof points[id] === 'number' ? signed(points[id]) : points[id]!, id === human, kind(id), more(id))).join('');
    if (html === this.chipsKey) return;
    this.chipsKey = this.chips.innerHTML = html;
  }

  /** Napis na lewo od kratek: czas albo numer rundy. */
  time(text: string, late = false): void {
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle('late', late);
  }

  /** `tone` to kolor według docs/UI-PC.md: `good` coś się udało, `bad` coś straciłeś. */
  tell(text: string, tone: '' | 'good' | 'bad' = ''): void {
    this.note.textContent = text;
    this.note.className = `note ${tone}`.trim();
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

/** „1:05” z sekund. */
export const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

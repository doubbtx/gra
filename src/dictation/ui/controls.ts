import { ALPHABET } from '../data/spelling.ts';
import { canType, encode, IDLE_INPUT, MAX_LENGTH, missing, sumOf } from '../sim/dictation.ts';
import type { DictationState, Input } from '../sim/types.ts';

export type Desk = {
  /** Kleks w rywala numer `index`. */
  toss(index: number): void;
  repeat(): void;
  /** Ktoś wcisnął literę. */
  typed(): void;
};

/** Kartka gracza. Tekst jest w zwykłym polu, więc kursor i kasowanie działają od razu, a do symulacji idzie w kawałkach. */
export class Controls {
  private readonly field: HTMLInputElement;
  private readonly desk: Desk;
  private round = -1;
  private sending = false;
  private whom = -1;
  active = false;

  constructor(field: HTMLInputElement, desk: Desk) {
    this.field = field;
    this.desk = desk;
    field.maxLength = MAX_LENGTH;
    field.addEventListener('input', () => this.tidy());
    field.addEventListener('paste', (e) => e.preventDefault());
    field.addEventListener('drop', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      const digit = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
      // Z Altem to może być litera z ogonkiem, więc cyfry liczą się tylko same.
      if (digit && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (!e.repeat) desk.toss(Number(digit[1]) - 1);
      } else if (e.code === 'Tab') {
        if (!e.repeat) desk.repeat();
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (!e.repeat) this.send();
      } else return;
      e.preventDefault();
    });
  }

  get text(): string {
    return this.field.value;
  }

  /** Zostawia tylko to, co da się napisać na tej maszynie: małe litery i spacje. */
  private tidy(): void {
    const { value, selectionStart } = this.field;
    const keep = (text: string) => [...text.toLowerCase()].filter((letter) => ALPHABET.includes(letter)).join('');
    const clean = keep(value);
    if (clean !== value) {
      const at = keep(value.slice(0, selectionStart ?? value.length)).length;
      this.field.value = clean;
      this.field.setSelectionRange(at, at);
    }
    this.desk.typed();
  }

  /** Litera z przycisku na ekranie. */
  insert(letter: string): void {
    const { field } = this;
    if (!this.active || field.readOnly || field.value.length >= MAX_LENGTH) return;
    field.setRangeText(letter, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, 'end');
    this.tidy();
  }

  send(): void {
    if (this.active && !this.field.readOnly && this.text.trim()) this.sending = true;
  }

  toss(whom: number): void {
    if (this.active) this.whom = whom;
  }

  clear(): void {
    this.sending = false;
    this.whom = -1;
  }

  /** Nowa partia: kartka jest pusta. */
  reset(): void {
    this.round = -1;
    this.field.value = '';
    this.clear();
  }

  /** Nowa kartka i blokada przy zaciętej maszynie. Zaraz po ticku, bo inaczej pierwsza litera po dyktowaniu by przepadła. */
  sync(state: DictationState, human: number): void {
    if (this.round !== state.round || state.phase === 'countdown') {
      this.round = state.round;
      this.field.value = '';
      this.clear();
    }
    const free = canType(state, state.players[human]!);
    // Enter czeka, aż symulacja go przyjmie: zatnie maszynę, uzna słowo albo jeszcze zbiera litery.
    if (!free) this.sending = false;
    this.field.readOnly = !free || this.sending;
  }

  /** Rozkaz na jeden tick. */
  read(state: DictationState, human: number): Input {
    const me = state.players[human]!;
    this.sync(state, human);
    // Przez internet gra liczy się trochę naprzód. Kto w tym czasie nie trzyma kartki, ten wygląda, jakby go nie było.
    if (state.phase === 'ready') return { ...IDLE_INPUT, sheet: state.round };
    if (state.phase !== 'write') return IDLE_INPUT;
    const input: Input = { ...IDLE_INPUT, sheet: state.round, letters: me.chunks[0]! };
    if (this.whom >= 0) {
      input.toss = true;
      input.whom = this.whom;
      this.whom = -1;
    }
    Object.assign(input, missing(me, this.text));
    if (this.sending) {
      input.send = true;
      input.sum = sumOf(encode(this.text));
    }
    return input;
  }

  /** Klawiatura zawsze pisze po kartce. */
  focus(): void {
    if (this.active && document.activeElement !== this.field) this.field.focus({ preventScroll: true });
  }
}

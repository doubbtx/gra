import { encode, missing, sumOf } from '../../dictation/sim/dictation.ts';
import { ALPHABET } from '../../dictation/data/spelling.ts';
import { RULES } from '../data/rules.ts';
import { canPick, canShow, IDLE_INPUT, isOpen, numberOf, taskOf, turnOf } from '../sim/exam.ts';
import type { ExamState, Input } from '../sim/types.ts';

/** Tyle ticków po odpowiedzi kartka jeszcze nie działa, żeby podwójne kliknięcie nie wygadało odpowiedzi. */
const PAUSE = 20;

/** Suwak skacze po okrągłych liczbach. Dokładną można wpisać. */
const stepOf = (range: number): number => {
  let step = 1;
  while (range / step > 400) step *= String(step).startsWith('2') ? 2.5 : 2;
  return step;
};

/** Odpowiedzi gracza: cyfry i kliknięcia, a przy liczbie i fałszywce pole tekstowe z suwakiem. */
export class Controls {
  private readonly field: HTMLInputElement;
  private readonly slider: HTMLInputElement;
  private turn = -1;
  private order: Partial<Input> | null = null;
  /** Fałszywka jest oddana, ale jeszcze nie doszły wszystkie jej kawałki. */
  private sending = false;
  private state: ExamState | null = null;
  private human = 0;
  active = false;
  /** Gracz oddał prawdę zamiast fałszywki. Trwa, aż zacznie pisać od nowa. */
  refused = false;

  constructor(field: HTMLInputElement, slider: HTMLInputElement) {
    this.field = field;
    this.slider = slider;
    field.maxLength = RULES.letters;
    field.addEventListener('input', () => {
      this.refused = false;
      this.tidy();
      if (this.kind === 'number' && field.value) slider.value = field.value;
    });
    slider.addEventListener('input', () => (field.value = slider.value));
    slider.addEventListener('pointerup', () => field.focus({ preventScroll: true }));
    field.addEventListener('drop', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (!this.active || !this.state || e.repeat) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        // Enter na przycisku i tak go kliknie.
        if (this.typing) this.send();
        else return;
      } else if (digit && !this.typing && !e.altKey && !e.ctrlKey && !e.metaKey) this.pick(Number(digit[1]) - 1);
      else return;
      e.preventDefault();
    });
  }

  private get kind() {
    return this.state ? taskOf(this.state).kind : 'choice';
  }

  /** Czy teraz się pisze: liczbę albo fałszywkę. */
  get typing(): boolean {
    const { state } = this;
    return state?.phase === 'ask' && this.kind !== 'choice' && state.players[this.human]!.doneAt < 0;
  }

  get text(): string {
    return this.field.value;
  }

  private tidy(): void {
    const { value, selectionStart } = this.field;
    const allowed = this.kind === 'number' ? '0123456789' : ALPHABET;
    const keep = (text: string) => [...text.toLowerCase()].filter((letter) => allowed.includes(letter)).join('');
    const clean = keep(value);
    if (clean === value) return;
    const at = keep(value.slice(0, selectionStart ?? value.length)).length;
    this.field.value = clean;
    this.field.setSelectionRange(at, at);
  }

  /** Litera z przycisku na ekranie. */
  insert(letter: string): void {
    const { field } = this;
    if (!this.typing || field.readOnly || field.value.length >= RULES.letters) return;
    field.setRangeText(letter, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, 'end');
  }

  /** Wybiera odpowiedź, a gdy już jest wybrana, podnosi kartkę z tą literą. */
  pick(index: number): void {
    const { state, human } = this;
    if (!this.active || !state || !isOpen(state) || this.typing) return;
    const me = state.players[human]!;
    if (me.doneAt < 0) {
      if (canPick(state, human, index)) this.order = { send: true, value: index };
    } else if (index < 4 && state.tick - me.doneAt >= PAUSE && canShow(state, human)) this.order = { hold: true, show: index };
  }

  send(): void {
    if (!this.active || !this.typing || !this.text.trim()) return;
    if (this.kind === 'number') this.order = { send: true, value: Number(this.text) };
    else this.sending = true;
  }

  reset(): void {
    this.turn = -1;
    this.order = null;
  }

  /** Nowe pytanie czyści kartkę. Zaraz po ticku, żeby nie przepadła pierwsza litera. */
  sync(state: ExamState, human: number): void {
    this.state = state;
    this.human = human;
    const turn = turnOf(state);
    if (this.turn !== turn || state.phase === 'countdown') {
      this.turn = turn;
      this.order = null;
      this.sending = this.refused = false;
      this.field.value = '';
      if (this.kind === 'number') {
        const [, , , from, to] = numberOf(state);
        Object.assign(this.slider, { min: String(from), max: String(to), step: String(stepOf(to - from)), value: String(Math.round((from + to) / 2)) });
      }
    }
    const me = state.players[human]!;
    if (this.sending && (me.tooTrue || me.doneAt >= 0)) {
      // Komisja nie przyjmuje prawdy, więc trzeba zmyślić coś innego.
      if (me.tooTrue) this.field.value = '';
      this.refused = me.tooTrue;
      this.sending = false;
    }
    this.field.readOnly = !this.typing || this.sending;
  }

  /** Rozkaz na jeden tick. */
  read(state: ExamState, human: number): Input {
    this.sync(state, human);
    if (state.phase !== 'ready' && !isOpen(state)) return IDLE_INPUT;
    const input: Input = { ...IDLE_INPUT, turn: turnOf(state) };
    if (state.phase === 'ready') return input;
    Object.assign(input, this.order);
    this.order = null;
    if (!this.typing || this.kind !== 'lie') return input;
    const me = state.players[human]!;
    // Stara prawda zostaje na kartce, dopóki gracz nie wpisze czegoś nowego.
    Object.assign(input, { slot: 0, letters: me.chunks[0]! }, missing(me, this.text));
    if (this.sending) Object.assign(input, { send: true, sum: sumOf(encode(this.text)) });
    return input;
  }

  /** Klawiatura od razu pisze. */
  focus(): void {
    if (this.active && this.typing && document.activeElement !== this.field && document.activeElement !== this.slider) this.field.focus({ preventScroll: true });
  }
}

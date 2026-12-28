import { RULES } from '../data/rules.ts';
import { canCall, canLay } from '../sim/liar.ts';
import type { LiarState } from '../sim/types.ts';

type Spot = { x: number; y: number };

/** Klik albo cyfra zaznacza kartę, Enter kładzie, spacja sprawdza, a klik w generała to kopniak. */
export class Controls {
  readonly pointer: Spot = { x: -1, y: -1 };
  active = false;
  onRelease: () => void = () => {};
  /** Zaznaczone karty w kolejności zaznaczania. Czwarta wyrzuca pierwszą. */
  private chosen: number[] = [];
  /** Karta pod myszą, od 1. */
  over = 0;
  private want = { lay: false, call: false };
  private at: Spot | null = null;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (digit) this.toggle(Number(digit[1]) - 1);
      if (e.code === 'Enter' || e.code === 'NumpadEnter') this.lay();
      if (e.code !== 'Space') return;
      e.preventDefault();
      this.call();
    });
    addEventListener('pointermove', (e) => Object.assign(this.pointer, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.at = { x: e.clientX, y: e.clientY };
    });
  }

  toggle(slot: number): void {
    this.chosen = this.chosen.includes(slot) ? this.chosen.filter((s) => s !== slot) : [...this.chosen, slot].slice(-RULES.most);
    this.want.lay = false;
  }
  lay(): void {
    this.want.lay = true;
  }
  call(): void {
    this.want.call = true;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.want = { lay: false, call: false };
    this.at = null;
  }
  clear(): void {
    this.want = { lay: false, call: false };
    this.at = null;
  }
  reset(): void {
    this.clear();
    this.chosen = [];
    this.over = 0;
  }

  get mask(): number {
    return this.chosen.reduce((sum, slot) => sum | (1 << slot), 0);
  }

  /** Rozkaz na ten tick. Enter wciśnięty chwilę za wcześnie czeka, aż będzie można położyć. */
  take(state: LiarState, human: number): { touch: number; over: number; lay: boolean; call: boolean; at: Spot | null } {
    const me = state.players[human]!;
    if (state.phase === 'deal' || state.tick < me.numb) this.chosen = [];
    this.chosen = this.chosen.filter((slot) => (me.hand[slot] ?? -1) >= 0);
    if (state.turn !== human || !this.chosen.length) this.want.lay = false;
    const lay = this.want.lay && canLay(state, human);
    const call = this.want.call && canCall(state, human);
    if (lay) this.want.lay = false;
    this.want.call = false;
    const { at, mask: touch, over } = this;
    this.at = null;
    return { touch, over, lay, call, at };
  }
}

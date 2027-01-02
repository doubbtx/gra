import { RULES, STEP } from '../data/rules.ts';
import { IDLE_INPUT, deed } from '../sim/auction.ts';
import type { Input } from '../sim/types.ts';

const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
const DUCK = ['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight'];

/** Spacja i E podbijają, Q rzuca butem, S schyla, cyfry pakują, a Enter zabija wieko. To samo robią przyciski na ekranie. */
export class Controls {
  private queue: Input[] = [];
  active = false;
  /** Cena, którą gracz ma na ekranie. Podbija od niej, a nie od tej, którą ktoś właśnie dał. */
  price = 0;
  onRelease: () => void = () => {};

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      const digit = DIGITS.indexOf(e.code);
      if (e.code === 'Space') this.push(deed('raise', (this.price + RULES.raises[0]) / STEP));
      else if (e.code === 'KeyE') this.push(deed('raise', (this.price + RULES.raises[1]) / STEP));
      else if (e.code === 'KeyQ') this.push(deed('boot'));
      else if (DUCK.includes(e.code)) this.push(deed('duck'));
      else if (e.code === 'Enter') this.push(deed('ready'));
      else if (digit >= 0) this.push(deed('put', digit));
      else return;
      e.preventDefault();
    });
  }

  /** Jeden rozkaz na tick, więc szybkie kliknięcia czekają w kolejce. */
  push(input: Input): void {
    if (this.active && this.queue.length < 4) this.queue.push(input);
  }
  next(): Input {
    return this.queue.shift() ?? IDLE_INPUT;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.queue = [];
  }
  clear(): void {
    this.queue = [];
  }
  reset(): void {
    this.queue = [];
  }
}

import { IDLE_INPUT, deed } from '../sim/auction.ts';
import type { Input } from '../sim/types.ts';

const RAISE = ['Digit1', 'Digit2', 'Digit3'];
const PADS = ['Numpad1', 'Numpad2', 'Numpad3'];
const BOOT = ['KeyQ', 'KeyW', 'KeyE'];
const DUCK = ['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight'];

/** Cyfry podbijają, litery pod nimi rzucają butem, S schyla, a Enter zabija wieko. Resztę robią przyciski na ekranie. */
export class Controls {
  private queue: Input[] = [];
  active = false;
  onRelease: () => void = () => {};

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      const raise = Math.max(RAISE.indexOf(e.code), PADS.indexOf(e.code));
      if (raise >= 0) this.push(deed('raise', raise));
      else if (BOOT.includes(e.code)) this.push(deed('boot', BOOT.indexOf(e.code)));
      else if (DUCK.includes(e.code)) this.push(deed('duck'));
      else if (e.code === 'Enter') this.push(deed('ready'));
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

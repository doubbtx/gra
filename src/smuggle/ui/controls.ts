import { IDLE_INPUT } from '../sim/smuggle.ts';
import type { Input } from '../sim/types.ts';

/** Co robią klawisze. Pilnuje tego ekran, bo wie, co na nim jest. */
export type Desk = { digit(n: number): void; whistle(): void };

/** Zbiera kliknięcia i klawisze. Do symulacji idzie najwyżej jedna rzecz na tick, w kolejności klikania. */
export class Controls {
  private queue: Partial<Input>[] = [];
  active = false;

  constructor(desk: Desk) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      // Kto chodzi po ekranie Tabem, temu Spacja klika to, na czym stoi.
      if (digit) desk.digit(Number(digit[1]));
      else if (e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement)) desk.whistle();
      else return;
      e.preventDefault();
    });
  }

  push(input: Partial<Input>): void {
    if (this.active) this.queue.push(input);
  }

  clear(): void {
    this.queue = [];
  }

  read(): Input {
    return { ...IDLE_INPUT, ...this.queue.shift() };
  }
}

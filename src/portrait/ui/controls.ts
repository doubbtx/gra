import type { Input } from '../sim/types.ts';
import { IDLE_INPUT } from '../sim/portrait.ts';

/** Co wolno teraz zrobić klawiszami. Pilnuje tego ekran, bo wie, co na nim jest. */
export type Desk = {
  /** Podświetla szufladę wyżej albo niżej. */
  move(by: number): void;
  /** Rzecz numer `index` z podświetlonej szuflady albo rywal o tym numerze. */
  pick(index: number): void;
  hand(): void;
};

/** Zbiera kliknięcia i klawisze. Do symulacji idzie najwyżej jedna rzecz na tick, w kolejności klikania. */
export class Controls {
  private queue: Partial<Input>[] = [];
  active = false;

  constructor(desk: Desk) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      // Kto chodzi po ekranie Tabem, temu Enter i Spacja klikają to, na czym stoi.
      const focused = document.activeElement instanceof HTMLButtonElement;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') desk.move(e.code === 'ArrowUp' ? -1 : 1);
      else if (digit && !e.repeat) desk.pick(Number(digit[1]) - 1);
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !focused) {
        if (!e.repeat) desk.hand();
      } else return;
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

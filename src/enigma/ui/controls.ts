import { KEYS } from '../data/rules.ts';
import { IDLE_INPUT } from '../sim/enigma.ts';
import type { Input } from '../sim/types.ts';

/** Co robią klawisze. Pilnuje tego ekran, bo wie, co jest ułożone. */
export type Machine = { type(key: number): void; erase(): void; send(): void; lie(): void };

/** Zbiera klawisze i kliknięcia. Do symulacji idzie najwyżej jedna próba na tick. */
export class Controls {
  private queue: Partial<Input>[] = [];
  active = false;

  constructor(machine: Machine) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.length === 1 ? KEYS.indexOf(e.key.toUpperCase()) : -1;
      // Kto chodzi po ekranie Tabem, temu Spacja i Enter klikają to, na czym stoi.
      const free = !(document.activeElement instanceof HTMLButtonElement);
      if (e.repeat && e.code !== 'Backspace') return;
      if (key >= 0) machine.type(key);
      else if (e.code === 'Backspace') machine.erase();
      else if (free && (e.code === 'Enter' || e.code === 'NumpadEnter')) machine.send();
      else if (free && e.code === 'Space') machine.lie();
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

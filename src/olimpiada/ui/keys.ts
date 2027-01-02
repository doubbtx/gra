import type { Input } from '../sim/types.ts';

type Side = 'left' | 'right';
const KEYS: Record<string, Side> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const TICK_MS = 1000 / 60;
/** Dłuższych przerw między naciśnięciami nie trzeba już odtwarzać. */
const ENOUGH = 6;
const MEMORY_MS = 160;

/**
 * Dwa klawisze: A i D, strzałki albo przyciski myszy. Naciśnięcia czekają w kolejce i wychodzą po jednym na tick,
 * w takich odstępach, w jakich padły. Inaczej na wolnym komputerze dwa szybkie kroki zlałyby się w jeden i wyszło potknięcie.
 */
export class Keys {
  active = false;
  onRelease: () => void = () => {};
  /** Co jest teraz wciśnięte. */
  readonly held = { left: false, right: false };
  private readonly down: Record<Side, Set<string>> = { left: new Set(), right: new Set() };
  private queue: { side: Side; at: number }[] = [];
  private last = -Infinity;
  private since = ENOUGH;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      const side = KEYS[e.code];
      if (!side || !this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.press(side, e.code);
    });
    addEventListener('keyup', (e) => KEYS[e.code] && this.lift(KEYS[e.code]!, e.code));
    surface.addEventListener('mousedown', (e) => this.active && (e.button === 0 || e.button === 2) && this.press(e.button ? 'right' : 'left', `mouse${e.button}`));
    addEventListener('mouseup', (e) => this.lift(e.button ? 'right' : 'left', `mouse${e.button}`));
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    addEventListener('blur', () => this.clear());
  }

  /** Naciśnięcie, także z przycisku na ekranie. */
  press(side: Side, by: string): void {
    this.down[side].add(by);
    this.held[side] = true;
    this.queue.push({ side, at: performance.now() });
  }
  lift(side: Side, by: string): void {
    this.down[side].delete(by);
    this.held[side] = this.down[side].size > 0;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.queue = [];
    for (const side of ['left', 'right'] as const) {
      this.down[side].clear();
      this.held[side] = false;
    }
  }
  reset(): void {
    this.clear();
  }

  /** Do wywołania raz na tick. */
  take(): Input {
    this.since++;
    const now = performance.now();
    while (this.queue.length && now - this.queue[0]!.at > MEMORY_MS) this.queue.shift();
    const next = this.queue[0];
    const ready = next && this.since >= Math.min(ENOUGH, Math.round((next.at - this.last) / TICK_MS));
    if (ready) {
      this.queue.shift();
      this.last = next.at;
      this.since = 0;
    }
    const side = ready ? next.side : null;
    return { left: side === 'left', right: side === 'right', holdLeft: this.held.left || side === 'left', holdRight: this.held.right || side === 'right' };
  }
}

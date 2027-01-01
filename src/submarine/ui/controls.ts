import type { Input, SubmarineState } from '../sim/types.ts';

const KEYS: Record<string, 'left' | 'right'> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const ACT = new Set(['KeyE', 'Space', 'Enter']);

/** A i D to bieg, a E, spacja albo lewy przycisk robią to, przy czym się stoi. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  private readonly down = new Set<'left' | 'right'>();
  private held = new Set<string>();
  private pressed = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      const way = KEYS[e.code];
      if (way) this.down.add(way);
      if (!ACT.has(e.code)) return;
      e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    addEventListener('keyup', (e) => {
      const way = KEYS[e.code];
      if (way) this.down.delete(way);
      this.held.delete(e.code);
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    surface.addEventListener('pointerdown', (e) => this.active && e.button === 0 && this.press('mouse'));
    addEventListener('pointerup', () => this.held.delete('mouse'));
  }

  private press(what: string): void {
    this.held.add(what);
    this.pressed = true;
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.down.clear();
    this.held.clear();
    this.pressed = false;
  }
  reset(): void {
    this.clear();
  }

  take(state: SubmarineState, human: number): Input {
    const act = this.pressed;
    this.pressed = false;
    const { strokeAt } = state.players[human]!;
    return { move: (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0), act, hold: act || this.held.size > 0, gap: act && strokeAt >= 0 ? state.tick + 1 - strokeAt : 0 };
  }
}

/** Spacja trzyma tabliczkę, S schyla, a mysz wybiera generała. */
export class Controls {
  private pressed: { duck: boolean; at: { x: number; y: number } | null } = { duck: false, at: null };
  /** Gdzie jest mysz, żeby podświetlić generała pod nią. */
  readonly pointer = { x: -1, y: -1 };
  hold = false;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.hold = true;
      }
      if (['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight'].includes(e.code) && !e.repeat) this.pressed.duck = true;
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.hold = false;
    });
    addEventListener('pointermove', (e) => Object.assign(this.pointer, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.pressed.at = { x: e.clientX, y: e.clientY };
    });
  }

  capture(): void {}

  release(): void {
    this.active = false;
    this.clear();
  }

  clear(): void {
    this.hold = false;
    this.pressed = { duck: false, at: null };
  }

  reset(): void {
    this.clear();
  }

  /** Naciśnięcia od ostatniego pytania. Każde liczy się raz. */
  presses(): { duck: boolean; at: { x: number; y: number } | null } {
    const { pressed } = this;
    this.pressed = { duck: false, at: null };
    return pressed;
  }
}

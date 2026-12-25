const MOVE_KEYS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Zbiera klawisze i mysz. Strzał i szarża są jednorazowe: czekają, aż gra je odbierze. */
export class Controls {
  private readonly held = new Set<string>();
  private fire = false;
  private charge = false;
  pointer = { x: 0, y: 0, seen: false };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MOVE_KEYS) this.held.add(e.code);
      else if (e.code === 'Space') {
        if (!e.repeat) this.charge = true;
      } else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('pointermove', (e) => (this.pointer = { x: e.clientX, y: e.clientY, seen: true }));
    surface.addEventListener('pointerdown', (e) => {
      this.pointer = { x: e.clientX, y: e.clientY, seen: true };
      if (!this.active) return;
      if (e.button === 0) this.fire = true;
      if (e.button === 2) this.charge = true;
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clear(): void {
    this.held.clear();
    this.fire = false;
    this.charge = false;
  }

  move(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += MOVE_KEYS[code]![0];
      y += MOVE_KEYS[code]![1];
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  takeFire(): boolean {
    const was = this.fire;
    this.fire = false;
    return was;
  }

  takeCharge(): boolean {
    const was = this.charge;
    this.charge = false;
    return was;
  }
}

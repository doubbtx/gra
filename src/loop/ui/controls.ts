const MOVE_KEYS: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
/** Klawisz wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 180;

/** Klawisze i mysz. */
export class Controls {
  private readonly held = new Set<string>();
  private shoveAt = -Infinity;
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        if (!e.repeat) this.shoveAt = performance.now();
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.shoveAt = performance.now();
    });
  }

  clear(): void {
    this.held.clear();
    this.shoveAt = -Infinity;
  }

  move(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const key = MOVE_KEYS[code];
      if (!key) continue;
      x += key[0];
      y += key[1];
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  shove(): boolean {
    return performance.now() - this.shoveAt < MEMORY_MS;
  }
}

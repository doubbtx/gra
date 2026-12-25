const MOVE_KEYS: Record<string, readonly [forward: number, side: number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0],
  KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1], ArrowLeft: [0, -1],
  KeyD: [0, 1], ArrowRight: [0, 1],
};
/** Spacja wciśnięta tuż przed lądowaniem też się liczy. Inaczej gra wydaje się głucha. */
const JUMP_MEMORY_MS = 140;

/** Klawisze i mysz. Kliknięcie czeka, aż gra je odbierze. */
export class Controls {
  private readonly held = new Set<string>();
  private jumpAt = -Infinity;
  private clicked = false;
  readonly cursor = { x: 0, y: 0 };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        if (!e.repeat) this.jumpAt = performance.now();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!e.repeat) this.clicked = true;
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('pointerdown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (this.active && e.button === 0) this.clicked = true;
    });
  }

  clear(): void {
    this.held.clear();
    this.clicked = false;
    this.jumpAt = -Infinity;
  }

  /** Przód to zawsze kierunek mety, bo kamera się nie obraca. */
  move(): { x: number; y: number } {
    let forward = 0;
    let side = 0;
    for (const code of this.held) {
      const key = MOVE_KEYS[code];
      if (!key) continue;
      forward += key[0];
      side += key[1];
    }
    return { x: Math.sign(forward), y: Math.sign(side) };
  }

  jump(): boolean {
    return this.held.has('Space') || performance.now() - this.jumpAt < JUMP_MEMORY_MS;
  }

  takeClick(): boolean {
    const was = this.clicked;
    this.clicked = false;
    return was;
  }
}

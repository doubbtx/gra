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
  private readonly buttons = { hit: { down: false, at: -Infinity, fresh: false }, grab: { down: false, at: -Infinity, fresh: false } };
  private dashAt = -Infinity;
  readonly cursor = { x: 0, y: 0 };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        if (!e.repeat) this.dashAt = performance.now();
      } else if (e.code === 'KeyE') {
        if (!e.repeat) this.press('grab');
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.code === 'KeyE') this.buttons.grab.down = false;
    });
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.buttons.hit.down = false;
      if (e.button === 2) this.buttons.grab.down = false;
    });
    surface.addEventListener('mousedown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (!this.active) return;
      if (e.button === 0) this.press('hit');
      if (e.button === 2) this.press('grab');
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
  }

  private press(name: 'hit' | 'grab'): void {
    Object.assign(this.buttons[name], { down: true, fresh: true, at: performance.now() });
  }

  clear(): void {
    this.held.clear();
    for (const button of Object.values(this.buttons)) Object.assign(button, { down: false, fresh: false, at: -Infinity });
    this.dashAt = -Infinity;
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

  /**
   * Przytrzymany przycisk bije dalej, gdy tylko ręka jest gotowa. Przy wyrywaniu się (`mashing`) liczy się każde
   * kliknięcie z osobna, więc pamięć zlepiłaby kilka w jedno.
   */
  button(name: 'hit' | 'grab', mashing: boolean): boolean {
    const button = this.buttons[name];
    const { fresh } = button;
    button.fresh = false;
    return button.down || fresh || (!mashing && performance.now() - button.at < MEMORY_MS);
  }

  dash(mashing: boolean): boolean {
    return mashing ? this.held.has('Space') || this.held.has('ShiftLeft') : performance.now() - this.dashAt < MEMORY_MS;
  }
}

const MEMORY_MS = 110;

/** Gry na mysz i dwa przyciski: mysz wskazuje, lewy przycisk albo spacja to `hit`, a prawy albo E to `tap`. */
export class Clicks {
  active = false;
  onRelease: () => void = () => {};
  readonly cursor = { x: innerWidth / 2, y: innerHeight * 0.3 };
  private readonly pressed = { hit: -Infinity, tap: -Infinity };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== 'Space' && e.code !== 'KeyE') return;
      this.pressed[e.code === 'Space' ? 'hit' : 'tap'] = performance.now();
      e.preventDefault();
    });
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (this.active && (e.button === 0 || e.button === 2)) this.pressed[e.button ? 'tap' : 'hit'] = performance.now();
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    Object.assign(this.pressed, { hit: -Infinity, tap: -Infinity });
  }
  reset(): void {
    this.clear();
  }

  /** Jedno kliknięcie działa raz. Przytrzymana przez zacięcie strona nie odda go po czasie. */
  take(): { hit: boolean; tap: boolean } {
    const now = performance.now();
    const [hit, tap] = [now - this.pressed.hit < MEMORY_MS, now - this.pressed.tap < MEMORY_MS];
    this.clear();
    return { hit, tap: tap && !hit };
  }
}

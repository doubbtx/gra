const MEMORY_MS = 110;
const PEEK = new Set(['Space', 'KeyW', 'ArrowUp']);

/** Trzymana spacja wystawia głowę, lewy przycisk bije, a prawy albo E wystawia hełm. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  readonly cursor = { x: innerWidth / 2, y: innerHeight * 0.4 };
  private readonly held = new Set<string>();
  private readonly pressed = { hit: -Infinity, decoy: -Infinity };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || !(PEEK.has(e.code) || e.code === 'KeyE')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyE') this.pressed.decoy = performance.now();
      else this.held.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (this.active && (e.button === 0 || e.button === 2)) this.pressed[e.button ? 'decoy' : 'hit'] = performance.now();
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.held.clear();
    Object.assign(this.pressed, { hit: -Infinity, decoy: -Infinity });
  }
  reset(): void {
    this.clear();
  }

  take(): { up: boolean; hit: boolean; decoy: boolean } {
    const now = performance.now();
    const got = { up: this.held.size > 0, hit: now - this.pressed.hit < MEMORY_MS, decoy: now - this.pressed.decoy < MEMORY_MS };
    Object.assign(this.pressed, { hit: -Infinity, decoy: -Infinity });
    return got;
  }
}

const KEYS: Record<string, 'left' | 'right' | 'up' | 'down'> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down' };

/** Klawisze lotu, spadochron pod spacją i dwa przyciski myszy na cudze nerwy. */
export class Controls {
  private readonly held = new Set<string>();
  private pressed = { open: false, kick: false };
  tug = false;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code in KEYS || e.code === 'Space') e.preventDefault();
      this.held.add(e.code);
      if (e.code === 'Space' && !e.repeat) this.pressed.open = true;
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.button === 0) this.pressed.kick = true;
      if (e.button === 2) this.tug = true;
    });
    addEventListener('pointerup', (e) => {
      if (e.button === 2) this.tug = false;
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
    this.pressed = { open: false, kick: false };
    this.tug = false;
  }

  reset(): void {
    this.clear();
  }

  get steer(): { x: number; y: number } {
    const on = (way: string) => ([...this.held].some((code) => KEYS[code] === way) ? 1 : 0);
    return { x: on('right') - on('left'), y: on('down') - on('up') };
  }

  get dive(): boolean {
    return this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  /** Naciśnięcia od ostatniego pytania. Każde liczy się raz. */
  presses(): { open: boolean; kick: boolean } {
    const { pressed } = this;
    this.pressed = { open: false, kick: false };
    return pressed;
  }
}

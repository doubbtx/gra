const KEYS: Record<string, 'left' | 'right' | 'up' | 'down'> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down' };

/** Bieg, skradanie pod Shiftem i pchnięcie pod spacją albo lewym przyciskiem. */
export class Controls {
  private readonly held = new Set<string>();
  private pressed = false;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code in KEYS || e.code === 'Space') e.preventDefault();
      this.held.add(e.code);
      if (e.code === 'Space' && !e.repeat) this.pressed = true;
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.pressed = true;
    });
  }

  capture(): void {}

  release(): void {
    this.active = false;
    this.clear();
  }

  clear(): void {
    this.held.clear();
    this.pressed = false;
  }

  reset(): void {
    this.clear();
  }

  get steer(): { x: number; y: number } {
    const on = (way: string) => ([...this.held].some((code) => KEYS[code] === way) ? 1 : 0);
    return { x: on('right') - on('left'), y: on('down') - on('up') };
  }

  get sneak(): boolean {
    return this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  /** Czy od ostatniego pytania było pchnięcie. Każde liczy się raz. */
  press(): boolean {
    const { pressed } = this;
    this.pressed = false;
    return pressed;
  }
}

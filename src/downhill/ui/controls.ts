import type { Input } from '../sim/types.ts';

type Way = 'left' | 'right' | 'front' | 'back';
const KEYS: Record<string, Way> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'front', ArrowUp: 'front', KeyS: 'back', ArrowDown: 'back' };
const JUMP = new Set(['Space']);
const FIRE = new Set(['ShiftLeft', 'ShiftRight', 'KeyE']);

/** A i D skręcają, W i S wskazują, czy skakać do przodu, czy do tyłu, spacja skacze, a Shift odpala petardę. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  private readonly down = new Map<string, Way>();
  private jump = false;
  private fire = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      const way = KEYS[e.code];
      if (way) this.down.set(e.code, way);
      if (way || JUMP.has(e.code) || FIRE.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (JUMP.has(e.code)) this.jump = true;
      if (FIRE.has(e.code)) this.fire = true;
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && e.button === 0) this.fire = true;
    });
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.down.clear();
    this.jump = this.fire = false;
  }
  reset(): void {
    this.clear();
  }

  /** Kierunek trzymany w tej chwili. */
  get ways(): { side: number; lean: number } {
    const held = new Set(this.down.values());
    return { side: Number(held.has('right')) - Number(held.has('left')), lean: Number(held.has('front')) - Number(held.has('back')) };
  }
  take(): Input {
    const { side, lean } = this.ways;
    const input = { move: side, lean, jump: this.jump, fire: this.fire };
    this.jump = this.fire = false;
    return input;
  }
}

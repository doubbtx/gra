import type { HandcarState, Input } from '../sim/types.ts';

const PUMP = new Set(['Space', 'KeyE', 'Enter']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const SHOVEL: Record<string, 'left' | 'right' | 'own'> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'own', ArrowUp: 'own' };

/** Spacja pompuje, S hamuje, a A, W i D rzucają łopatą: w lewo, we własną zwrotnicę i w prawo. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  private readonly brakes = new Set<string>();
  private act = false;
  private shovel = { left: false, right: false, own: false };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (BRAKE.has(e.code)) this.brakes.add(e.code);
      const way = SHOVEL[e.code];
      if (way && !e.repeat) this.shovel[way] = true;
      if (!PUMP.has(e.code)) return;
      e.preventDefault();
      if (!e.repeat) this.act = true;
    });
    addEventListener('keyup', (e) => this.brakes.delete(e.code));
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.button === 0) this.act = true;
      if (e.button === 2) this.brakes.add('mouse');
    });
    addEventListener('pointerup', (e) => e.button === 2 && this.brakes.delete('mouse'));
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.brakes.clear();
    this.act = false;
    this.shovel = { left: false, right: false, own: false };
  }
  reset(): void {
    this.clear();
  }

  take(state: HandcarState, human: number): Input {
    const { act, shovel } = this;
    this.act = false;
    this.shovel = { left: false, right: false, own: false };
    const { strokeAt } = state.players[human]!;
    return { act, gap: act && strokeAt >= 0 ? state.tick + 1 - strokeAt : 0, brake: this.brakes.size > 0, ...shovel };
  }
}

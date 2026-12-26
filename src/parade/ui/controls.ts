import type { Pose } from '../sim/types.ts';

const KEYS: Record<string, Pose> = {
  KeyA: 1, ArrowLeft: 1,
  KeyD: 2, ArrowRight: 2,
  KeyW: 3, ArrowUp: 3,
  KeyS: 4, ArrowDown: 4,
};

/** Klawisze zmieniają postawę, mysz wskazuje. */
export class Controls {
  /** Postawa z ostatniego klawisza. Trwa, aż gracz wciśnie następny. */
  held: Pose = 0;
  private clicked: { x: number; y: number } | null = null;
  readonly cursor = { x: -1, y: -1 };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      const pose = KEYS[e.code];
      if (!this.active || !pose || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.held = pose;
    });
    addEventListener('pointermove', (e) => Object.assign(this.cursor, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('pointerdown', (e) => {
      Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
      if (this.active && e.button === 0) this.clicked = { x: e.clientX, y: e.clientY };
    });
  }

  clear(): void {
    this.held = 0;
    this.clicked = null;
  }

  /** Miejsce ostatniego kliknięcia. Każde liczy się raz. */
  click(): { x: number; y: number } | null {
    const { clicked } = this;
    this.clicked = null;
    return clicked;
  }
}

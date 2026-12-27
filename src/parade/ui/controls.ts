import type { Pose } from '../sim/types.ts';

const KEYS: Record<string, Pose> = {
  KeyA: 1, ArrowLeft: 1,
  KeyD: 2, ArrowRight: 2,
  KeyW: 3, ArrowUp: 3,
  KeyS: 4, ArrowDown: 4,
};

/** Klawisze zmieniają postawę, mysz wskazuje, a spacja bierze kredę. */
export class Controls {
  /** Postawa z ostatniego klawisza. Trwa, aż gracz wciśnie następny. */
  held: Pose = 0;
  /** Czy gracz trzyma kredę, czyli następny klawisz pisze na tablicy, a nie zmienia postawę. */
  chalk = false;
  /** Czy kredy można teraz użyć. */
  mayWrite = false;
  private written: Pose = 0;
  private clicked: { x: number; y: number } | null = null;
  readonly cursor = { x: -1, y: -1 };
  active = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      const pose = KEYS[e.code];
      if (this.active && e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.chalk = !this.chalk && this.mayWrite;
        return;
      }
      if (!this.active || !pose || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (!this.chalk) this.held = pose;
      else {
        this.written = pose;
        this.chalk = false;
      }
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
    this.chalk = false;
    this.written = 0;
  }

  /** Co gracz właśnie napisał kredą albo 0. Każdy napis liczy się raz. */
  writing(): Pose {
    const { written } = this;
    this.written = 0;
    return written;
  }

  /** Miejsce ostatniego kliknięcia. Każde liczy się raz. */
  click(): { x: number; y: number } | null {
    const { clicked } = this;
    this.clicked = null;
    return clicked;
  }
}

import type { NailState } from '../sim/types.ts';
import type { World } from './world.ts';

type Blow = { side: number; at: number };

/** Lewy i prawy przycisk to młotek, E pięść, a klik w generała po gwoździu to kłopot dla niego. */
export class Controls {
  active = false;
  onRelease: () => void = () => {};
  readonly pointer = { x: -1, y: -1 };
  private readonly world: World;
  private blow: Blow | null = null;
  private fist = false;
  private spot: { x: number; y: number } | null = null;

  constructor(surface: HTMLElement, world: World) {
    this.world = world;
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      if (e.code === 'KeyE') this.fist = true;
      if (e.code === 'Space' || e.code === 'KeyA') this.strike(0, e.timeStamp);
      if (e.code === 'KeyD') this.strike(1, e.timeStamp);
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('pointermove', (e) => Object.assign(this.pointer, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    const down = (e: MouseEvent) => {
      if (!this.active || (e.button !== 0 && e.button !== 2)) return;
      this.strike(e.button === 2 ? 1 : 0, e.timeStamp);
      if (e.button === 0) this.spot = { x: e.clientX, y: e.clientY };
    };
    surface.addEventListener('pointerdown', down);
    // Drugi przycisk wciśnięty razem z pierwszym nie daje własnego `pointerdown`.
    surface.addEventListener('mousedown', (e) => void (e.buttons & (e.buttons - 1) && down(e)));
  }

  private strike(side: number, stamp: number): void {
    // Tick, który widać było na ekranie w chwili kliknięcia.
    this.blow ??= { side, at: this.world.shown + (Math.max(0, stamp - this.world.shownAt) * 60) / 1000 };
  }

  capture(): void {}
  release(): void {
    this.active = false;
    this.clear();
  }
  clear(): void {
    this.blow = this.spot = null;
    this.fist = false;
  }
  reset(): void {
    this.clear();
  }

  /** Rozkaz na ten tick, z czasem uderzenia liczonym od sygnału. */
  take(state: NailState): { hit: boolean; side: number; ms: number; fist: boolean; at: { x: number; y: number } | null } {
    const { blow, fist, spot: at } = this;
    this.clear();
    const busy = state.phase === 'wait' || state.phase === 'go';
    if (!blow || !busy) return { hit: false, side: 0, ms: 0, fist, at };
    const signal = state.phase === 'go' ? state.phaseAt : state.phaseEndsAt;
    // Jeden gwóźdź przyjmuje oba przyciski.
    return { hit: true, side: state.plan[state.nail]!.kind === 'pair' ? blow.side : 0, ms: Math.max(-19_000, Math.round(((blow.at - signal) * 1000) / 60)), fist, at };
  }
}

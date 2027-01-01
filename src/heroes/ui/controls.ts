import type { Input } from '../sim/types.ts';

const SENSE = 0.0023;
const STEEP = 1.35;
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyF', 'ShiftLeft', 'Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3']);

/** Mysz obraca wzrok, a klawisze latają. Przy wyborze mocy kursor jest wolny. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private dash = false;
  private grab = false;
  /** Kliknięcie krótsze niż tick też ma się liczyć. */
  private tapped = { hit: false, heavy: false, power: false };
  private buttons = { hit: false, heavy: false };
  private locked = false;
  private choosing = false;
  /** W bok (zero to północ, rośnie w prawo) i w górę. */
  yaw = 0;
  pitch = 0;
  choice = 0;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || !KEYS.has(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      if (e.code === 'Space') this.dash = true;
      if (e.code === 'KeyF') this.grab = true;
      if (e.code === 'KeyE' || e.code === 'ShiftLeft') this.tapped.power = true;
      if (/[123]$/.test(e.code)) this.pick(Number(e.code.at(-1)));
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active || this.choosing) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by)) * SENSE;
      this.yaw += move(e.movementX);
      this.pitch = Math.max(-STEEP, Math.min(STEEP, this.pitch - move(e.movementY)));
    });
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (!this.active || this.choosing) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.buttons.hit = this.tapped.hit = true;
      if (e.button === 2) this.buttons.heavy = this.tapped.heavy = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.buttons.hit = false;
      if (e.button === 2) this.buttons.heavy = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active && !this.choosing) this.onRelease();
    });
  }

  pick(choice: number): void {
    if (this.choosing) this.choice = choice;
  }

  /** Wybór mocy: oddaje kursor, a po wyborze znowu go chowa. */
  choose(on: boolean): void {
    if (this.choosing === on) return;
    this.choosing = on;
    this.choice = 0;
    this.clear();
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (!on && this.active) this.capture();
  }

  capture(): void {
    if (this.choosing) return;
    try {
      const result: unknown = this.surface.requestPointerLock();
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Zostaje gra bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.dash = this.grab = false;
    this.tapped = { hit: false, heavy: false, power: false };
    this.buttons = { hit: false, heavy: false };
  }

  reset(): void {
    this.clear();
    this.choosing = true;
    this.choice = 0;
  }

  /** Obraca wzrok w tę stronę, na przykład po skoku za czyjeś plecy. */
  face(x: number, y: number, z: number): void {
    this.yaw = Math.atan2(x, y);
    this.pitch = Math.max(-STEEP, Math.min(STEEP, Math.asin(Math.max(-1, Math.min(1, z)))));
  }

  get way(): { x: number; y: number; z: number } {
    const flat = Math.cos(this.pitch);
    return { x: Math.sin(this.yaw) * flat, y: Math.cos(this.yaw) * flat, z: Math.sin(this.pitch) };
  }

  read(): Input {
    const on = (...codes: string[]) => (codes.some((code) => this.held.has(code)) ? 1 : 0);
    const { tapped, buttons, dash, grab, choice } = this;
    this.tapped = { hit: false, heavy: false, power: false };
    this.dash = this.grab = false;
    return {
      ...this.way, go: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), side: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
      hit: buttons.hit || tapped.hit, heavy: buttons.heavy || tapped.heavy, power: Boolean(on('KeyE', 'ShiftLeft')) || tapped.power, dash, grab, pick: choice,
    };
  }
}

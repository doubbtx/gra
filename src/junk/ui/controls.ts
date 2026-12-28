import { IDLE_INPUT } from '../sim/junk.ts';
import type { Input } from '../sim/types.ts';

const MOVE_KEYS: Record<string, readonly [forward: number, side: number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0],
  KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1], ArrowLeft: [0, -1],
  KeyD: [0, 1], ArrowRight: [0, 1],
};
/** O ile radianów obraca się widok na jeden piksel myszy. */
const SENSE = 0.0022;
/** Klik wciśnięty trochę za wcześnie też się liczy. */
const MEMORY_MS = 110;

type Button = { at: number; used: boolean };

/** Chodzenie, rozglądanie się myszą, lewy przycisk i gwizd pod spacją. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private readonly hand: Button = { at: -Infinity, used: true };
  private readonly mouth: Button = { at: -Infinity, used: true };
  private locked = false;
  yaw = Math.PI / 2;
  pitch = -0.1;
  active = false;
  /** Gracz wyszedł z trybu rozglądania się, np. klawiszem Esc. */
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        if (!e.repeat) this.press(this.mouth);
      } else if (e.code === 'KeyE') {
        if (!e.repeat) this.press(this.hand);
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by));
      this.yaw -= move(e.movementX) * SENSE;
      this.pitch = Math.max(-1.2, Math.min(0.6, this.pitch - move(e.movementY) * SENSE * 0.9));
    });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.press(this.hand);
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  private press(button: Button): void {
    Object.assign(button, { at: performance.now(), used: false });
  }

  /** Chowa kursor i oddaje grze całą mysz. Gdy przeglądarka odmówi, wystarczy zwykły ruch kursora. */
  capture(): void {
    try {
      const result: unknown = this.surface.requestPointerLock();
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Zostaje rozglądanie się bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    for (const button of [this.hand, this.mouth]) Object.assign(button, { at: -Infinity, used: true });
  }

  /** Początek rundy: patrzy od drzwi w głąb magazynu. */
  reset(): void {
    this.clear();
    this.yaw = Math.PI / 2;
    this.pitch = -0.1;
  }

  read(): Input {
    let [forward, side] = [0, 0];
    for (const code of this.held) {
      forward += MOVE_KEYS[code]?.[0] ?? 0;
      side += MOVE_KEYS[code]?.[1] ?? 0;
    }
    const [f, s] = [Math.sign(forward), Math.sign(side)];
    const long = Math.hypot(f, s) || 1;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const fresh = (button: Button) => {
      const on = !button.used && performance.now() - button.at < MEMORY_MS;
      button.used = true;
      return on;
    };
    return { ...IDLE_INPUT, moveX: (sin * f - cos * s) / long, moveY: (cos * f + sin * s) / long, lookX: sin, lookY: cos, tilt: Math.tan(this.pitch), act: fresh(this.hand), sing: fresh(this.mouth) };
  }
}

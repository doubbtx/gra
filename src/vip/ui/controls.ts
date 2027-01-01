import type { Input, Point } from '../sim/types.ts';

const MOVE_KEYS: Record<string, readonly [forward: number, side: number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0],
  KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1], ArrowLeft: [0, -1],
  KeyD: [0, 1], ArrowRight: [0, 1],
};
/** O ile radianów obraca się widok na jeden piksel myszy. */
const SENSE = 0.0023;
/** Klik wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 130;

type Button = { down: boolean; at: number };

/** Mysz obraca kamerę, a przed rundą przesuwa kursor po ulicy. Widok trzyma, dokąd patrzy gracz. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private readonly act: Button = { down: false, at: -Infinity };
  private readonly trick: Button = { down: false, at: -Infinity };
  private readonly use: Button = { down: false, at: -Infinity };
  private locked = false;
  yaw = 0;
  pitch = -0.12;
  /** W lunecie mysz obraca wolniej, tyle razy, ile razy przybliża. */
  zoom = 1;
  /** Z okna nie da się wyjrzeć za ścianę: środek i tyle radianów na boki. Null na ulicy i na dachu. */
  window: { yaw: number; side: number } | null = null;
  readonly cursor = { x: 0, y: 0 };
  active = false;
  /** Gracz wyszedł z trybu rozglądania się, np. klawiszem Esc. */
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyE') {
        if (!e.repeat) this.press(this.use);
      } else if (e.code === 'KeyQ') {
        if (!e.repeat) this.press(this.trick);
      } else if (e.code === 'Space') {
        if (!e.repeat) this.press(this.act);
      } else if (!(e.code in MOVE_KEYS) && e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.code === 'KeyE') this.use.down = false;
      if (e.code === 'KeyQ') this.trick.down = false;
      if (e.code === 'Space') this.act.down = false;
    });
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by)) * SENSE * this.zoom;
      this.turn(this.yaw - move(e.movementX), this.pitch - move(e.movementY) * 0.8);
      if (this.locked) {
        this.cursor.x = Math.max(0, Math.min(innerWidth, this.cursor.x + e.movementX));
        this.cursor.y = Math.max(0, Math.min(innerHeight, this.cursor.y + e.movementY));
      } else Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
    });
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (!this.locked) {
        Object.assign(this.cursor, { x: e.clientX, y: e.clientY });
        this.capture();
      }
      if (e.button === 0) this.press(this.act);
      if (e.button === 2) this.press(this.trick);
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.act.down = false;
      if (e.button === 2) this.trick.down = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  turn(yaw: number, pitch: number): void {
    const { window } = this;
    if (window) {
      const off = Math.atan2(Math.sin(yaw - window.yaw), Math.cos(yaw - window.yaw));
      yaw = window.yaw + Math.max(-window.side, Math.min(window.side, off));
    }
    this.yaw = yaw;
    this.pitch = Math.max(-0.95, Math.min(0.42, pitch));
  }

  private press(button: Button): void {
    Object.assign(button, { down: true, at: performance.now() });
  }

  /** Chowa kursor i oddaje grze całą mysz. Trzeba wołać z kliknięcia. Gdy przeglądarka odmówi, wystarczy zwykły ruch kursora. */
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
    for (const button of [this.act, this.trick, this.use]) Object.assign(button, { down: false, at: -Infinity });
  }

  /** Kursor na środku ekranu, żeby po zmianie widoku nie uciekł na brzeg. */
  centre(): void {
    Object.assign(this.cursor, { x: innerWidth / 2, y: innerHeight / 2 });
  }

  /** Rozkaz z tego, co teraz wciśnięte. `at` to punkt, na który patrzy gracz. */
  read(at: Point): Input {
    let forward = 0;
    let side = 0;
    for (const code of this.held) {
      forward += MOVE_KEYS[code]?.[0] ?? 0;
      side += MOVE_KEYS[code]?.[1] ?? 0;
    }
    const [f, s] = [Math.sign(forward), Math.sign(side)];
    const long = Math.hypot(f, s) || 1;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const now = performance.now();
    const on = (button: Button) => button.down || now - button.at < MEMORY_MS;
    return {
      moveX: (sin * f - cos * s) / long,
      moveY: (cos * f + sin * s) / long,
      ...at,
      run: this.held.has('ShiftLeft') || this.held.has('ShiftRight'),
      act: on(this.act),
      trick: on(this.trick),
      use: on(this.use),
    };
  }
}

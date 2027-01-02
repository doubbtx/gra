import { RULES } from '../data/rules.ts';
import { IDLE_INPUT, mostOf } from '../sim/fog.ts';
import type { FogState, Input } from '../sim/types.ts';

/** Północ jest na górze mapy, więc W zawsze pcha na północ, bez względu na to, gdzie patrzy lufa. */
const MOVE_KEYS: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
/** Ile radianów i ile kratek daje jeden piksel myszy. */
const SENSE = { turn: 0.0021, reach: 0.0105, wheel: 0.0016 };
/** Klik i klawisz wciśnięte trochę za wcześnie też się liczą. */
const MEMORY_MS = 140;
const STEP_MS = 260;

type Button = { at: number; used: boolean };

/** Mysz kręci korbami, lewy przycisk strzela, prawy rzuca petardę, a klawisze pchają działo. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private readonly shot: Button = { at: -Infinity, used: true };
  private readonly trick: Button = { at: -Infinity, used: true };
  /** Ostatni wciśnięty kierunek. Krótkie stuknięcie też ma wystarczyć. */
  private tap: { way: readonly [number, number]; at: number } = { way: [0, 0], at: -Infinity };
  private locked = false;
  private synced = false;
  /** Dokąd patrzy gracz. Lufa goni to miejsce. */
  yaw = 0;
  reach = 2;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!(e.code in MOVE_KEYS) && !e.code.startsWith('Shift')) return;
      if (e.code in MOVE_KEYS && !e.repeat) this.tap = { way: MOVE_KEYS[e.code]!, at: performance.now() };
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by));
      this.yaw -= move(e.movementX) * SENSE.turn;
      this.reach -= move(e.movementY) * SENSE.reach;
    });
    addEventListener('wheel', (e) => this.active && (this.reach -= Math.max(-200, Math.min(200, e.deltaY)) * SENSE.wheel), { passive: true });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.press(this.shot);
      if (e.button === 2) this.press(this.trick);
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
      // Zostaje celowanie bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.tap.at = -Infinity;
    for (const button of [this.shot, this.trick]) Object.assign(button, { at: -Infinity, used: true });
  }

  reset(): void {
    this.clear();
    this.synced = false;
  }

  read(state: FogState, human: number): Input {
    const me = state.players[human]!;
    if (!this.synced) Object.assign(this, { synced: true, yaw: Math.atan2(me.dx, me.dy), reach: me.reach });
    this.reach = Math.max(RULES.crank.least, Math.min(mostOf(state), this.reach));
    let [x, y] = [0, 0];
    for (const code of this.held) {
      x += MOVE_KEYS[code]?.[0] ?? 0;
      y += MOVE_KEYS[code]?.[1] ?? 0;
    }
    const now = performance.now();
    if (!x && !y && now - this.tap.at < STEP_MS) [x, y] = this.tap.way;
    const long = Math.hypot(x, y) || 1;
    const fresh = (button: Button) => {
      const on = !button.used && now - button.at < MEMORY_MS;
      button.used = true;
      return on;
    };
    return { ...IDLE_INPUT, moveX: x / long, moveY: y / long, dirX: Math.sin(this.yaw), dirY: Math.cos(this.yaw), reach: this.reach, act: fresh(this.shot), trick: fresh(this.trick), soft: this.held.has('ShiftLeft') || this.held.has('ShiftRight') };
  }
}

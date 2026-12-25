/** Przód i bok ruchu dla klawiszy. Strzałki w lewo i w prawo obracają. */
const MOVE_KEYS: Record<string, readonly [forward: number, side: number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0],
  KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1],
  KeyD: [0, 1],
};
const TURN_KEYS: Record<string, number> = { ArrowLeft: -1, KeyQ: -1, ArrowRight: 1, KeyE: 1 };
const TURN_SPEED = 2.6;
const MAX_PITCH = 1.1;
const EDGE = 0.12;

/** Zbiera klawisze i mysz i trzyma kierunek patrzenia. Strzał i szarża czekają, aż gra je odbierze. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private fire = false;
  private charge = false;
  private cursor = { x: 0.5, y: 0.5 };
  private locked = false;
  yaw = 0;
  pitch = 0;
  sensitivity = 1;
  active = false;
  /** Gracz wyszedł z trybu celowania, np. klawiszem Esc. */
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MOVE_KEYS || e.code in TURN_KEYS) this.held.add(e.code);
      else if (e.code === 'Space') {
        if (!e.repeat) this.charge = true;
      } else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      this.cursor = { x: e.clientX / innerWidth, y: e.clientY / innerHeight };
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok. Bez ograniczenia kamera by się zakręciła.
      const dx = Math.max(-250, Math.min(250, e.movementX));
      const dy = Math.max(-250, Math.min(250, e.movementY));
      this.look(dx * 0.0022 * this.sensitivity, -dy * 0.0022 * this.sensitivity);
    });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.fire = true;
      if (e.button === 2) this.charge = true;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  /**
   * Chowa kursor i oddaje grze całą mysz. Trzeba wołać z kliknięcia.
   * Gdy przeglądarka odmówi, gra działa dalej: obraca ruch myszy, a kursor przy krawędzi okna kręci bez końca.
   */
  capture(): void {
    try {
      const result: unknown = this.surface.requestPointerLock();
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Zostaje sterowanie bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.fire = false;
    this.charge = false;
  }

  private look(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch + pitch));
  }

  update(dt: number): void {
    let turn = 0;
    for (const code of this.held) turn += TURN_KEYS[code] ?? 0;
    if (!this.locked) {
      const { x } = this.cursor;
      if (x < EDGE) turn -= (EDGE - x) / EDGE;
      if (x > 1 - EDGE) turn += (x - 1 + EDGE) / EDGE;
    }
    if (turn) this.look(turn * TURN_SPEED * dt, 0);
  }

  /** Ruch w układzie areny, względem kierunku patrzenia. */
  move(): { x: number; y: number } {
    let forward = 0;
    let side = 0;
    for (const code of this.held) {
      const key = MOVE_KEYS[code];
      if (!key) continue;
      forward += key[0];
      side += key[1];
    }
    forward = Math.sign(forward);
    side = Math.sign(side);
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    return { x: cos * forward - sin * side, y: sin * forward + cos * side };
  }

  takeFire(): boolean {
    const was = this.fire;
    this.fire = false;
    return was;
  }

  takeCharge(): boolean {
    const was = this.charge;
    this.charge = false;
    return was;
  }
}

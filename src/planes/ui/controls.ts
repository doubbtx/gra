import type { Input } from '../sim/types.ts';

/** O ile radianów obraca się kierunek na jeden piksel myszy. */
const SENSE = 0.0021;
/** Wyżej i niżej niż tyle samolot i tak nie poleci. */
const STEEP = 0.98;
/** Tak daleko od dzioba może uciec celownik. Dalej kamera patrzyłaby samolotowi w śmigło. */
const LEASH = 1.45;
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyF']);

/** Mysz pokazuje, dokąd lecieć, a samolot sam tam skręca. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private pressed = { roll: false, drop: false };
  private locked = false;
  private fire = false;
  /** Kierunek myszy: w bok (zero to północ, rośnie w prawo) i w górę. */
  yaw = 0;
  pitch = 0;
  zoom = false;
  active = false;
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || !KEYS.has(e.code)) return;
      e.preventDefault();
      this.held.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') this.pressed.roll = true;
      if (e.code === 'KeyF') this.pressed.drop = true;
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by)) * SENSE * (this.zoom ? 0.55 : 1);
      this.yaw += move(e.movementX);
      this.pitch = Math.max(-STEEP, Math.min(STEEP, this.pitch - move(e.movementY)));
    });
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.fire = true;
      if (e.button === 2) this.zoom = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.fire = false;
      if (e.button === 2) this.zoom = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  /** Chowa kursor i oddaje grze całą mysz. Trzeba wołać z kliknięcia. Gdy przeglądarka odmówi, wystarczy zwykły ruch kursora. */
  capture(): void {
    try {
      const result: unknown = this.surface.requestPointerLock();
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Zostaje lot bez przechwycenia myszy.
    }
  }

  release(): void {
    this.active = false;
    this.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.pressed = { roll: false, drop: false };
    this.fire = this.zoom = false;
  }

  reset(): void {
    this.clear();
  }

  /** Ustawia celownik przed dziobem, na przykład w nowym samolocie. */
  face(x: number, y: number, z: number): void {
    this.yaw = Math.atan2(x, y);
    this.pitch = Math.max(-STEEP, Math.min(STEEP, Math.asin(Math.max(-1, Math.min(1, z)))));
  }

  get way(): { x: number; y: number; z: number } {
    const flat = Math.cos(this.pitch);
    return { x: Math.sin(this.yaw) * flat, y: Math.cos(this.yaw) * flat, z: Math.sin(this.pitch) };
  }

  /** Rozkaz na ten tick. `nose` to przód samolotu, od którego celownik nie ucieka za daleko, a wiatr (`wind`) ciągnie go za sobą. */
  read(nose: { fx: number; fy: number }, wind: boolean): Input {
    const on = (...codes: string[]) => (codes.some((code) => this.held.has(code)) ? 1 : 0);
    // Kto woli klawisze, przesuwa nimi celownik.
    this.yaw += (on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft')) * 0.026;
    const ahead = Math.atan2(nose.fx, nose.fy);
    const off = Math.atan2(Math.sin(this.yaw - ahead), Math.cos(this.yaw - ahead));
    this.yaw = ahead + Math.max(-LEASH, Math.min(LEASH, off)) * (wind ? 0.97 : 1);
    const { pressed } = this;
    this.pressed = { roll: false, drop: false };
    return { ...this.way, gas: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), fire: this.fire, ...pressed };
  }
}

import { RULES } from '../data/rules.ts';
import type { Task } from '../data/parts.ts';
import { IDLE_INPUT } from '../sim/workshop.ts';
import type { Input } from '../sim/types.ts';

const MOVE_KEYS: Record<string, readonly [forward: number, side: number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0],
  KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1], ArrowLeft: [0, -1],
  KeyD: [0, 1], ArrowRight: [0, 1],
};
/** O ile radianów obraca się widok na jeden piksel myszy. */
const SENSE = 0.0023;
/** Klik wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 110;
/** Tyle pikseli w dół to cały naciąg, a tyle w bok to następne gniazdo. */
const PULL_PX = 330;
const SOCKET_PX = 90;

type Button = { down: boolean; at: number; used: boolean };

/** Mysz obraca głową, a przy dokręcaniu rusza ręką. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private readonly hand: Button = { down: false, at: -Infinity, used: true };
  private readonly club: Button = { down: false, at: -Infinity, used: true };
  private locked = false;
  /** Zebrany kąt kręcenia, którego jeszcze nie zabrał żaden tick, i kierunek ostatniego ruchu. */
  private spin = 0;
  private way = 0;
  private trailX = 0;
  private trailY = 0;
  private heading: number | null = null;
  yaw = 0;
  pitch = -0.12;
  /** Co teraz robi ręka. Null, gdy mysz obraca głową. */
  task: Task | null = null;
  /** Gdzie jest ręka: od lewego do prawego gniazda i jak mocno naciągnięte. */
  socket = 1.5;
  pull = 0;
  active = false;
  /** Gracz wyszedł z trybu rozglądania się, np. klawiszem Esc. */
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyE' || e.code === 'Space') {
        if (!e.repeat) this.press(this.hand);
      } else if (e.code === 'KeyF' || e.code === 'KeyQ') {
        if (!e.repeat) this.press(this.club);
      } else if (!(e.code in MOVE_KEYS)) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.code === 'KeyE' || e.code === 'Space') this.hand.down = false;
    });
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by));
      this.move(move(e.movementX), move(e.movementY));
    });
    // Zdarzenia `mouse`, a nie `pointer`, bo te drugie milczą, gdy drugi przycisk idzie w dół przy wciśniętym pierwszym.
    surface.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 0) this.press(this.hand);
      if (e.button === 2) this.press(this.club);
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.hand.down = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  private move(dx: number, dy: number): void {
    if (!this.task) {
      this.yaw -= dx * SENSE;
      this.pitch = Math.max(-1.25, Math.min(0.7, this.pitch - dy * SENSE * 0.9));
    } else if (this.task === 'turn') this.wind(dx, dy);
    else if (this.task === 'wires') this.socket = Math.max(-0.4, Math.min(RULES.wires.sockets - 0.6, this.socket + dx / SOCKET_PX));
    else if (this.task === 'pull') this.pull = this.hand.down ? Math.max(0, Math.min(1.3, this.pull + dy / PULL_PX)) : 0;
  }

  /** Kręcenie w kółko liczy się ze skrętu ruchu, więc kółko może być duże albo małe i w dowolnym miejscu. Szarpanie tam i z powrotem nic nie daje. */
  private wind(dx: number, dy: number): void {
    this.trailX += dx;
    this.trailY += dy;
    if (Math.hypot(this.trailX, this.trailY) < 7) return;
    const heading = Math.atan2(this.trailY, this.trailX);
    if (this.heading !== null) {
      const d = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
      if (Math.abs(d) < 1.3) {
        this.way = this.way * 0.8 + d * 0.2;
        this.spin = Math.max(0, Math.min(0.8, this.spin + d * (Math.sign(this.way) || 1)));
      }
    }
    this.heading = heading;
    this.trailX = this.trailY = 0;
  }

  private press(button: Button): void {
    Object.assign(button, { down: true, at: performance.now(), used: false });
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
    for (const button of [this.hand, this.club]) Object.assign(button, { down: false, at: -Infinity, used: true });
    this.begin(null);
  }

  /** Nowa robota: ręka zaczyna od początku. */
  begin(task: Task | null): void {
    if (task === this.task) return;
    Object.assign(this, { task, spin: 0, way: 0, trailX: 0, trailY: 0, heading: null, socket: 1.5, pull: 0 });
  }

  /** Rozkaz z tego, co teraz wciśnięte. `target` to rzecz, na którą patrzy gracz. */
  read(target: number): Input {
    let forward = 0;
    let side = 0;
    for (const code of this.held) {
      forward += MOVE_KEYS[code]?.[0] ?? 0;
      side += MOVE_KEYS[code]?.[1] ?? 0;
    }
    const [f, s] = [Math.sign(forward), Math.sign(side)];
    const long = Math.hypot(f, s) || 1;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    // Jedno kliknięcie to jedno „użyj”, choćby przycisk był trzymany dalej.
    const fresh = (button: Button) => {
      const on = !button.used && performance.now() - button.at < MEMORY_MS;
      button.used = true;
      return on;
    };
    let work = 0;
    if (this.task === 'turn') {
      work = Math.min(RULES.turn.most, this.spin);
      this.spin -= work;
    } else if (this.task === 'wires') work = Math.round(Math.max(0, this.socket));
    else if (this.task === 'pull') work = this.pull;
    return { ...IDLE_INPUT, moveX: (sin * f - cos * s) / long, moveY: (cos * f + sin * s) / long, lookX: sin, lookY: cos, target, use: fresh(this.hand), hold: this.hand.down, swing: fresh(this.club), work };
  }
}

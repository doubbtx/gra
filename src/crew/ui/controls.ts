import { RULES } from '../data/rules.ts';

/** Dźwignie gąsienic: lewą ręką lewa, prawą prawa. I oraz K to to samo co strzałki, bo na laptopach strzałki bywają malutkie. */
const LEVERS: Record<string, readonly [left: number, right: number]> = {
  KeyW: [1, 0], KeyS: [-1, 0],
  ArrowUp: [0, 1], ArrowDown: [0, -1],
  KeyI: [0, 1], KeyK: [0, -1],
};
/** Klawisze do ładowania działa, w tej samej kolejności co w zasadach. */
const LOADING = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
/** O ile radianów obraca się widok na jeden piksel myszy. */
const SENSE = 0.0024;
/** Ruch myszy w pionie podnosi lufę. */
const LIFT_SENSE = 0.00075;
/** Klik wciśnięty trochę za wcześnie też się liczy. Inaczej działo wydaje się głuche. */
const MEMORY_MS = 220;

/** Kierowca ma dwie dźwignie, a działonowy mysz do wieży i cztery klawisze do ładowania. Kierowcy mysz pozwala rozejrzeć się na boki. */
export class Controls {
  private readonly surface: HTMLElement;
  private readonly held = new Set<string>();
  private pressing = false;
  private firedAt = -Infinity;
  private locked = false;
  private movedAt = -Infinity;
  /** Kierunek myszy w radianach. Dla działonowego to kierunek na mapie, a dla kierowcy odchylenie od kadłuba. */
  look = 0;
  /** Podniesienie lufy, w metrach na metr. */
  lift = 0.08;
  /** Prawy przycisk przykłada oko do lunety. */
  zoom = false;
  driving = false;
  /** Klawisze wciśnięte przy ładowaniu, których działo jeszcze nie wzięło. */
  private taps: number[] = [];
  active = false;
  /** Gracz wyszedł z trybu celowania, np. klawiszem Esc. */
  onRelease: () => void = () => {};
  /** Klik w spust, także na pusto. */
  onTrigger: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || !(e.code in LEVERS || e.code === 'Space' || LOADING.includes(e.code))) return;
      e.preventDefault();
      this.held.add(e.code);
      const tap = LOADING.indexOf(e.code);
      if (tap >= 0 && !e.repeat && this.taps.length < 4) this.taps.push(tap);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by)) * (this.zoom ? 0.5 : 1);
      const { low, high } = RULES.turret.lift;
      this.look += move(e.movementX) * SENSE;
      this.lift = Math.max(low, Math.min(high, this.lift - move(e.movementY) * LIFT_SENSE));
      this.movedAt = performance.now();
      if (this.driving) this.look = Math.max(-2.7, Math.min(2.7, this.look));
    });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 2) this.zoom = true;
      if (e.button !== 0) return;
      this.pressing = true;
      this.firedAt = performance.now();
      this.onTrigger();
    });
    addEventListener('pointerup', (e) => {
      if (e.button === 0) this.pressing = false;
      if (e.button === 2) this.zoom = false;
    });
    addEventListener('contextmenu', (e) => this.active && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === surface;
      if (was && !this.locked && this.active) this.onRelease();
    });
  }

  /** Chowa kursor i oddaje grze całą mysz. Trzeba wołać z kliknięcia. Gdy przeglądarka odmówi, celuje zwykły ruch kursora. */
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
    this.taps = [];
    this.pressing = this.zoom = false;
    this.firedAt = -Infinity;
  }

  /** Nowe miejsce w czołgu. `look` to kierunek, w którym stoi wieża. */
  sit(driving: boolean, look: number): void {
    this.driving = driving;
    this.look = driving ? 0 : look;
    this.lift = 0.08;
    this.taps = [];
    this.pressing = this.zoom = false;
    this.firedAt = -Infinity;
  }

  /** Kierowca przestał się rozglądać, więc wzrok wraca na drogę. */
  settle(dt: number): void {
    if (this.driving && performance.now() - this.movedAt > 900) this.look *= Math.exp(-dt * 4);
  }

  drive(): { left: number; right: number; boost: boolean } {
    let left = 0;
    let right = 0;
    for (const code of this.held) {
      left += LEVERS[code]?.[0] ?? 0;
      right += LEVERS[code]?.[1] ?? 0;
    }
    return { left: Math.sign(left), right: Math.sign(right), boost: this.held.has('Space') };
  }

  /** Następny klawisz do działa. Kto pisze szybciej, niż działo bierze, temu nic nie ginie. */
  tap(): { w: boolean; a: boolean; s: boolean; d: boolean } {
    const key = this.taps.shift();
    return { w: key === 0, a: key === 1, s: key === 2, d: key === 3 };
  }

  /** Pocisk upuszczony albo działo już nabite, więc reszta klawiszy przepada. */
  forget(): void {
    this.taps = [];
  }

  fire(): boolean {
    return this.pressing || performance.now() - this.firedAt < MEMORY_MS;
  }
}

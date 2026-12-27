import { SCOPES, VIEW } from '../data/look.ts';
import { RULES } from '../data/rules.ts';

/** O ile obraca się lufa na jeden piksel myszy, gołym okiem. W lunecie proporcjonalnie mniej. */
const SENSE = 0.00042;
/** W lunecie mysz jest trochę żwawsza niż sam obraz, żeby dało się nadążyć za celem. */
const BRISK = 1.25;

/** Mysz celuje, prawy przycisk podnosi lunetę, lewy strzela, a Shift wstrzymuje oddech. */
export class Controls {
  private readonly surface: HTMLElement;
  private fired = false;
  private locked = false;
  readonly aim = { x: 0, z: 0 };
  scoped = false;
  /** Kąt widzenia lunety, którą się teraz patrzy. */
  fov = SCOPES.choice.fov;
  hold = false;
  active = false;
  /** Gracz wyszedł z trybu celowania, np. klawiszem Esc. */
  onRelease: () => void = () => {};

  constructor(surface: HTMLElement) {
    this.surface = surface;
    const shift = (e: KeyboardEvent, down: boolean) => e.key === 'Shift' && (this.hold = down && this.active);
    addEventListener('keydown', (e) => {
      shift(e, true);
      if (!this.active || e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) this.scoped = !this.scoped;
    });
    addEventListener('keyup', (e) => shift(e, false));
    addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const sense = this.scoped ? SENSE * (this.fov / VIEW.bare) * BRISK : SENSE;
      // Przeglądarki czasem zgłaszają jeden ogromny skok.
      const move = (by: number) => Math.max(-250, Math.min(250, by)) * sense;
      const { side, down, up } = RULES.aim;
      this.aim.x = Math.max(-side, Math.min(side, this.aim.x + move(e.movementX)));
      this.aim.z = Math.max(down, Math.min(up, this.aim.z - move(e.movementY)));
    });
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.capture();
      if (e.button === 2) this.scoped = !this.scoped;
      // Pierwszy klik podnosi lunetę, żeby nikt nie strzelał na oślep.
      if (e.button === 0 && !this.scoped) this.scoped = true;
      else if (e.button === 0) this.fired = true;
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
    this.fired = this.hold = false;
  }

  reset(): void {
    this.clear();
    this.scoped = false;
    Object.assign(this.aim, { x: 0, z: 0.005 });
  }

  /** Czy gracz strzelił. Każdy klik liczy się raz. */
  shot(): boolean {
    const { fired } = this;
    this.fired = false;
    return fired;
  }
}

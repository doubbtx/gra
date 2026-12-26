const KEYS: Record<string, readonly [steer: number, gas: number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
/** Klawisz wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 200;

/** Klawisze prowadzą, a mysz celuje i strzela. W garażu te same klawisze przebierają w pojazdach. */
export class Controls {
  private readonly held = new Set<string>();
  private usedAt = -Infinity;
  private lookingBack = false;
  /** Kursor w pikselach okna. */
  readonly mouse = { x: innerWidth / 2, y: innerHeight * 0.4 };
  active = false;
  /** W garażu: o ile pojazdów w bok albo „biorę”. */
  garage: { move: (by: number) => void; take: () => void } | null = null;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = KEYS[e.code];
      const take = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
      if (!key && !take && e.code !== 'KeyQ') return;
      e.preventDefault();
      this.held.add(e.code);
      if (e.repeat || !this.garage) return;
      if (take) this.garage.take();
      else if (key?.[0]) this.garage.move(key[0]);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      if (!this.active || this.garage) return;
      if (e.button === 0) this.usedAt = performance.now();
      if (e.button === 2) this.lookingBack = true;
    });
    addEventListener('pointerup', (e) => {
      if (e.button === 2) this.lookingBack = false;
    });
    addEventListener('pointermove', (e) => Object.assign(this.mouse, { x: e.clientX, y: e.clientY }));
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clear(): void {
    this.held.clear();
    this.usedAt = -Infinity;
    this.lookingBack = false;
  }

  /** Koniec wyboru pojazdu. Trzymany gaz zostaje, bo klawiatura nie zgłosi go drugi raz, gdy ktoś wciśnie też skręt. */
  leaveGarage(): void {
    this.garage = null;
    this.held.delete('Space');
    this.usedAt = -Infinity;
  }

  /** Spojrzenie za siebie: prawy przycisk albo Q. */
  back(): boolean {
    return this.lookingBack || this.held.has('KeyQ');
  }

  drive(): { steer: number; gas: number; drift: boolean } {
    let steer = 0;
    let gas = 0;
    for (const code of this.held) {
      steer += KEYS[code]?.[0] ?? 0;
      gas += KEYS[code]?.[1] ?? 0;
    }
    return { steer: Math.sign(steer), gas: Math.sign(gas), drift: this.held.has('Space') };
  }

  use(): boolean {
    return performance.now() - this.usedAt < MEMORY_MS;
  }
}

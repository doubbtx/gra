const KEYS: Record<string, readonly [steer: number, gas: number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
/** Klawisz wciśnięty trochę za wcześnie też się liczy. Inaczej gra wydaje się głucha. */
const MEMORY_MS = 200;

/** Klawisze i mysz. W garażu te same klawisze przebierają w pojazdach. */
export class Controls {
  private readonly held = new Set<string>();
  private usedAt = -Infinity;
  active = false;
  /** W garażu: o ile pojazdów w bok albo „biorę”. */
  garage: { move: (by: number) => void; take: () => void } | null = null;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = KEYS[e.code];
      const take = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
      if (!key && !take) return;
      e.preventDefault();
      if (key) this.held.add(e.code);
      if (e.repeat) return;
      if (!this.garage) {
        if (take) this.usedAt = performance.now();
      } else if (take) this.garage.take();
      else if (key![0]) this.garage.move(key![0]);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      if (this.active && !this.garage && e.button === 0) this.usedAt = performance.now();
    });
  }

  clear(): void {
    this.held.clear();
    this.usedAt = -Infinity;
  }

  drive(): { steer: number; gas: number } {
    let steer = 0;
    let gas = 0;
    for (const code of this.held) {
      steer += KEYS[code]![0];
      gas += KEYS[code]![1];
    }
    return { steer: Math.sign(steer), gas: Math.sign(gas) };
  }

  use(): boolean {
    return performance.now() - this.usedAt < MEMORY_MS;
  }
}

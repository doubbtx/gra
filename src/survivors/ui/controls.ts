const MOVE_KEYS: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const CARD_KEYS: Record<string, number> = { Digit1: 1, Numpad1: 1, Digit2: 2, Numpad2: 2, Digit3: 3, Numpad3: 3 };

/** Klawisze: chodzenie i karty przy awansie. */
export class Controls {
  private readonly held = new Set<string>();
  /** Karta wybrana od ostatniego pytania, 0 gdy żadna. */
  private card = 0;
  active = false;

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in CARD_KEYS) {
        if (!e.repeat) this.choose(CARD_KEYS[e.code]!);
      } else if (e.code in MOVE_KEYS) this.held.add(e.code);
      else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
  }

  clear(): void {
    this.held.clear();
    this.card = 0;
  }

  /** Kliknięcie karty działa tak samo jak klawisz. */
  choose(card: number): void {
    if (this.active) this.card = card;
  }

  /** Oddaje wybór tylko raz. */
  takeCard(): number {
    const { card } = this;
    this.card = 0;
    return card;
  }

  move(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const [kx, ky] = MOVE_KEYS[code]!;
      x += kx;
      y += ky;
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }
}

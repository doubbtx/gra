/** Ostatni znany układ jednej listy z symulacji: numery rosną, więc dwie listy da się zestawić jednym przejściem. */
export type Track = { id: readonly number[]; x: readonly number[]; y: readonly number[] };
export const trackOf = ({ id, x, y }: Track): Track => ({ id: id.slice(), x: x.slice(), y: y.slice() });

/**
 * To, co widać z listy w symulacji: położenie między tickami, kierunek i błysk po trafieniu.
 * Odepchnięcia i poprawki z serwera to skoki, więc rzecz dojeżdża na miejsce w kilka klatek, zamiast tam przeskoczyć.
 */
export class Swarm {
  id: number[] = [];
  x: number[] = [];
  y: number[] = [];
  /** Kierunek ruchu w radianach. */
  turn: number[] = [];
  /** Od 1 zaraz po trafieniu do 0. */
  flash: number[] = [];
  private health: readonly number[] = [];
  /** Tyle jednostek na sekundę to jeszcze zwykły ruch, a nie skok. */
  private readonly fastest: number;

  constructor(fastest: number) {
    this.fastest = fastest;
  }

  clear(): void {
    this.id = [];
    this.x = [];
    this.y = [];
    this.turn = [];
    this.flash = [];
    this.health = [];
  }

  update(now: Track, before: Track, alpha: number, dt: number, health: readonly number[] = []): void {
    const old = { id: this.id, x: this.x, y: this.y, turn: this.turn, flash: this.flash, health: this.health };
    const count = now.id.length;
    this.id = now.id.slice();
    this.x = new Array<number>(count);
    this.y = new Array<number>(count);
    this.turn = new Array<number>(count);
    this.flash = new Array<number>(count);
    this.health = health.slice();
    const free = this.fastest * Math.max(dt, 1 / 120);
    const pull = 1 - Math.exp(-dt * 22);
    let o = 0;
    let b = 0;
    for (let i = 0; i < count; i++) {
      const id = now.id[i]!;
      while (o < old.id.length && old.id[o]! < id) o++;
      while (b < before.id.length && before.id[b]! < id) b++;
      let x = now.x[i]!;
      let y = now.y[i]!;
      let turn = 0;
      let going = false;
      if (before.id[b] === id) {
        const dx = x - before.x[b]!;
        const dy = y - before.y[b]!;
        x = before.x[b]! + dx * alpha;
        y = before.y[b]! + dy * alpha;
        going = dx * dx + dy * dy > 0.2 && dx * dx + dy * dy < 60;
        turn = Math.atan2(dx, dy);
      }
      this.flash[i] = 0;
      if (old.id[o] === id) {
        const dx = x - old.x[o]!;
        const dy = y - old.y[o]!;
        const far = Math.sqrt(dx * dx + dy * dy);
        if (far > free) {
          x = old.x[o]! + dx * Math.max(pull, free / far);
          y = old.y[o]! + dy * Math.max(pull, free / far);
        }
        const was = old.turn[o]!;
        const change = Math.atan2(Math.sin(turn - was), Math.cos(turn - was));
        turn = going ? was + change * (1 - Math.exp(-dt * 9)) : was;
        this.flash[i] = health[i]! < old.health[o]! ? 1 : Math.max(0, old.flash[o]! - dt * 6);
      }
      this.x[i] = x;
      this.y[i] = y;
      this.turn[i] = turn;
    }
  }
}

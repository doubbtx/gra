/** Gesty są chwilowe. Nie wchodzą do symulacji, zapisu ani kolejki kroków wojny. */
export const GESTURES = [
  { title: 'Salut', seconds: 1.93, still: 0.62 },
  { title: 'Śmiech', seconds: 2.31, still: 0.69 },
  { title: 'Oklaski', seconds: 2.22, still: 0.78 },
  { title: 'Ziewanie', seconds: 2.91, still: 1.38 },
  { title: 'Rzut czapką', seconds: 2.28, still: 1.06 },
] as const;
export type Gesture = 0 | 1 | 2 | 3 | 4;
export type Reaction = { gesture: Gesture; at: number };
export type Signal = { t: 'reaction'; player: number; gesture: Gesture };
export const isGesture = (n: unknown): n is Gesture => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < GESTURES.length;
export const duration = (gesture: Gesture) => GESTURES[gesture].seconds * 1000;

export class Reactions {
  private readonly active = new Map<number, Reaction>();
  private readonly send?: (gesture: Gesture) => void;

  constructor(send?: (gesture: Gesture) => void) {
    this.send = send;
  }

  current(player: number, now: number): Reaction | undefined {
    const value = this.active.get(player);
    return value && now - value.at < duration(value.gesture) ? value : undefined;
  }

  start(player: number, gesture: Gesture, now: number, local = false): void {
    if (local && this.current(player, now)) return;
    this.active.set(player, { gesture, at: now });
    if (local) this.send?.(gesture);
  }

  clear(): void {
    this.active.clear();
  }
}

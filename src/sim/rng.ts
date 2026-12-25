/** Mulberry32. Działa na liczbach całkowitych, więc daje to samo w każdej przeglądarce. */
export function nextRandom(holder: { rng: number }): number {
  holder.rng = (holder.rng + 0x6d2b79f5) | 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Losowy kierunek bez sinusów: losujemy punkt w kole i wydłużamy go do 1. */
export function randomDirection(holder: { rng: number }): { x: number; y: number } {
  for (;;) {
    const x = nextRandom(holder) * 2 - 1;
    const y = nextRandom(holder) * 2 - 1;
    const d2 = x * x + y * y;
    if (d2 > 0.01 && d2 <= 1) {
      const d = Math.sqrt(d2);
      return { x: x / d, y: y / d };
    }
  }
}

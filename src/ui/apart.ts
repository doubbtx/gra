/** Rozsuwa podpisy, które wchodzą na siebie: ten wyżej na ekranie ucieka w górę. `wide` i `tall` to rozmiar podpisu w pikselach. */
export function apart<T extends { x: number; y: number }>(spots: readonly T[], wide = 96, tall = 27): T[] {
  const placed: T[] = [];
  for (const spot of [...spots].sort((a, b) => b.y - a.y)) {
    let y = spot.y;
    // Po każdym przesunięciu trzeba sprawdzić wszystkie od nowa, a najwyżej tyle razy, ile ich jest.
    for (let i = 0; i <= placed.length; i++) {
      const under = placed.find((other) => Math.abs(other.x - spot.x) < wide && Math.abs(other.y - y) < tall);
      if (!under) break;
      y = under.y - tall;
    }
    placed.push({ ...spot, y });
  }
  return placed;
}

/** Maszyny na złomowisku. Każdą uruchamia czerwony przycisk kawałek dalej. */
export const PRESS = 0;
export const GRILL = 1;
export const BEAM = 2;
export const LIFT = 3;

/** Jak długo ostrzega, jak długo działa i po ilu tickach od wciśnięcia przycisk znowu zadziała. */
export const MACHINES = [
  { name: 'Zgniatarka', warn: 54, on: 66, wait: 620, long: 3.7, wide: 2.9, damage: 165, stun: 44 },
  { name: 'Ruszt', warn: 42, on: 200, wait: 700, long: 8, wide: 1.8, damage: 1.7, stun: 0 },
  { name: 'Kręcioła', warn: 48, on: 300, wait: 760, long: 8.6, wide: 0.4, damage: 54, stun: 0 },
  { name: 'Elektromagnes', warn: 50, on: 150, wait: 760, long: 4.4, wide: 4.4, damage: 118, stun: 40 },
] as const;
export const BUTTON = 1.5;
export const BARREL = { r: 0.55, blast: 4.1, damage: 84, knock: 0.17, fuse: 11, speed: 0.12 } as const;
/** Kręcioła: obrót na tick i jak mocno odrzuca. Elektromagnes: jak wysoko i jak mocno ciągnie, zanim złapie. */
export const SPIN = { speed: 0.05, knock: 0.4, again: 26 } as const;
export const HOIST = { high: 9, up: 64, fall: 34, pull: 0.0125, under: 20 } as const;

type Spot = readonly [x: number, y: number];
export type Machine = { kind: number; x: number; y: number; hx: number; hy: number; buttons: readonly Spot[] };
/** `half` to połowa boku placu, a `squeezed` tyle samo na koniec bitwy, gdy prasa już zjedzie. */
export type Yard = { half: number; squeezed: number; piles: readonly (readonly [x: number, y: number, r: number])[]; machines: readonly Machine[]; barrels: readonly Spot[] };

/** Cztery ćwiartki, każda obrócona o ćwierć koła. */
const around = (list: readonly (readonly [number, number, number])[]) => list.flatMap(([x, y, r]) => [[x, y, r], [y, -x, r], [-x, -y, r], [-y, x, r]] as [number, number, number][]);
/** To samo po drugiej stronie placu. Odejmuje od zera, bo zapis meczu nie zna minus zera. */
const both = (one: Machine): Machine[] => [one, { kind: one.kind, x: 0 - one.x, y: 0 - one.y, hx: 0 - one.hx, hy: 0 - one.hy, buttons: one.buttons.map(([x, y]) => [-x, -y] as const) }];
const pairs = (...list: Spot[]): Spot[] => list.flatMap(([x, y]) => [[x, y], [-x, -y]] as Spot[]);

const SMALL: readonly Omit<Yard, 'half' | 'squeezed'>[] = [
  {
    piles: around([[11, 6, 1.9], [22, 19, 2.4]]),
    machines: [{ kind: BEAM, x: 0, y: 0, hx: 0, hy: 1, buttons: [[1, 17], [-1, -17]] }, ...both({ kind: PRESS, x: 24.5, y: 2, hx: 0, hy: 1, buttons: [[14.5, -6]] })],
    barrels: pairs([28, -12], [29.4, -10.6], [13, 27], [3, 29]),
  },
  {
    piles: around([[9, 9, 2.2], [24, 4, 1.8], [18, 24, 1.7]]),
    machines: [...both({ kind: GRILL, x: 0, y: 15.5, hx: 1, hy: 0, buttons: [[2.5, 2.5]] }), ...both({ kind: LIFT, x: 17, y: -4, hx: 0, hy: 1, buttons: [[14, -19]] })],
    barrels: pairs([29, 14], [30.2, 15.6], [-12, 29], [26, -7]),
  },
  {
    piles: around([[0, 12, 1.8], [18, 13, 2.5]]),
    machines: [{ kind: PRESS, x: 0, y: 0, hx: 1, hy: 0, buttons: [[8, 8], [-8, -8]] }, ...both({ kind: GRILL, x: 25, y: -6, hx: 0, hy: 1, buttons: [[16, -8]] })],
    barrels: pairs([28, 24], [26.6, 25.4], [5, 24], [29, 6]),
  },
  {
    piles: around([[7, 2, 1.5], [16, 17, 2.1], [26, 12, 1.7]]),
    machines: [{ kind: LIFT, x: 0, y: 0, hx: 0, hy: 1, buttons: [[11, -8], [-11, 8]] }, ...both({ kind: BEAM, x: 22.5, y: -3, hx: 0, hy: 1, buttons: [[11.5, 10]] }), ...both({ kind: PRESS, x: 0, y: 24, hx: 1, hy: 0, buttons: [[10, 27]] })],
    barrels: pairs([28, -20], [26.8, -21.4], [4.5, 14], [31, 5.5]),
  },
];

/** Bok dużego placu: w szesnaście aut na każde wypada prawie tyle samo miejsca co w osiem na zwykłym. */
const [HALF, BIG] = [34, 46];
/** Ten sam plac rozsunięty na większy. Rzeczy zostają tej samej wielkości, a w wolnych miejscach dochodzą następne. */
function wider({ piles, machines, barrels }: (typeof SMALL)[number], more: (typeof SMALL)[number]): Yard {
  const far = (n: number) => Math.round((n * BIG * 10) / HALF) / 10;
  return {
    half: BIG, squeezed: 18,
    piles: [...piles.map(([x, y, r]) => [far(x), far(y), r] as const), ...more.piles],
    machines: [...machines.map((m) => ({ ...m, x: far(m.x), y: far(m.y), buttons: m.buttons.map(([x, y]) => [far(x), far(y)] as const) })), ...more.machines],
    barrels: [...barrels.map(([x, y]) => [far(x), far(y)] as const), ...more.barrels],
  };
}

/** Od tylu osób bije się na dużym placu. */
export const CROWD = 9;
/** Cztery zwykłe place, a po nich te same cztery dla dużej grupy, więc numer placu mówi też, jak jest duży. */
export const YARDS: readonly Yard[] = [
  ...SMALL.map((yard) => ({ ...yard, half: HALF, squeezed: 14 })),
  wider(SMALL[0]!, {
    piles: around([[12, 27, 1.7], [41, 34, 2.2]]),
    machines: both({ kind: LIFT, x: -18, y: 27, hx: 0, hy: 1, buttons: [[-31, 20]] }),
    barrels: pairs([-42, 20], [-30, 42], [-28.6, 42.8]),
  }),
  wider(SMALL[1]!, {
    piles: around([[38, 24, 2.3], [3, 41, 1.9]]),
    machines: both({ kind: BEAM, x: 22, y: 19, hx: 0, hy: 1, buttons: [[34, 14]] }),
    barrels: pairs([41, -32], [-40, 13], [-15, 33]),
  }),
  wider(SMALL[2]!, {
    piles: around([[38, 38, 2.4], [-10, 36, 1.9]]),
    machines: both({ kind: LIFT, x: -18, y: -33, hx: 0, hy: 1, buttons: [[1, -38]] }),
    barrels: pairs([41, -24], [-34, 31], [42.4, -25.2]),
  }),
  wider(SMALL[3]!, {
    piles: around([[37, 31, 2.2]]),
    machines: both({ kind: GRILL, x: -4, y: 20, hx: 1, hy: 0, buttons: [[-30, 29]] }),
    barrels: pairs([42, 20], [-38, 34], [-12, 41]),
  }),
];
/** Numer pierwszego placu dla tylu osób. Następne trzy też są dla nich. */
export const yardsFor = (players: number): number => (players >= CROWD ? SMALL.length : 0);
export const nextYard = (yard: number): number => yard - (yard % SMALL.length) + ((yard + 1) % SMALL.length);

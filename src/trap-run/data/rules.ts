import type { TrapKind } from '../sim/types.ts';

/** Liczby, którymi stroi się grę. Odległości w jednostkach toru (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  maxPlayers: 8,
  rounds: 4,
  /** Odliczanie przed pierwszym biegiem i krótsze przed następnymi. */
  firstCountdownTicks: 3 * TICKS_PER_SECOND,
  countdownTicks: 1.5 * TICKS_PER_SECOND,
  /** Najdłuższy możliwy bieg. Kończy się wcześniej, gdy wszyscy dobiegną. */
  raceTicks: 18 * TICKS_PER_SECOND,
  /** Czas na pułapkę po biegu. Kto dobiegł wcześniej, stawia ją już w trakcie. */
  buildTicks: 6 * TICKS_PER_SECOND,

  /** Tyle ma brzuch na ekranie. Przez najwęższe przejście mieszczą się dwa, ledwo. */
  playerRadius: 25,
  bodyHeight: 100,
  runSpeed: 345 / TICKS_PER_SECOND,
  runResponse: 0.24,
  airResponse: 0.07,
  gravity: 0.44,
  jumpSpeed: 7.9,
  /** Po lądowaniu generał przez chwilę sapie. Bez tego opłacałoby się cały czas skakać. */
  landingTicks: 13,
  landingSpeed: 0.5,

  shoveReach: 28,
  shoveSpeed: 520 / TICKS_PER_SECOND,
  shoveStunTicks: 16,
  shoveCooldownTicks: 180,
  /** Rozpęd, który sam pchający dostaje w stronę, w którą biegnie. */
  shoveLunge: 80 / TICKS_PER_SECOND,

  /** Wpadnięcie do rowu: tyle trwa gramolenie się z powrotem na brzeg. */
  ditchTicks: 55,
  /** Tak daleko przed rowem staje z powrotem. Musi starczyć na rozbieg do następnego skoku. */
  ditchRunUp: 120,
  /** Tyle po pozbieraniu się żadna pułapka nie działa, żeby nikt nie utknął w łańcuszku. */
  mercyTicks: 25,

  mineTrigger: 46,
  mineBlast: 135,
  mineKnockback: 330 / TICKS_PER_SECOND,
  mineLift: 8.5,
  mineStunTicks: 62,

  wireHeight: 32,
  wireDepth: 40,
  wireTicks: 62,
  wireSpeed: 0.16,

  iceResponse: 0.012,
  /** Tyle da się ustać na lodzie. Kto zahaczy tylko o róg, temu się upiecze. */
  iceSlipTicks: 13,
  iceStunTicks: 50,

  kettleRadius: 44,
  /** Tyle ticków jedzie kuchnia polowa w obie strony. */
  kettlePeriod: 130,
  kettleKnockback: 470 / TICKS_PER_SECOND,
  kettleStunTicks: 46,

  /** Punkty za miejsce w jednym biegu, od pierwszego. */
  racePoints: [15, 10, 7, 5, 4, 3, 2, 1],
  /** Punkty za każdego rywala złapanego we własną pułapkę, najwyżej raz na bieg. Mina i kuchnia łapią rzadziej, więc płacą więcej. */
  trapPoints: { mine: 2, wire: 1, ice: 1, kettle: 2 },
} as const;

/** Ile pól zajmuje pułapka: wzdłuż toru i w poprzek. */
export const TRAP_SIZE: Record<TrapKind, { cols: number; rows: number }> = {
  mine: { cols: 1, rows: 1 },
  wire: { cols: 1, rows: 3 },
  ice: { cols: 2, rows: 2 },
  kettle: { cols: 1, rows: 4 },
};

export const TRAP_KINDS: readonly TrapKind[] = ['mine', 'wire', 'ice', 'kettle'];

import type { TrapKind } from '../sim/types.ts';

/** Liczby, którymi stroi się grę. Odległości w jednostkach toru (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  maxPlayers: 8,
  rounds: 3,
  /** Odliczanie przed pierwszym biegiem i krótsze przed następnymi. */
  firstCountdownTicks: 3 * TICKS_PER_SECOND,
  countdownTicks: 2 * TICKS_PER_SECOND,
  /** Najdłuższy możliwy bieg. Kończy się wcześniej, gdy nikt już nie biegnie. */
  raceTicks: 32 * TICKS_PER_SECOND,
  /** Tyle zostaje reszcie, gdy pierwszy jest już na mecie. */
  closingTicks: 8 * TICKS_PER_SECOND,
  /** Przerwa na obejrzenie wyników biegu. */
  breakTicks: 3 * TICKS_PER_SECOND,

  /** Pierwsze trafienie zabiera czapkę, drugie wyrzuca z biegu. */
  lives: 2,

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
  shoveCooldownTicks: 150,
  /** Rozpęd, który sam pchający dostaje w stronę, w którą biegnie. */
  shoveLunge: 80 / TICKS_PER_SECOND,

  /** Detonator ładuje się po każdym odpaleniu, tym dłużej, im więcej jest graczy. Dzięki temu w piątkę dzieje się tyle samo co w ósemkę. */
  triggerTicks: 30,
  triggerTicksPerPlayer: 10,
  /** Kto już nie biegnie, ładuje tyle razy krócej. */
  idleTriggerShare: 0.5,
  /** Tyle po starcie biegu nikt jeszcze niczego nie odpali. */
  triggerDelay: 50,
  /** Tak daleko w obie strony sięga detonator biegnącego. */
  triggerReach: 1500,

  /** Od odpalenia do zadziałania pułapka ostrzega. W tym czasie da się zahamować, skręcić albo przebiec. */
  warnTicks: 34,
  /** Jak długo potem działa. */
  activeTicks: { mine: 6, wire: 150, ice: 210, kettle: 124, trapdoor: 80 } satisfies Record<TrapKind, number>,
  /** I jak długo stygnie, zanim da się ją odpalić znowu. */
  restTicks: 90,

  /** Wpadnięcie do rowu: tyle trwa gramolenie się z powrotem na brzeg. */
  ditchTicks: 55,
  /** Tak daleko przed rowem staje z powrotem. Musi starczyć na rozbieg do następnego skoku. */
  ditchRunUp: 120,
  /** Tyle po pozbieraniu się żadna pułapka nie działa, żeby nikt nie utknął w łańcuszku. */
  mercyTicks: 55,

  /** Wyżej nad polem minowym wybuch już nie sięga, ale skok i tak nie wystarczy. */
  mineHeight: 90,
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
  /** Tak daleko za brzegiem toru czeka kuchnia polowa. */
  kettlePark: 62,
  kettleKnockback: 470 / TICKS_PER_SECOND,
  kettleStunTicks: 46,

  /** Punkty za miejsce w jednym biegu, od pierwszego. */
  racePoints: [13, 10, 8, 6, 4, 3, 2, 1],
  /** Punkty za rywala złapanego w odpaloną pułapkę. Ta, która zabiera czapkę, płaci więcej. */
  trapPoints: { mine: 3, wire: 1, ice: 1, kettle: 3, trapdoor: 3 } satisfies Record<TrapKind, number>,
} as const;

/** Te pułapki zabierają czapkę. Pozostałe tylko czas. */
export const HARD_TRAPS: readonly TrapKind[] = ['mine', 'kettle', 'trapdoor'];

/** Ile pól zajmuje pułapka: wzdłuż toru i w poprzek. Zawsze połowę szerokości, więc obok jest druga droga. */
export const TRAP_SIZE: Record<TrapKind, { cols: number; rows: number }> = {
  mine: { cols: 3, rows: 4 },
  wire: { cols: 1, rows: 4 },
  ice: { cols: 2, rows: 4 },
  kettle: { cols: 1, rows: 4 },
  trapdoor: { cols: 1, rows: 4 },
};

export const TRAP_KINDS: readonly TrapKind[] = ['mine', 'wire', 'ice', 'kettle', 'trapdoor'];

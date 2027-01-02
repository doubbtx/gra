/** Liczby, którymi stroi się grę. Czas w tickach (60 na sekundę), odległości w metrach, a kąty w tysięcznych odległości: 1 to metr na kilometrze. */
export const TICKS_PER_SECOND = 60;

export type Kind = 'pot' | 'gnome' | 'plate' | 'dummy' | 'board' | 'gold' | 'barrel' | 'bell';

export const RULES = {
  maxPlayers: 16,
  countdownTicks: 4 * TICKS_PER_SECOND,
  shootTicks: 132 * TICKS_PER_SECOND,

  /** Oko strzelca nad ziemią i odstęp między stanowiskami. */
  eye: 1.2,
  lane: 2.4,
  /** O tyle od środka łąki da się odwrócić lufę: w bok, w dół i w górę. */
  aim: { side: 0.3, down: -0.12, up: 0.14 },

  /**
   * Pocisk wylatuje szybko i leci prosto tam, gdzie patrzy lufa, a potem powietrze go hamuje, więc im dalej, tym mocniej opada i skręca z wiatrem.
   * Jak szybko i jak mocno, mówi broń w `guns.ts`. `gravity` jest trochę mocniejsze niż w życiu, żeby było to widać.
   * `zero` to odległość, na którą ustawiona jest każda luneta: tam pocisk trafia dokładnie w krzyż.
   */
  bullet: { gravity: 14, zero: 100, range: 1000 },
  /** Co `every` wszyscy oddają broń i dostają inną, aż przejdą przez `guns` różnych. Wydawanie trwa `ticks`, a wtedy nikt nie strzela. */
  rearm: { guns: 3, every: 44 * TICKS_PER_SECOND, ticks: 4 * TICKS_PER_SECOND },

  /** Bujanie lunety w tysięcznych: zwykłe, na wstrzymanym oddechu i po tym, jak oddechu zabrakło. */
  sway: { free: 1.7, held: 0.3, winded: 3.2, ease: 0.07 },
  /** Ile ticków da się nie oddychać, jak długo wraca pełny oddech i od jakiej jego części znowu można go wstrzymać. */
  breath: { ticks: 180, back: 270, again: 0.35 },

  /** Wiatr w metrach na sekundę. Zmienia się o co najmniej `least` i dochodzi do nowej siły w `turn` ticków. */
  wind: { most: 6, least: 2.5, from: 9 * TICKS_PER_SECOND, to: 15 * TICKS_PER_SECOND, turn: 150 },

  /**
   * Pięć rzędów celów. `far` to środek, a `spread` to o ile rząd może stać bliżej albo dalej. Nigdzie nie jest napisane, ile to metrów.
   * `count` to liczba celów, osobno dla małej i dla dużej partii, a `back` mówi, po ilu tickach trafiony wstaje w innym miejscu.
   * Dalekie wracają wolniej. Inaczej dobry strzelec nie patrzyłby na nic innego.
   * `cart` to punkty za cel na wózku: w takim rzędzie jeden jeździ w bok i trzeba celować przed niego.
   */
  rows: [
    { kind: 'pot', far: 100, spread: 12, points: 1, cart: 0, count: [3, 4], back: [60, 130] },
    { kind: 'gnome', far: 205, spread: 35, points: 2, cart: 0, count: [3, 4], back: [100, 190] },
    { kind: 'plate', far: 350, spread: 45, points: 3, cart: 4, count: [3, 3], back: [150, 270] },
    { kind: 'dummy', far: 500, spread: 45, points: 5, cart: 7, count: [2, 3], back: [240, 400] },
    { kind: 'board', far: 700, spread: 65, points: 7, cart: 9, count: [2, 2], back: [560, 880] },
  ],
  bigParty: 7,
  /** Cele z jednego rzędu też nie stoją równo: różnią się o taką część odległości. */
  deep: 0.03,
  /** Wózek jeździ tam i z powrotem: o tyle metrów od środka swojego toru i z taką prędkością, od i do. */
  cart: { roam: [9, 15], speed: [1.7, 3] },
  /** Rzędy stoją w wachlarzu: na każdy metr odległości tyle metrów w bok. Dwa cele nie stoją bliżej siebie niż `apart` tej szerokości. */
  fan: 0.18,
  apart: 0.17,
  /** Pół szerokości, pół wysokości i wysokość środka nad ziemią. */
  size: {
    pot: { w: 0.27, h: 0.25, up: 1.3 },
    gnome: { w: 0.36, h: 0.56, up: 0.6 },
    plate: { w: 0.62, h: 0.62, up: 1.5 },
    dummy: { w: 0.68, h: 1.2, up: 1.3 },
    board: { w: 1.2, h: 1.2, up: 1.9 },
    gold: { w: 0.95, h: 1.45, up: 1.5 },
    barrel: { w: 0.5, h: 0.65, up: 0.7 },
    bell: { w: 0.5, h: 0.55, up: 1.7 },
  } as Readonly<Record<Kind, { w: number; h: number; up: number }>>,

  /** Złoty krasnal chodzi po końcu łąki przez ostatnie `last` ticków i jest wart dwa razy tyle, co najdalszy rząd. */
  gold: { last: 20 * TICKS_PER_SECOND, points: 16, speed: 2.2, roam: 45, nearer: 55 },

  /** Cele na złość. Pierwszy raz stają po `first` tickach, a trafione wracają dopiero przy następnej broni, po `from`–`to` od jej wydania. */
  spite: { points: 1, near: 130, far: 300, first: [12 * TICKS_PER_SECOND, 24 * TICKS_PER_SECOND], from: 6 * TICKS_PER_SECOND, to: 20 * TICKS_PER_SECOND },
  /** Tyle ticków rywale siedzą w dymie, wszyscy tak samo długo. Autor: „znerfić te krowy i dym jeszcze bardziej, bo to wkurwia tylko”. */
  smoke: 2.5 * TICKS_PER_SECOND,
  /** Krowy przebiegają tuż przed lufami, wszystkim oprócz tego, kto zadzwonił. Zatrzymują pocisk, ale nic nie kosztują. */
  cows: { count: 2, gap: 4.6, speed: 5.2, far: 6, halfLength: 1.3, tall: 1.75, start: 12 },

  /** Wiatromierz ze sklepu: o tyle dłużej trwa przeładowanie. */
  gaugeReload: 1.27,
} as const;

/** Wysokość łąki w kolejnych odległościach. Stoki rosną tak, żeby każdy rząd było widać nad poprzednim. */
export const GROUND: readonly (readonly [far: number, height: number])[] = [[8, 0], [60, -3.4], [112, -3.4], [205, -2.6], [350, 4], [500, 15], [700, 40], [1000, 85]];

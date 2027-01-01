/** Liczby, którymi stroi się grę. Czas w tickach (60 na sekundę), odległości w metrach, a prędkości w metrach na sekundę. */
export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

export const RULES = {
  maxPlayers: 16,
  /** Rund jest parzyście, bo w dwóch kolejnych każdy raz prowadzi i raz strzela. */
  rounds: 4,
  /** Najmniej tyle czołgów jeździ zawsze. Wolne miejsca biorą rekruci. */
  tanks: 3,
  /** Przesiadka przed rundą, sama runda i chwila po niej. */
  seatsTicks: seconds(5),
  playTicks: seconds(36),
  pauseTicks: seconds(3.2),
  warningTicks: seconds(10),

  tank: {
    halfLength: 1.85,
    halfWidth: 1.3,
    /** Koło, którym czołg obija się o mury i o inne czołgi. */
    radius: 1.55,
    health: 4,
    /** Najszybsza jazda jednej gąsienicy w przód i w tył. Każda ma własną dźwignię i własny rozpęd. */
    forward: 9.5,
    back: 6.5,
    /** Przyspieszenie i hamowanie gąsienicy, w metrach na sekundę do kwadratu. */
    gain: 10,
    stop: 14,
    /** Im szerszy rozstaw, tym wolniej kręci się czołg, gdy gąsienice jadą w różne strony. */
    span: 7.6,
    /** Wysokość, w którą da się trafić. */
    height: 2.3,
    /** Ile z odepchnięcia zostaje po ticku. */
    push: 0.9,
  },
  /** Zryw kierowcy. Kto wpadnie nim w inny czołg, ten go taranuje. */
  boost: { ticks: seconds(0.9), readyTicks: seconds(5), speed: 17, gain: 45, ram: 8.5, shove: 13 },
  /**
   * Wieża jest ciężka: rozpędza się powoli, a kadłub zabiera ją ze sobą, gdy skręca. Prędkości w radianach na sekundę.
   * `lift` to podniesienie lufy w metrach na metr: od, do i jak szybko.
   */
  turret: { speed: 1.9, gain: 9, lift: { low: -0.04, high: 0.36, speed: 0.55 } },
  /**
   * Bujanie lufy, od 0 do 1. Rośnie od ruszania, skręcania, wstrząsów i własnego strzału, a gaśnie, gdy czołg stoi.
   * `side` i `up` to największe odchylenie, w metrach na metr.
   */
  rock: { fade: 0.955, drive: 0.4, gain: 0.7, turn: 0.55, crash: 0.22, bump: 0.6, hit: 0.8, shot: 0.5, near: 0.5, side: 0.075, up: 0.05, period: 74 },
  /** Pocisk leci łukiem: `drop` to przyspieszenie w dół. Na 13 metrów doleci prosto, a dalej trzeba podnieść lufę. */
  shell: { speed: 34, drop: 22, muzzle: 2.7, high: 1.75, blast: 3 },
  /** Działo ładuje się trzema klawiszami. Pomyłka upuszcza pocisk i trzeba zacząć od nowa. */
  load: { steps: 3, gapTicks: 9, dropTicks: seconds(0.7) },
  /** Pociski: na start, najwięcej w czołgu i co ile kucharz podaje jeden, gdy zostało mniej niż `least`. */
  ammo: { start: 4, most: 6, least: 2, cookTicks: seconds(5), crate: 3 },
  /** Skrzynie: ile leży naraz i po ilu tickach wraca zabrana, już gdzie indziej. */
  crates: { ammo: 4, repair: 2, backTicks: { ammo: seconds(7), repair: seconds(13) }, reach: 2.4 },
  /** Strzał albo taran z przodu i z boku zabiera jedną blachę, a w tył dwie. `rear` to od jakiego kąta to już tył. */
  rear: 0.6,
  /** Punkty dla całej załogi: za każdą zabraną blachę, za rozbity czołg i jeszcze trochę, gdy jedzie w nim prowadzący. */
  points: { plate: 1, wreck: 2, leader: 1 },
  /** Rozbity czołg wraca po chwili i przez moment nic mu nie można zrobić. */
  downTicks: seconds(3),
  safeTicks: seconds(2),
  /** Płot i szklarnia nie zatrzymują czołgu, tylko trochę go zwalniają. */
  crash: 0.88,
  /** Ładowniczy ze sklepu: wystarczą dwa klawisze, ale czołg wolniej się rozpędza, bo ładowniczy waży. */
  loader: { steps: 2, gain: 0.7 },
} as const;

/** Ogródki działkowe: kwadratowe działki, a między nimi i dookoła aleje. */
export const LOTS = { size: 19, alley: 8, rows: 3, fence: 19 / 6 } as const;

/** Ile działkowcy liczą sobie za rozjechaną rzecz, w złotych. Do rachunku na koniec, punktów to nie zmienia. */
export const PRICES = { fence: 80, glass: 900, gnome: 45, flamingo: 30, pool: 260, bench: 120 } as const;

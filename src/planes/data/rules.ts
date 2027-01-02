/** Kawałki samolotu, które odpadają osobno. Numer części to miejsce na tej liście. */
export const PARTS = ['engine', 'tail', 'left', 'right', 'cabin'] as const;
export const ENGINE = 0;
export const TAIL = 1;
export const LEFT = 2;
export const RIGHT = 3;
export const CABIN = 4;

/**
 * Wszystkie liczby Dwupłatowców. Odległości są w metrach (samolot ma rozpiętość około 40, jest więc większy niż w życiu),
 * prędkości w metrach na tick, a czas w tickach, po 60 na sekundę.
 */
export const RULES = {
  maxPlayers: 16,
  /** Rozlot: wszyscy już lecą, ale karabiny jeszcze milczą. */
  readyTicks: 240,
  playTicks: 6000,
  field: {
    ceiling: 330,
    /** Niżej jest już ziemia. */
    ground: 7,
  },
  start: { height: 130, step: 9 },
  flight: {
    /** Prędkość bez gazu, na pełnym gazie i z przykręconym. */
    cruise: 1.45,
    fast: 1.9,
    slow: 1,
    /** Jak szybko silnik dociąga do tej prędkości, a jak mocno ciągnie w dół ciężar. */
    pull: 0.013,
    weight: 0.013,
    least: 0.75,
    most: 2.7,
    /** Największy skręt na tick i prędkość, od której robi się coraz szerszy. */
    turn: 0.0235,
    corner: 1.35,
    /** Jak szybko ster łapie. Mniejsza liczba to cięższy samolot. */
    grip: 0.13,
    /** Ile prędkości zjada ostry skręt. */
    drag: 0.0045,
    /** Najbardziej stromo, jak da się lecieć: część prędkości idąca w górę. */
    steep: 0.84,
    /** Tyle ticków naprzód samolot sam widzi ziemię i podnosi nos. Z ostrego nurkowania to nie wystarcza. */
    care: 34,
  },
  /** Ile trafień wytrzymuje każda część, w kolejności z PARTS. */
  hp: [6, 5, 6, 6, 8],
  broken: {
    /** Bez ogona skręca się tyle słabiej, bez skrzydła tyle wolniej leci i tak ściąga w bok. */
    tail: 0.5,
    wing: 0.9,
    lean: 0.0055,
    /** Bez silnika zostaje szybowanie z taką prędkością. */
    glide: 0.8,
  },
  gun: {
    every: 6,
    speed: 8,
    life: 44,
    /** Lufa: tyle grzeje strzał, tyle stygnie na tick, a przy stu zacina się na tak długo. */
    heat: 6.5,
    cool: 0.42,
    jam: 130,
    /** O tyle metrów pudło jeszcze jest trafieniem. */
    margin: 3.4,
    /** Rozrzut: część prędkości pocisku w bok, przy zimnej i przy gorącej lufie. */
    spread: 0.006,
    hotSpread: 0.03,
  },
  roll: { ticks: 34, every: 270, side: 1.15 },
  /** Wrak: tak długo najwyżej spada, tak słabo skręca i w takiej odległości zabiera kogoś ze sobą. */
  wreck: { ticks: 330, turn: 0.55, reach: 25, pull: 0.02 },
  /** Czekanie na nowy samolot i ochrona po starcie. */
  goneTicks: 150,
  safeTicks: 150,
  /** Kto ostatnio trafił, dostaje zestrzelenie także wtedy, gdy ofiara w tym czasie sama w coś wleci. */
  creditTicks: 360,
  points: { part: 1, down: 3, ram: 3 },
  /** Worek mąki z balonu nad kuchnią. Zostawia za samolotem chmurę, która zalepia szybę każdemu, kto w nią wleci. */
  flour: { reach: 30, again: 420, cloud: 26, hangs: 260, blind: 190 },
  /** Naprawa: przelot nad pasem startowym nisko nad ziemią oddaje najbardziej zepsutą część. */
  strip: { wide: 22, long: 84, below: 30, again: 600 },
  cloud: 68,
  balloon: { radius: 17, cable: 21, again: 60 },
  /** Dwa samoloty bliżej niż tyle zahaczają o siebie skrzydłami. */
  scrape: { reach: 11 },
  cooler: { cool: 1.5, speed: 0.94 },
} as const;

type Spot = { x: number; y: number; z: number };
/** Niebo nad lotniskiem. `x` to wschód, `y` północ, a `z` wysokość. */
export type Sky = {
  /** Za promieniem `radius` wiatr zawraca do środka, a za `hard` robi to na siłę. `start` to promień, na którym pojawiają się samoloty. */
  radius: number;
  hard: number;
  start: number;
  clouds: readonly Spot[];
  /** Balony zaporowe na linach. */
  balloons: readonly Spot[];
  /** Balony kuchni polowej, z których bierze się mąkę. */
  kitchens: readonly Spot[];
};
const SMALL: Sky = {
  radius: 440,
  hard: 500,
  start: 330,
  clouds: [{ x: 140, y: 120, z: 150 }, { x: -195, y: -120, z: 190 }, { x: 30, y: -210, z: 235 }],
  balloons: [{ x: 165, y: -60, z: 170 }, { x: -140, y: 100, z: 150 }, { x: 60, y: 165, z: 120 }],
  kitchens: [{ x: -60, y: -40, z: 120 }],
};
/** Od tylu osób lata się na większym niebie. */
export const CROWD = 9;
const BIG: Sky = {
  radius: 590,
  hard: 655,
  start: 460,
  clouds: [...SMALL.clouds, { x: -270, y: 170, z: 145 }, { x: 280, y: -150, z: 205 }, { x: -20, y: 320, z: 250 }],
  balloons: [...SMALL.balloons, { x: -330, y: -60, z: 130 }, { x: 180, y: -310, z: 160 }, { x: 310, y: 150, z: 140 }],
  kitchens: [...SMALL.kitchens, { x: 170, y: 290, z: 130 }, { x: -160, y: -290, z: 110 }],
};
export const skyFor = (players: number): Sky => (players >= CROWD ? BIG : SMALL);

/**
 * Gdzie na samolocie jest która część: środek i połowa rozmiaru, w układzie samolotu (w prawo, w górę, do tyłu).
 * Z tych liczb liczą się trafienia, a model w `ui/models.ts` jest do nich dopasowany.
 */
export const BOXES: readonly { at: readonly [number, number, number]; half: readonly [number, number, number] }[] = [
  { at: [0, -0.8, -6.6], half: [3.4, 3.2, 2.8] },
  { at: [0, 1, 10.4], half: [5.5, 2.6, 2.4] },
  { at: [-11, 1.7, -2], half: [8.4, 3.6, 3] },
  { at: [11, 1.7, -2], half: [8.4, 3.6, 3] },
  { at: [0, 0.6, 1.5], half: [2.4, 2.8, 6] },
];

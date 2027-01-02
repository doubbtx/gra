/** Liczby, którymi stroi się Warsztat. Odległości w metrach, czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;
const s = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);

export const RULES = {
  minPlayers: 2,
  maxPlayers: 16,
  rounds: 2,
  /** Przed rundą stoi się przy swoim pojeździe i patrzy, czego w nim brakuje. */
  countdownTicks: s(5),
  playTicks: s(90),
  /** Tyle ma reszta, odkąd ktoś pierwszy wyjechał. */
  rushTicks: s(20),
  tallyTicks: s(5.5),

  body: 0.34,
  speed: 4,
  /** O ile wolniej chodzi się z częścią, zależnie od jej wielkości: mała, średnia, duża. */
  loaded: [1, 0.9, 0.74],
  /** Jak daleko sięgają ręce. */
  reach: 2.1,
  /** Pasującą część wkłada się do swojego pojazdu z większej odległości, żeby nie celować w małą dziurę. */
  fitReach: 3,

  /** Tyle części każdy ma na starcie wyjęte, według wielkości: małe, średnie, duże. */
  missing: [1, 2, 2],
  /** Jaka część brakujących leży w hali. Reszty trzeba szukać w złomie albo u kolegi. */
  stock: 0.6,

  /** Wykręcanie luźnej części z cudzego pojazdu. Potem przez chwilę nikt inny nic z niego nie weźmie. */
  steal: { ticks: s(1.1), mercyTicks: s(1.5) },
  /** Grzebanie w stercie złomu: długo, ale na pewno znajdzie się coś, czego brakuje. */
  dig: { ticks: s(4.5) },
  /** Kręcenie korbą, gdy pojazd ma wszystkie części. */
  crank: { ticks: s(2.6) },

  /** Klucz w głowę. Kto dostanie, ten upuszcza, co niesie, i przez chwilę stoi. */
  bonk: { reach: 1.9, face: 0.7, stunTicks: s(1.3), mercyTicks: s(2.4), againTicks: s(1.6), missTicks: s(0.9) },
  /** Rzut częścią. Trafiony stoi krócej niż po kluczu. */
  throw: { speed: 10, range: [6, 5, 3.4], hit: 0.6, stunTicks: s(0.8) },

  /** Dokręcanie: kręci się myszą w kółko. `full` to radiany na całą część, `most` tyle najwyżej liczy się w ticku. */
  turn: { full: 30, most: 0.3 },
  /** Wbijanie: klik, gdy młotek jest w środku. */
  hit: { times: 3, zone: 0.24, swing: s(0.62), missTicks: s(0.55) },
  /** Kable: wybiera się gniazdo w tym samym kolorze. Pomyłka kopie prądem. */
  wires: { times: 4, sockets: 4, shockTicks: s(0.9) },
  /** Naciąganie: przeciągnij i puść w zielonym. Za mocno i pasek strzela. */
  pull: { times: 2, width: 0.17, top: 1.08, slipTicks: s(0.7) },

  /**
   * Pompowanie: klik, gdy tłok jest na górze. `beat` to ticki między ruchami, a z każdym równym o `faster` mniej, aż do `combo` równych pod rząd.
   * O `good` ticków obok liczy się całe, o `near` połowa, a wciśnięte za szybko wypuszcza powietrze (`lose`). `times` to równe ruchy na całe koło.
   */
  pump: { beat: 36, faster: 2.4, combo: 5, good: 5, near: 11, times: 6, lose: 0.08, missTicks: s(0.25) },
  /** Cudze napompowane koło można przepompować, aż pęknie. Powietrze samo schodzi, gdy nikt nie pompuje, a huk ogłusza wszystkich wokół. Na jeden pojazd i rundę pęka jedno. */
  burst: { times: 9, leak: 1 / s(6), range: 2.3, stunTicks: s(0.9) },

  /** Taśma ze sklepu: dokręca się szybciej, ale chodzi wolniej. */
  tape: { work: 1.5, speed: 0.86 },
  /** Po zepsutej grochówce tyle stoi się na początku każdej rundy. */
  soupTicks: s(3),

  points: { tight: 1, engine: [5, 3, 2], rest: 1, stolen: 1, burst: 1 },
} as const;

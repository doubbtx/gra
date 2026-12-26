/** Liczby, którymi stroi się grę. Odległości w jednostkach polany (44 to metr), czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

/** Polana, na której wszyscy stoją. Wrogowie wchodzą z lasu, zza jej brzegów. */
export const FIELD = { width: 1340, height: 800 } as const;

/** Numery rodzajów wrogów. */
export const GNAT = 0;
export const BOAR = 1;
export const MOOSE = 2;
/** Dzik z donosu: biegnie tylko na jednego generała. */
export const SENT = 3;

type FoeKind = { radius: number; speed: number; health: number; tins: number; damage: number };
/** Komar, dzik, łoś i dzik z donosu. `tins` to ile konserw zostawia. */
export const FOES: readonly FoeKind[] = [
  { radius: 13, speed: 2.25, health: 1, tins: 1, damage: 1 },
  { radius: 25, speed: 1.6, health: 6, tins: 3, damage: 1 },
  { radius: 46, speed: 1.25, health: 18, tins: 2, damage: 2 },
  { radius: 24, speed: 3.1, health: 6, tins: 0, damage: 1 },
];

/** Ulepszenia w kolejności numerów. `most` to najwyższy stopień. */
export const SLIPPERS = 0;
export const SOUP = 1;
export const TINS = 2;
export const HORN = 3;
export const BOOTS = 4;
export const HANDS = 5;
export const GEAR_MOST: readonly number[] = [5, 4, 4, 4, 3, 3];

export const RULES = {
  maxPlayers: 8,
  countdownTicks: 3 * TICKS_PER_SECOND,
  playTicks: 90 * TICKS_PER_SECOND,

  /** Ile miejsca zajmuje generał i na jaką odległość wróg go sięga. */
  bodyRadius: 24,
  walkSpeed: 3.5,
  walkResponse: 0.28,
  /** Tak szybko, najwyżej, rozsuwają się dwaj generałowie, którzy na siebie weszli. */
  pushSpeed: 1.6,

  health: 4,
  /** Po trafieniu tyle ticków nic go nie rusza. */
  safeTicks: 55,

  /** Awans co tyle konserw: pierwszy po pierwszej liczbie, każdy następny o drugą później. */
  firstLevel: 6,
  levelStep: 3,

  /**
   * Kto padnie, traci taką część konserw, ale nie więcej niż `mostLost`, a potem tyle ticków biega jako dzik.
   * Bez górnej granicy jeden upadek prowadzącego w końcówce oddawał wygraną temu, kto stał obok.
   */
  fallLoss: 0.34,
  mostLost: 30,
  mostSpilled: 10,
  beastTicks: 5 * TICKS_PER_SECOND,
  beastSpeed: 4.9,
  beastRadius: 26,
  /** Tyle konserw zabiera staranowanemu. */
  ramSteal: 2,
  backSafeTicks: 80,

  /** Konserwa leci do ręki z takiej odległości, a z każdym stopniem Lepkich rąk z większej. */
  reach: 78,
  reachStep: 30,
  tinSpeed: 8.5,
  grabRadius: 24,
  mostTins: 150,

  bootsStep: 0.09,

  slipperEvery: 44,
  slipperSpeed: 9,
  slipperTicks: 40,
  slipperRange: 330,
  slipperRadius: 11,
  slipperPush: 9,

  soupEvery: [0, 116, 106, 96, 86],
  soupRadius: [0, 105, 122, 139, 156],
  soupDamage: [0, 1, 2, 2, 3],
  soupPush: 16,

  /** Menażki krążą w takiej odległości. Stopień 1 to dwie, 4 to pięć. */
  spinRadius: 82,
  spinSize: 15,
  spinDamage: 1,
  /** Ta sama menażka uderza jednego wroga najwyżej co tyle ticków. */
  spinAgain: 26,

  hornEvery: [0, 115, 102, 90, 78],
  hornLength: [0, 270, 300, 330, 360],
  hornWidth: 62,
  hornDamage: [0, 2, 3, 3, 4],
  hornPush: 46,

  /** Donos: rywal dostaje tyle dzików, a donosiciel tyle konserw. */
  reportBoars: 4,
  reportReward: 10,
  reportTicks: 9 * TICKS_PER_SECOND,

  /** Wrogów naraz na jednego gracza. */
  foesPerPlayer: 18,
  /** Co tyle ticków wchodzi następna grupa. */
  waveEvery: 24,
  /** Ilu wrogów na gracza na sekundę na początku i na końcu. */
  rateFirst: 1.3,
  rateLast: 2.4,
  /** Od tej chwili wśród komarów trafiają się dziki, a ich udział rośnie do drugiej liczby. */
  boarsFrom: 10 * TICKS_PER_SECOND,
  boarShare: 0.34,
  /** O tyle więcej zdrowia mają pod koniec komary i dziki. */
  gnatGrowth: 2.99,
  boarGrowth: 12,
  /** Łoś przychodzi w tych chwilach. Zdrowie i konserwy z FOES mnoży się przez liczbę graczy. */
  mooseAt: [36 * TICKS_PER_SECOND, 66 * TICKS_PER_SECOND],
} as const;

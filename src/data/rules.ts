/** Liczby, którymi stroi się grę. Odległości w jednostkach areny, czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  maxPlayers: 16,
  countdownTicks: 3 * TICKS_PER_SECOND,
  matchTicks: 150 * TICKS_PER_SECOND,
  /** Punkty za trafienie zostają na zawsze, a za czapkę tylko wtedy, gdy ma się ją na głowie po gwizdku. */
  points: { hit: 1, leader: 3, hat: 1 },

  /** Miejsce, które generał zajmuje na ziemi: jego brzuch. */
  playerRadius: 28,
  /** Wysokość oczu i lufy. Nabój leci dokładnie tam, gdzie pokazuje celownik. */
  eyeHeight: 76,
  /** Do tej wysokości trafienie jest w generała, wyżej już tylko w stos czapek. */
  bodyHeight: 100,
  /** Strefy trafienia zgodne z tym, co widać: do ramion brzuch z łokciami, wyżej głowa z czapką. */
  shoulderHeight: 64,
  bodyRadius: 34,
  headRadius: 25,
  stackRadius: 17,
  hatHeight: 12,
  maxStackHeight: 224,
  walkSpeed: 290 / TICKS_PER_SECOND,
  walkResponse: 0.28,

  chargeSpeed: 800 / TICKS_PER_SECOND,
  chargeTicks: 11,
  chargeCooldownTicks: 150,
  chargeReach: 6,
  stunTicks: 36,
  knockback: 620 / TICKS_PER_SECOND,

  bulletRadius: 6,
  bulletSpeed: 2600 / TICKS_PER_SECOND,
  bulletBounceKeep: 0.92,
  bulletMaxBounces: 3,
  bulletRange: 2200,
  bulletDrag: 0.9,
  gravity: 0.32,
  bulletLethalSpeed: 420 / TICKS_PER_SECOND,
  bulletPickupReach: 10,
  /** Magnes ze sklepu: z jak daleka ściąga nabój i jak szybko. Wolniej, niż leci groźny. */
  magnet: { reach: 210, speed: 400 / TICKS_PER_SECOND },

  /** Jaka część zdobytego stosu wysypuje się po trafieniu w generała albo w sam stos. Reszta zostaje na głowie. */
  hatLossShare: 0.3,
  hatPickupReach: 14,
  hatDelayTicks: 22,
  hatScatterSpeed: 330 / TICKS_PER_SECOND,
  hatDrag: 0.95,

  respawnTicks: 150,
  protectionTicks: 90,
} as const;

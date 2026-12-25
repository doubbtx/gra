/** Liczby, którymi stroi się grę. Odległości w jednostkach areny, czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  maxPlayers: 8,
  countdownTicks: 3 * TICKS_PER_SECOND,
  matchTicks: 90 * TICKS_PER_SECOND,

  playerRadius: 22,
  walkSpeed: 270 / TICKS_PER_SECOND,
  walkResponse: 0.28,

  chargeSpeed: 800 / TICKS_PER_SECOND,
  chargeTicks: 11,
  chargeCooldownTicks: 150,
  chargeReach: 6,
  stunTicks: 36,
  knockback: 620 / TICKS_PER_SECOND,

  bulletRadius: 6,
  bulletSpeed: 1050 / TICKS_PER_SECOND,
  bulletBounceKeep: 0.92,
  bulletMaxBounces: 3,
  bulletRange: 1500,
  bulletDrag: 0.9,
  bulletLethalSpeed: 420 / TICKS_PER_SECOND,
  bulletPickupReach: 10,

  /** Jaka część zdobytego stosu wysypuje się po trafieniu. Reszta zostaje na głowie. */
  hatLossShare: 1 / 3,
  hatPickupReach: 14,
  hatDelayTicks: 22,
  hatScatterSpeed: 420 / TICKS_PER_SECOND,
  hatDrag: 0.9,

  respawnTicks: 150,
  protectionTicks: 90,
} as const;

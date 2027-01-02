/** Liczby Łopatą w łeb. Czas w tickach (60 na sekundę). */
export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  ready: 190,
  time: 110 * 60,
  end: 130,
  peek: {
    /** Tyle ticków wychodzi się z dziury i tyle się do niej chowa. Poniżej `safe` łopata już nie sięga. */
    rise: 7, hide: 6, safe: 0.35,
    /** Pula rośnie o tyle na sekundę, a każda następna sekunda daje o `grow` więcej. */
    rate: 2, grow: 3, most: 60,
  },
  swing: {
    /** Łopata wisi nad dziurą i spada w tym ticku od kliknięcia. Kto ją widzi, zdąży się schować. */
    fly: 27,
    /** Po trafieniu chwilę się stoi, przy zbieraniu zgubionych punktów dłużej, a po pudle najdłużej. Nabrany na hełm stoi jeszcze dłużej. */
    after: 14, scoop: 24, miss: 48, fooled: 80,
    /** Tyle za trafienie, a do tego cała pula ofiary. */
    reward: 4,
    /** Kto ma w puli co najmniej `fat` i schowa się przed łopatą, która już leci, gubi `drop` tej puli. Zbiera ją bijący. */
    fat: 8, drop: 0.5,
  },
  /** Tyle siedzi się w dziurze z gwiazdkami przed oczami. */
  stun: 75,
  /** Hełm na kiju: ile wystaje, co ile można i ile daje, gdy ktoś w niego przywali. */
  decoy: { lasts: 110, every: 420, first: 180, reward: 4 },
  /** Końcówka, w której wszystko liczy się podwójnie. */
  last: { from: 25 * 60, times: 2 },
} as const;

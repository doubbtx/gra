/** Co serwer znosi, zanim odmówi. Powody są w docs/SECURITY.md. */
export const LIMITS = {
  /** Najdłuższa wiadomość od gracza. Własny generał i rozkazy na mapie mieszczą się w jednym kilobajcie. */
  messageBytes: 4096,
  /** Gracz wysyła 60 rozkazów na sekundę, reszta to rzadkie kliknięcia. */
  messagesPerSecond: 90,
  /** Tyle wiadomości może przyjść naraz, gdy łącze na chwilę stanęło. */
  burst: 400,
  /** Ile razy jedno połączenie może spróbować wejść do pokoju. */
  tries: 5,
  /** Ile połączeń może mieć jeden adres. Rodzina albo akademik za jednym routerem też gra. */
  perAddress: 16,
  connections: 400,
  rooms: 50,
  /** Kto nie odbiera, temu nie dokładamy w nieskończoność. */
  unsentBytes: 1_000_000,
  /** Co tyle pytamy, czy ktoś jeszcze jest po drugiej stronie. */
  heartbeatMs: 15_000,
  /** Kto w tym czasie nie powie, po co przyszedł, ten wychodzi. */
  helloMs: 10_000,
} as const;

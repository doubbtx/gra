/** Wszystkie czasy w tickach, 60 na sekundę. Odległości w metrach, obroty w częściach pełnego obrotu. */
export const SPORTS = ['sprint', 'walk', 'horse', 'vault', 'hammer', 'lift', 'bike', 'ski', 'swim', 'dive', 'ribbon', 'fence'] as const;
export type SportKey = (typeof SPORTS)[number];

export const RULES = {
  rounds: 3,
  /** Na partię wypada po jednym sporcie z każdej grupy, w losowej kolejności. */
  groups: [
    ['sprint', 'walk', 'lift', 'bike'],
    ['horse', 'vault', 'hammer', 'ski'],
    ['swim', 'dive', 'ribbon', 'fence'],
  ] as readonly (readonly SportKey[])[],
  /** Karta ze sportem i przebieranie. Pierwsza trwa dłużej, bo dopiero się wchodzi. */
  dress: 330,
  firstDress: 390,
  /** Od „gotowi” do strzału: nie wiadomo ile. */
  ready: { from: 70, to: 130 },
  /** Ile jeszcze leci obraz, gdy wszyscy skończyli. */
  rest: 50,
  show: 300,
  /** Za miejsce: tylu pokonanych, ile osób jest niżej, i premia za medal. */
  medals: [4, 2, 1],
  /** Witaminy ze sklepu: po pomyłce wraca się szybciej, a na wyczucie czasu jest więcej luzu. */
  gear: { lock: 0.7, ease: 1.13 },
} as const;

/** Najkrótszy odstęp między klawiszami. Kto wali w oba naraz, ten się potyka. */
export const QUICKEST = 4;

export type Running = { top: number; push: number; fade: number; trip: number };
/** Sto metrów: na zmianę, jak najszybciej. */
export const SPRINT = { limit: 1200, length: 100, run: { top: 0.33, push: 0.17, fade: 0.97, trip: 24 }, falseStart: 50 };
/** Chód: wolno biec, póki sędzia czyta gazetę. `legal` to prędkość, przy której sędzia jeszcze nie gwiżdże. */
export const WALK = {
  limit: 1320,
  length: 62,
  run: { top: 0.3, push: 0.17, fade: 0.965, trip: 20 },
  legal: 0.07,
  /** Tyle wcześniej sędzia opuszcza gazetę. */
  warn: 45,
  away: { from: 90, to: 190 },
  look: { from: 70, to: 130 },
  card: 85,
};
/** Jeździectwo: lewy to krótki skok, prawy długi. Długi jest potrzebny na szeroką przeszkodę. */
export const HORSE = {
  limit: 1560,
  length: 165,
  pace: 0.15,
  hops: [30, 46],
  wide: 2.2,
  rails: 10,
  first: 17,
  gap: { from: 10.5, to: 17 },
  /** W tej części skoku nogi są dość wysoko. */
  clear: 0.13,
  /** Skok trafiony w sam środek dodaje prędkości. */
  neat: 0.11,
  boost: 1.25,
  hit: 0.35,
  back: 0.022,
};
/** Tyczka: rozbieg na zmianę, a potem jedno naciśnięcie, gdy tyczka się prostuje. */
export const VAULT = { limit: 1260, tries: 2, runway: 24, run: { top: 0.28, push: 0.17, fade: 0.97, trip: 20 }, crawl: 0.045, fast: 0.13, bend: 50, best: 0.86, miss: 0.34, deaf: 0.4, late: 1.3, low: 1.4, gain: 3.1, share: 0.35, fly: 55, fall: 40, lie: 40 };
/** Kocioł: lewy raz na obrót, gdy kocioł mija plecy, prawy puszcza, gdy jest z przodu. */
export const HAMMER = { limit: 1260, tries: 2, slow: 0.011, fast: 0.032, tap: 0.5, perfect: 0.06, fine: 0.14, more: 0.0046, some: 0.0026, less: 0.002, cage: 0.19, net: 4, near: 12, far: 60, dizzy: 440, flight: 65, rest: 45 };
/** Ciężary: na zmianę w górę, a potem utrzymać w poziomie. Koledzy dokładają kół, więc im dłużej, tym trudniej. */
export const LIFT = { limit: 1200, up: 0.05, sag: 0.0032, trip: 14, base: 80, more: 0.2, wobble: 0.0006, harder: 0.0000018, damp: 0.99, tap: 0.013, gust: 0.011, every: 42, drop: 65 };
/** Kolarstwo: naciskać w tempie, które pasuje do terenu. Za szybko i spada łańcuch. */
export const BIKE = {
  limit: 1380,
  length: 125,
  part: 30,
  /** Płasko, pod górę, z górki: co ile ticków naciskać i jak szybko się wtedy jedzie. */
  lands: [
    { beat: 14, pace: 0.19 },
    { beat: 22, pace: 0.125 },
    { beat: 9, pace: 0.27 },
  ],
  spread: 0.55,
  chain: 0.58,
  off: 32,
  grip: 0.3,
  worst: 0.35,
  fade: 0.994,
};
/** Skoki narciarskie: wybicie, równowaga w locie i telemark. */
export const SKI = { limit: 1100, tries: 2, inrun: 140, late: 12, jump: 15, flight: 190, out: 65, wobble: 0.0007, damp: 0.985, push: 0.0011, gust: 0.011, every: 32, land: 42, ideal: 9, telemark: 16, low: 62, kick: 42, calm: 26, style: 10, crash: 0.55 };
/** Pływanie: na zmianę, dokładnie w tempie, które powoli przyspiesza. */
export const SWIM = { limit: 1500, length: 50, beat: 27, end: 17, shrink: 0.25, fade: 0.985, pull: 0.0205, choke: 0.55, window: 12 };
/** Skoki do wody: przytrzymaj, a kręcisz salta, puść, a się prostujesz. Do wody głową w dół. */
export const DIVE = { limit: 1000, tries: 3, stand: 60, fall: 135, out: 75, open: 0.0022, tuck: 0.032, turn: 0.14, miss: 0.17, base: 4, each: 2.4 };
/** Wstążka: układ z tabliczki, lewo i prawo w rytm. */
export const RIBBON = { limit: 1110, lead: 70, beat: 25, quick: 19, window: 15, free: 4, wrong: 0.5 };
/** Szermierka: dziesięć sygnałów, każdy w lewo albo w prawo, a czasem zmyłka. */
export const FENCE = { limit: 1200, bouts: 9, fakes: 2, gap: { from: 80, to: 140 }, window: 50, human: 11, wrong: 4, touch: 3, lock: 30 };

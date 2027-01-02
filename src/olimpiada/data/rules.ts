/** Wszystkie czasy w tickach, 60 na sekundę. Odległości w metrach, obroty w częściach pełnego obrotu. */
export const SPORTS = ['sprint', 'walk', 'horse', 'vault', 'hammer', 'lift', 'bike', 'ski', 'swim', 'dive', 'ribbon', 'fence'] as const;
export type SportKey = (typeof SPORTS)[number];

export const RULES = {
  rounds: 3,
  /** Na partię wypada po jednym sporcie z każdej grupy, w losowej kolejności, a dokładnie jeden z nich jest na mysz. */
  groups: [
    ['sprint', 'walk', 'lift', 'bike'],
    ['horse', 'vault', 'hammer', 'ski'],
    ['swim', 'dive', 'ribbon', 'fence'],
  ] as readonly (readonly SportKey[])[],
  /** Karta ze sportem i przebieranie, a na końcu pokaz. Pierwsza trwa dłużej, bo dopiero się wchodzi. */
  dress: 430,
  firstDress: 490,
  /** Tyle z tego zajmuje pokaz, czyli generał gracza, który robi to, co zaraz trzeba będzie zrobić. */
  demo: 290,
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

/** Sporty na mysz. Po jednej połowie drugiej i trzeciej grupy, więc każdy sport wypada tak samo często. */
export const MOUSE: ReadonlySet<SportKey> = new Set(['hammer', 'ski', 'ribbon', 'fence']);

/** Najkrótszy odstęp między klawiszami. Kto wali w oba naraz, ten się potyka. */
export const QUICKEST = 4;

/** Kierunki nut i machnięć myszą. */
export const WAY = { left: 1, right: 2, up: 3, down: 4 } as const;

export type Running = { top: number; push: number; fade: number; trip: number };
/** Sto metrów: na zmianę, jak najszybciej. */
export const SPRINT = { limit: 1200, length: 100, run: { top: 0.33, push: 0.17, fade: 0.97, trip: 24 }, falseStart: 50 };
/** Chód: przytrzymany klawisz to bieg, a wolno biec tylko, póki sędzia czyta gazetę. `legal` to prędkość, przy której jeszcze nie gwiżdże. */
export const WALK = {
  limit: 1320,
  length: 104,
  run: 0.215,
  stroll: 0.04,
  /** Jak szybko się rozpędza i jak długo zwalnia: puścić trzeba trochę wcześniej. */
  push: 0.045,
  fade: 0.1,
  legal: 0.075,
  /** Tyle wcześniej sędzia opuszcza gazetę. Raz powoli, raz szybko. */
  warn: { from: 40, to: 84 },
  away: { from: 105, to: 200 },
  look: { from: 55, to: 115 },
  card: 85,
};
/** Jeździectwo: stuknięcie to krótki skok, a przytrzymanie przez `swap` ticków długi. Długi jest wolniejszy, ale tylko on starcza na rów. */
export const HORSE = {
  limit: 1560,
  length: 165,
  pace: 0.15,
  hops: [30, 46],
  swap: 10,
  heavy: 0.86,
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
/** Tyczka: rozbieg na zmianę, wbicie na ostatnich `zone` metrach, a potem puszczenie klawisza, gdy tyczka się prostuje. */
export const VAULT = { limit: 1260, tries: 2, runway: 24, zone: 3.6, soon: 0.72, blunt: 0.35, run: { top: 0.28, push: 0.17, fade: 0.97, trip: 20 }, crawl: 0.045, fast: 0.13, bend: 50, best: 0.86, miss: 0.34, late: 1.3, low: 1.4, gain: 3.1, share: 0.35, fly: 55, fall: 40, lie: 40 };
/** Kocioł: z wciśniętym przyciskiem kręci się kółka myszą, a puszcza, gdy kocioł jest z przodu. Liczy się, ile obrotów na tick, a nie jak duże są kółka. */
export const HAMMER = { limit: 1260, tries: 2, slow: 0.008, fast: 0.04, most: 0.085, catch: 0.02, cage: 0.22, net: 4, near: 12, far: 60, dizzy: 440, flight: 65, rest: 45 };
/** Ciężary: walenie w jeden klawisz w górę, a potem klawiszami na boki utrzymać w poziomie. Koledzy dokładają kół, więc im dłużej, tym trudniej. */
export const LIFT = { limit: 1200, up: 0.062, sag: 0.0029, base: 80, more: 0.2, wobble: 0.0006, harder: 0.0000042, damp: 0.99, tap: 0.013, gust: 0.011, rough: 0.0022, every: 42, drop: 65 };
/** Kolarstwo: trzymać pedały i zmieniać przerzutki tak, żeby bieg pasował do terenu. */
export const BIKE = {
  limit: 1380,
  length: 150,
  part: 17,
  gears: 5,
  /** Od stromo pod górę, przez płasko, do stromo z górki. Najlepszy bieg to numer terenu i jeden. */
  paces: [0.115, 0.15, 0.19, 0.235, 0.285],
  /** Ile zostaje z prędkości, gdy bieg jest o tyle obok. */
  fits: [1, 0.7, 0.42, 0.3, 0.24],
  grip: 0.05,
  fade: 0.992,
  /** Bieg o dwa obok rwie łańcuch po tylu tickach pedałowania. */
  strain: 54,
  off: 50,
};
/** Skoki narciarskie: wybicie na progu, w locie mysz przeciw wiatrowi i telemark. */
export const SKI = { limit: 1100, tries: 2, inrun: 140, late: 12, jump: 15, flight: 190, out: 65, wind: 1.3, turn: 0.055, reach: 1.35, lean: 0.11, every: 36, land: 42, ideal: 9, telemark: 16, low: 62, kick: 42, calm: 26, style: 10, crash: 0.55 };
/** Pływanie: ręce na zmianę w tempie, które powoli przyspiesza, a co kilka ruchów oddech. */
export const SWIM = { limit: 1500, length: 50, beat: 27, end: 17, shrink: 0.25, fade: 0.985, pull: 0.0205, choke: 0.55, gulp: 0.7, window: 12, breath: { from: 5, to: 8 } };
/** Skoki do wody: przytrzymaj, a kręcisz salta, puść, a się prostujesz. Do wody głową w dół. */
export const DIVE = { limit: 1000, tries: 3, stand: 60, fall: 135, out: 75, open: 0.0022, tuck: 0.032, turn: 0.14, miss: 0.17, base: 4, each: 2.4 };
/** Wstążka: układ z tabliczki, machnięcia myszą w cztery strony w rytm. Poza oknem wolno machać, jak się chce. */
export const RIBBON = { limit: 1110, lead: 70, beat: 36, quick: 27, window: 13, free: 5, wrong: 0.5 };
/** Szermierka: kukły wyskakują w sześciu miejscach, a czasem szeregowy, razem z kukłą albo sam. */
export const FENCE = {
  limit: 1290,
  bouts: 10,
  mixed: 4,
  fakes: 2,
  gap: { from: 72, to: 106 },
  window: 66,
  human: 20,
  wrong: 4,
  touch: 3,
  lock: 14,
  /** Gdzie wyskakują, względem zawodnika: w prawo i w górę, w metrach. */
  spots: [[-1.3, 0], [1.3, 0], [-2.15, 0.95], [2.15, 0.95], [-1.05, 1.95], [1.05, 1.95]] as readonly (readonly [x: number, y: number])[],
};

/** Co może siedzieć w paczce. Ujemne to paskudztwa: zerują serię. */
export const KINDS = {
  sausage: { points: 3, good: true, often: 26 },
  mum: { points: 2, good: true, often: 20 },
  bottle: { points: 4, good: true, often: 17 },
  cash: { points: 7, good: true, often: 6 },
  bomb: { points: -10, good: false, often: 21 },
  goose: { points: -4, good: false, often: 9 },
  bill: { points: -6, good: false, often: 9 },
} as const;
export type Kind = keyof typeof KINDS;

/** Liczby Poczty wojskowej. Czas w tickach (60 na sekundę), a taśma ma długość 1. */
export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  ready: 190,
  /** Trzy zmiany po równo. Ostatnia to `last`. */
  time: 75 * 60,
  end: 130,
  belt: {
    /** Ticki na przejechanie całej taśmy na początku i ile razy szybciej jedzie na początku i na końcu każdej zmiany. */
    cross: 420, paces: [[1, 1.25], [1.6, 1.95], [2.1, 2.4]] as const,
    /** Rzędy paczek na taśmie przy tylu osobach. */
    lanes: [[6, 3], [11, 4], [99, 5]] as const,
  },
  /** Tyle paczek na sekundę: tyle zawsze i tyle na osobę. Szybsza taśma wozi ich więcej, ale są rzadziej. */
  flow: { base: 0.8, each: 0.31 },
  /** Tu stoi prześwietlarka. Kto weźmie dobrą paczkę wcześniej, w ciemno, dostaje tyle punktów więcej. */
  scan: 0.5,
  dark: 2,
  grab: {
    /** Łapa leci do paczki i wraca. W locie każdy następny się spóźnia i dostaje po łapach. */
    fly: 9, back: 15, slap: 44,
  },
  /** Ile ticków otrząsa się po paskudztwie. */
  stun: { bomb: 80, goose: 55, bill: 35 },
  /** Bomba zabiera jeszcze taką część tego, co się już ma. */
  blast: 0.1,
  streak: {
    /** Od tylu dobrych z rzędu wszystko liczy się razy 2, a potem razy 3. */
    steps: [4, 10],
    /** Po tylu tickach bez dobrej paczki seria gaśnie. */
    fade: 6 * 60,
  },
  /** Fałszywy stempel „od mamy”: co ile, ile leci łapa i ile daje nabrany. */
  stamp: { first: 240, every: 330, fly: 11, reward: 10 },
  /** Ostatnia dostawa: taśma rusza w drugą stronę, a wszystko liczy się podwójnie. */
  last: { from: 25 * 60, stop: 50, times: 2 },
  /** Ile paczek ma na wierzchu wskazówkę, a reszta jest gładka. Im dalej, tym więcej gładkich. */
  plain: [0.1, 0.28],
} as const;

/** Wygląd bomby: każdy udaje co innego. Dynamit kiełbasę, trzonek butelkę, a budzik paczkę od mamy. */
export const LOOKS = { bomb: 3, other: 1 } as const;

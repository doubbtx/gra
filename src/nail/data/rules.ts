/** Ostatni gwóźdź: liczby. Fazy liczą się w tickach (60 na sekundę), a czas uderzenia w milisekundach. */
export const KINDS = ['plain', 'screw', 'pair', 'bent', 'long', 'knock'] as const;
export type Kind = (typeof KINDS)[number];

/** Kłopoty, które najszybszy robi komuś na następny gwóźdź. */
export const TROUBLES = ['slipper', 'steam'] as const;

export const RULES = {
  maxPlayers: 16,
  nails: 12,
  /** Tyle gwoździ pod rząd ma tę samą zasadę. */
  series: 3,
  /** Przed serią jest czas na dużą kartę z pokazem, a między gwoździami krótki oddech. */
  show: 72,
  showNew: 290,
  /** Czekanie, aż szeregowy puści. */
  wait: { least: 70, most: 230 },
  score: 144,
  /** Ile czasu jest na uderzenie. */
  window: { plain: 1300, screw: 1250, pair: 1500, bent: 3600, long: 7000 } as Readonly<Partial<Record<Kind, number>>>,
  /** Szybciej się nie da: to strzał na ślepo, a palce jeszcze tam są. */
  human: 90,
  /** Tyle najwyżej może spóźnić się rozkaz przez łącze. */
  late: 420,
  /** Dwa uderzenia muszą dzielić co najmniej tyle. */
  gap: 165,
  /** Za kolejne miejsca. Dalej też jest po jednym punkcie. */
  points: [5, 4, 3, 3, 2, 2, 1, 1],
  /** Kto nie dał się nabrać na śrubę. */
  spared: 3,
  oops: -1,
  /** Skrzywiony gwóźdź kiwa się w tę i z powrotem. Uderzyć można, gdy stoi prawie prosto. */
  bent: { period: 1000, straight: 0.3, lock: 340 },
  /** Długi wchodzi po tylu uderzeniach, a szeregowy dwa razy wraca go poprawić. */
  long: { hits: 12, reach: 320, backs: 2, lock: 700, loss: 2 },
  /** Trzy puknięcia od środka, a uderza się na czwarte. */
  knock: { least: 560, most: 900, tail: 520, early: 0.5 },
  /** Kapeć: dodatkowe uderzenia przy długim i gorsze wyczucie przy pukaniu. */
  slipper: { long: 4, knock: 70 },
  /** Walnięcie pięścią w wieko: ile na partię i ile trwa, zanim znów trzyma się młotek. */
  fist: { each: 2, lock: 26, jolt: 22 },
} as const;

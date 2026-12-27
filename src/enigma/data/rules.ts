export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

/** Klawisze maszyny. Szyfr może używać tylko kilku pierwszych. */
export const KEYS = 'ABCDEFGH';
/** Z ilu znaków jest najdłuższy szyfr. */
export const LONGEST = 5;

/** Szyfr: z ilu jest znaków, ile klawiszy wchodzi w grę, czy znaki mogą się powtarzać i ile razy liczą się punkty. */
export type Cipher = { places: number; keys: number; repeats: boolean; worth: number };

export const RULES = {
  countdownTicks: seconds(3),
  /** Zapowiedź szyfru, zanim ruszą maszyny. */
  readyTicks: seconds(2.4),
  ciphers: [
    { places: 4, keys: 6, repeats: false, worth: 1 },
    { places: 4, keys: 8, repeats: false, worth: 1 },
    { places: LONGEST, keys: 8, repeats: true, worth: 2 },
  ] as readonly Cipher[],
  crackTicks: seconds(90),
  /** Tyle zostaje reszcie, gdy ktoś już złamał szyfr. */
  rushTicks: seconds(20),
  tries: 5,
  /** Po każdej próbie wirniki się kręcą i maszyna nie przyjmuje następnej. */
  spinTicks: seconds(3),
  /** Zmyślanie trwa dłużej: tyle czeka się po fałszywym meldunku. */
  fakeTicks: seconds(15),
  /** Tyle fałszywych meldunków ma każdy na jeden szyfr. */
  fakes: 1,
  /** Kto nadaje w takim czasie po fałszywym meldunku, ten nie zdążył go przeczytać. */
  readTicks: seconds(1.5),
  revealTicks: seconds(9),
  /** Podczas okazania najpierw widać szyfr, potem fałszywe meldunki, a na końcu punkty. */
  liesAt: seconds(2),
  pointsAt: seconds(4),
  /** Punkty za złamanie, w kolejności. Dalsi dostają tyle co ostatni na liście. */
  points: [6, 4, 3, 2],
  /** Punkt dla tego, komu zabrakło jednego znaku. */
  almost: 1,
  /** Punkt za fałszywy meldunek, w który ktoś uwierzył. */
  fooled: 1,
  /** Ściąga ze sklepu mówi, którego klawisza nie ma w szyfrze, ale zabiera próbę. */
  tipTries: 4,
  /** Tyle po zepsutej grochówce czeka się przy pierwszym szyfrze, za każdą miskę. */
  sickTicks: seconds(30),
} as const;

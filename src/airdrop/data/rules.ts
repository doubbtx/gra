/** Liczby, którymi stroi się grę. Czas w tickach (60 na sekundę), odległości w metrach, a prędkości w metrach na sekundę. */
export const TICKS_PER_SECOND = 60;

/** Co jest nie tak z wysokościomierzem. Pierwszy skok zawsze ma działający. */
export const GAUGES = ['fine', 'feet', 'sea', 'stuck', 'gone'] as const;
export type Gauge = (typeof GAUGES)[number];

export const RULES = {
  maxPlayers: 16,
  jumps: 3,
  /** Stanie na skrzydle przed skokiem i oglądanie wyników po nim. */
  readyTicks: 4.5 * TICKS_PER_SECOND,
  showTicks: 5.5 * TICKS_PER_SECOND,
  /** Gdy już nikt nie spada, po tylu tickach skok się kończy, nawet jeśli ktoś jeszcze wisi. */
  hangTicks: 9 * TICKS_PER_SECOND,

  /** Skrzydło: na jakiej wysokości się z niego skacze, co ile metrów stoją gracze i jak daleko przed kołem. */
  from: 920,
  row: 3,
  before: 130,
  forward: 26,

  /** Spadanie na płasko i głową w dół: jak szybko w dół i jak szybko da się lecieć w bok. `ease` i `turn` mówią, jaka część różnicy znika w sekundę. */
  flat: { fall: 44, side: 25 },
  dive: { fall: 72, side: 15 },
  ease: 1.5,
  turn: 2.2,

  /**
   * Spadochron. Przez `late` ticków tylko się rozwija, a potem hamuje. `fall` to zwykłe opadanie, a `spiral` opadanie z klawiszem nurkowania.
   * Kto dotknie ziemi szybciej niż `limit`, zostawia w niej dziurę.
   */
  chute: { late: 30, brake: 4.5, fall: 12.5, spiral: 22, side: 12, turn: 2, limit: 24 },

  /** Kopniak: zasięg w bok i w pionie, siła, odrzut, ile ticków kopnięty koziołkuje i co ile da się kopnąć, trafiając i pudłując. */
  kick: { reach: 6, tall: 6, push: 30, back: 8, tumble: 40, again: 150, miss: 45 },
  /** Szarpanie za cudzą linkę: ile ticków trzeba trzymać, ile punktów za to jest, kiedy zrywa się chwyt i po ilu tickach można spróbować znowu. */
  tug: { ticks: 84, points: 2, lost: 8, again: 120 },

  /** Koło na ziemi. Podwaja cały skok. Leży do `off` metrów od środka poligonu. */
  circle: { radius: 11, off: 45 },

  /** Puszki wiszą w powietrzu wężykami. Każda jest dla tego, kto pierwszy przez nią przeleci. */
  cans: { chains: [3, 4], long: 7, top: 820, gap: 66, sway: 19, reach: 4.6, points: 1, gold: 3, goldAt: 300 },

  /**
   * Klucze gęsi: ile ich jest w kolejnych skokach i na jakich wysokościach. Ostatni krąży nad kołem.
   * Klucz widzi spadającego do `sees` metrów nad sobą i leci tam, gdzie ten na niego spadnie. `birds` to gęsi w kluczu, `gap` i `back` ich odstępy, a `reach` to, z jak daleka się czepiają.
   */
  geese: { flocks: [3, 4, 5], top: 770, bottom: 260, over: 165, birds: 9, gap: 3.8, back: 2.8, reach: 3.2, sees: 220, speed: 17, glide: 7, turn: 2, bump: 16 },
  /** Gęś na plecach: ile zostaje z prędkości w bok i w dół, o ile ticków później rozwija się spadochron, co ile zjada punkt i ile trzeba nurkować, żeby ją strząsnąć. */
  goose: { side: 0.6, fall: 0.86, late: 24, eats: 1.4 * TICKS_PER_SECOND, shake: 60 },
  /** Wiatr w kolejnych skokach. Znosi tak samo spadających i wiszących na spadochronie. */
  wind: [0, 5, 8],

  /** Zepsuta grochówka: tyle ticków koziołkuje się na początku każdego skoku. */
  sickTicks: 3 * TICKS_PER_SECOND,
  /** Spadochron z atestem: rozwija się szybciej, ale waży, więc wolniej leci się w bok. */
  rated: { late: 8, side: 0.9 },
} as const;

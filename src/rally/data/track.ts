/** Prosta albo łuk: promień w metrach i kąt w stopniach. */
export type Leg = { readonly straight: number } | { readonly right: number; readonly radius: number } | { readonly left: number; readonly radius: number };

/** Trasa odcinek po odcinku, w metrach i stopniach: prosta ma długość, a zakręt promień środka drogi i kąt. Dwie proste w każdej trasie dobrano tak, żeby pętla się zamknęła. */
export type Course = {
  path: readonly Leg[];
  /** Linia startu: tyle metrów za początkiem pierwszej prostej. */
  start: number;
  /** Połowa szerokości drogi i szerokość pobocza. Za poboczem jest wał albo przepaść. */
  half: number;
  verge: number;
  /** Tu zamiast wału jest przepaść: od którego do którego metra za linią startu i z której strony. -1 to lewa, 1 prawa, a 0 obie. */
  cliffs: readonly (readonly [from: number, to: number, side: -1 | 0 | 1])[];
  /** Wyrwy w drodze: od którego do którego metra nie ma jej wcale. Przed każdą sama staje hopka, a z obu stron musi być przepaść. */
  gaps: readonly (readonly [from: number, to: number])[];
  /** Błoto: na którym metrze za linią startu, jak daleko od środka drogi w prawo i jaki promień. Leży tam, gdzie kusi ścinanie i gdzie wynosi zły poślizg. */
  mud: readonly (readonly [meters: number, side: number, r: number])[];
  /** Hopki w poprzek drogi, na którym metrze za linią startu. */
  ramps: readonly number[];
  /** Punkty naprawy: na którym metrze za linią startu i jak daleko od środka drogi w prawo. Leżą na prostych, przy wale, po tej stronie, którą nikt szybki nie jeździ. */
  pits: readonly (readonly [meters: number, side: number])[];
  /** Stanowiska dział między odcinkami trasy, po kolei dookoła: x i y w metrach od początku pierwszej prostej. */
  posts: readonly (readonly [x: number, y: number])[];
};

/** Poligon: szeroko i prawie wszędzie jest wał. Przepaść czeka na dwóch zakrętach. */
const RANGE: Course = {
  path: [
    { straight: 78 },
    // Długi łuk: jeden poślizg od wejścia do wyjścia.
    { right: 180, radius: 27 },
    { straight: 20 },
    { left: 180, radius: 16 },
    { straight: 26 },
    // Esy: poślizg przerzuca się z boku na bok.
    { right: 62, radius: 21 },
    { left: 62, radius: 21 },
    { straight: 8 },
    { right: 180, radius: 16 },
    { straight: 124.1 },
    { right: 90, radius: 20 },
    { straight: 12 },
    // Trzy zakręty jeden po drugim: w prawo, agrafka w lewo i znów w prawo.
    { right: 90, radius: 17 },
    { left: 180, radius: 15 },
    { right: 90, radius: 22 },
    { straight: 19.3 },
    { right: 90, radius: 20 },
  ],
  start: 34,
  half: 6.6,
  verge: 4,
  cliffs: [[150, 198, 1], [446, 492, -1]],
  gaps: [],
  mud: [
    [66, 7.6, 3.4], [126, -8, 3.4], [172, -7.4, 3], [205, 8, 3.2], [246, 8, 3], [281, -7.6, 3], [322, 7.6, 3], [352, -8, 3.4],
    [420, 3, 2.4], [476, 7.8, 3.2], [512, -8, 3], [545, -7.6, 3], [590, 8, 3], [636, 7.8, 3.2],
  ],
  ramps: [22, 398],
  pits: [[372, 7.4], [668, 7.4]],
  posts: [[12, 28], [74, 27], [122, 124], [66, 113], [14, 113]],
};

/** Żwirownia: droga idzie skarpą dookoła wyrobiska. Kto za szybko wejdzie w agrafkę, ten leci na dno. */
const QUARRY: Course = {
  path: [
    { straight: 104 },
    { right: 90, radius: 34 },
    { straight: 18 },
    { right: 90, radius: 24 },
    { straight: 30 },
    // Dwie agrafki na cyplu: z pierwszej wypada się w prawo, a z drugiej w lewo.
    { left: 150, radius: 15 },
    { straight: 18 },
    { right: 150, radius: 15 },
    { straight: 100 },
    { right: 70, radius: 20 },
    { left: 70, radius: 20 },
    { straight: 14 },
    { right: 180, radius: 17 },
    { straight: 26 },
    { left: 90, radius: 17 },
    { straight: 39.7 },
    { right: 90, radius: 24 },
  ],
  start: 40,
  half: 6.4,
  verge: 4,
  cliffs: [[34, 124, 1], [140, 250, 1], [256, 305, -1], [310, 392, 1], [460, 520, -1], [538, 572, 1]],
  gaps: [],
  mud: [[78, -7.8, 3.2], [160, -7.6, 3], [352, -7.8, 2.8], [416, 7.4, 3], [440, -7.4, 3], [598, 7.4, 3], [628, -7.8, 3.2]],
  ramps: [18, 354],
  pits: [[332, -7], [584, -7]],
  posts: [[-14, -21], [82, 51], [40, 117], [-23, 96]],
};

/** Groble: wąska droga po wodzie i wyrwa, którą trzeba przeskoczyć. */
const CAUSEWAY: Course = {
  path: [
    { straight: 89.9 },
    { left: 45, radius: 24 },
    { right: 45, radius: 24 },
    { straight: 16 },
    { right: 90, radius: 20 },
    { straight: 26 },
    { right: 90, radius: 16 },
    { straight: 30 },
    { left: 180, radius: 15 },
    { straight: 46 },
    { right: 90, radius: 18 },
    { straight: 14 },
    { right: 90, radius: 18 },
    // Rozbieg, wyrwa i od razu esy.
    { straight: 98 },
    { right: 55, radius: 26 },
    { left: 55, radius: 26 },
    { straight: 10 },
    { right: 90, radius: 20 },
    { straight: 24.9 },
    { left: 40, radius: 24 },
    { right: 40, radius: 24 },
    { straight: 8 },
    { right: 90, radius: 22 },
  ],
  start: 40,
  half: 5.8,
  verge: 3.2,
  cliffs: [[100, 142, -1], [142, 212, 0], [212, 306, 1], [346, 384, -1], [384, 478, 0], [478, 505, -1], [505, 528, 1], [572, 628, 0]],
  gaps: [[436, 443]],
  mud: [[66, 6.8, 2.6], [326, -6.8, 2.6], [552, -6.8, 2.6], [650, -6.8, 2.8]],
  ramps: [16],
  pits: [[284, -6.2], [534, -6.2]],
  posts: [[14, 52], [101, 16], [119, 97], [2, 124]],
};

/** Serpentyna: agrafka za agrafką, każda w inną stronę, a na końcu wyrwa. */
const HAIRPINS: Course = {
  path: [
    { straight: 109.5 },
    { right: 165, radius: 15 },
    { straight: 44 },
    { left: 155, radius: 14 },
    { straight: 38 },
    { right: 170, radius: 15 },
    { straight: 46 },
    { left: 180, radius: 14 },
    { straight: 44 },
    { right: 180, radius: 16 },
    { straight: 92 },
    { right: 90, radius: 20 },
    { straight: 72.2 },
    { left: 35, radius: 30 },
    { right: 35, radius: 30 },
    { straight: 20 },
    { right: 90, radius: 18 },
  ],
  start: 40,
  half: 6,
  verge: 3.5,
  cliffs: [[66, 118, -1], [152, 200, 1], [318, 372, 1], [406, 466, -1], [485, 540, 0], [600, 660, -1], [657, 696, 1]],
  gaps: [[509, 516]],
  mud: [[92, 7, 2.6], [256, -7.4, 3], [348, -7, 2.4], [566, -7.4, 3], [724, -7.4, 3]],
  ramps: [20],
  pits: [[292, -6.8], [592, 6.8]],
  posts: [[0, 18], [90, 54], [75, 183], [30, 126]],
};

/** Nad przepaścią pobocze jest wąskie: tyle metrów od krawędzi drogi do krawędzi urwiska. */
export const LEDGE = 1.3;

export const COURSES: readonly Course[] = [RANGE, QUARRY, CAUSEWAY, HAIRPINS];

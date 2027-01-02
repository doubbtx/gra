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
  /** Ile razy dalej niż zwykle sięgają tu działa. Na większej trasie muszą sięgać dalej, żeby nie było kątów, w których nic nie grozi. */
  reach?: number;
  /** Wysokość drogi: na którym metrze za linią startu i ile metrów nad nią. Między punktami droga idzie prosto, a na każdym jest zaokrąglona. Bez tego trasa jest płaska. */
  hills?: readonly (readonly [meters: number, high: number])[];
  /** Trasa bez okrążeń: jedzie się ją raz, a kończy progiem skoczni. `at` to metr progu, a droga wraca dopiero `gap` metrów dalej. Wysokości za progiem też są w `hills`. */
  leap?: { readonly at: number; readonly gap: number };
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
  // Agrafkami pod górę, wyrwa na samym szczycie, a potem długi zjazd.
  hills: [[0, 0], [70, 0], [160, 4], [380, 15], [490, 18.5], [509, 19.5], [516, 18.5], [560, 16], [598, 12], [612, 13.5], [650, 5.4], [700, 4], [780, 0]],
};

/** Zjazd: start na szczycie, meta na dole. Bez okrążeń, coraz szybciej, a na końcu skocznia. */
const DESCENT: Course = {
  path: [
    { straight: 104 },
    { right: 165, radius: 17 },
    { straight: 74 },
    { left: 165, radius: 16 },
    { straight: 40 },
    // Esy nad przepaścią.
    { right: 50, radius: 24 },
    { left: 50, radius: 24 },
    { straight: 22 },
    { right: 180, radius: 16 },
    { straight: 96 },
    { left: 90, radius: 24 },
    // Prosto w dół: tu jest najszybciej.
    { straight: 84 },
    { left: 90, radius: 20 },
    { straight: 46 },
    { right: 180, radius: 17 },
    { straight: 58 },
    { left: 55, radius: 28 },
    { right: 55, radius: 28 },
    { straight: 24 },
    { left: 180, radius: 15 },
    { straight: 112 },
    { right: 180, radius: 16 },
    { straight: 84 },
    { left: 180, radius: 15 },
    { straight: 66 },
    { right: 90, radius: 22 },
    // Rozbieg, próg i dolina.
    { straight: 330 },
  ],
  start: 34,
  half: 6.2,
  verge: 3.6,
  cliffs: [[66, 124, -1], [188, 244, 1], [276, 326, 0], [338, 398, -1], [500, 606, 0], [682, 748, -1], [796, 858, 0], [872, 930, 1], [950, 1014, 0], [1032, 1092, -1], [1168, 1220, 1], [1300, 1332, -1], [1430, 1500, 0]],
  gaps: [[978, 985]],
  mud: [[96, 7.6, 3], [220, -7.6, 3], [366, 7.6, 3], [436, -7.6, 2.8], [716, 7.6, 3], [904, -7.6, 3], [1062, 7.6, 3], [1196, -7.4, 3]],
  ramps: [28],
  pits: [[156, -6.8], [470, 6.8], [1126, 6.8], [1260, -6.8]],
  posts: [[57, 16], [93, 108], [-7, 140], [49, 204], [49, 244], [49, 320], [-27, 368], [45, 476], [38, 556]],
  hills: [[0, 0], [40, -1], [120, -6], [195, -11], [245, -13.5], [340, -20], [395, -23], [490, -29], [515, -31], [540, -36], [554, -34.4], [606, -46], [690, -49], [745, -52], [870, -61], [925, -64], [977, -67], [986, -68.5], [1040, -72], [1090, -75], [1170, -80], [1215, -82.5], [1290, -87], [1330, -90], [1350, -93], [1364, -91.6], [1400, -100], [1424, -105.5], [1448, -107.5], [1452, -115.5], [1530, -140], [1562, -145], [1700, -146]],
  leap: { at: 1446, gap: 6 },
};

/** Nad przepaścią pobocze jest wąskie: tyle metrów od krawędzi drogi do krawędzi urwiska. */
export const LEDGE = 1.3;

export const COURSES: readonly Course[] = [RANGE, QUARRY, CAUSEWAY, HAIRPINS, DESCENT];

/** Ta sama trasa, tylko cała `by` razy większa: szersza droga i dłuższe zakręty. Wyrwy zostają tej samej długości, żeby dało się je przeskoczyć. */
function wider(course: Course, by: number): Course {
  const { leap, hills } = course;
  // Co leży za brzegiem wyrwy, przesuwa się razem z nim.
  const far = (meters: number): number => {
    const over = course.gaps.find(([from, to]) => meters > from && meters <= to);
    return over ? over[0] * by + meters - over[0] : meters * by;
  };
  return {
    path: course.path.map((leg) => ('straight' in leg ? { straight: leg.straight * by } : { ...leg, radius: leg.radius * by })),
    start: course.start * by,
    half: course.half * by,
    verge: course.verge * by,
    cliffs: course.cliffs.map(([from, to, side]) => [from * by, to * by, side] as const),
    gaps: course.gaps.map(([from, to]) => [from * by, far(to)] as const),
    mud: course.mud.map(([meters, side, r]) => [meters * by, side * by, r * by] as const),
    ramps: course.ramps.map((meters) => meters * by),
    pits: course.pits.map(([meters, side]) => [meters * by, side * by] as const),
    posts: course.posts.map(([x, y]) => [x * by, y * by] as const),
    reach: (course.reach ?? 1) * by,
    ...(hills ? { hills: hills.map(([meters, high]) => [far(meters), high * by] as const) } : {}),
    ...(leap ? { leap: { at: leap.at * by, gap: leap.gap } } : {}),
  };
}

/** Od tylu osób jedzie się po większej trasie. */
export const CROWD = 9;
/** Stan pamięta numer z tej listy. Druga połowa to te same trasy dla dużej grupy, więc wygląd i nazwę daje numer bez reszty z liczby tras. */
export const ALL: readonly Course[] = [
  ...COURSES,
  ...COURSES.map((course) => wider(course, 1.25)),
];
export const placeOf = (course: number): number => course % COURSES.length;

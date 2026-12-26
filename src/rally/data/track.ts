/** Trasa poligonu odcinek po odcinku, w metrach i stopniach: prosta ma długość, a zakręt promień środka drogi i kąt. Dwie długie proste dobrano tak, żeby pętla się zamknęła. */
export const COURSE = {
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
  /** Linia startu: tyle metrów za początkiem pierwszej prostej. */
  start: 34,
  /** Połowa szerokości drogi i szerokość pobocza. Za poboczem jest wał. */
  half: 6.6,
  verge: 4,
  /** Błoto: na którym metrze za linią startu, jak daleko od środka drogi w prawo i jaki promień. Leży tam, gdzie kusi ścinanie i gdzie wynosi zły poślizg. */
  mud: [
    [66, 7.6, 3.4], [126, -8, 3.4], [172, -7.4, 3], [205, 8, 3.2], [246, 8, 3], [281, -7.6, 3], [322, 7.6, 3], [352, -8, 3.4],
    [420, 3, 2.4], [476, 7.8, 3.2], [512, -8, 3], [545, -7.6, 3], [590, 8, 3], [636, 7.8, 3.2],
  ],
  /** Hopki w poprzek drogi, na którym metrze za linią startu. */
  ramps: [22, 398],
  /** Punkty naprawy: na którym metrze za linią startu i jak daleko od środka drogi w prawo. Leżą na prostych, po tej stronie, którą nikt szybki nie jeździ. */
  pits: [[372, 7.4], [668, 7.4]],
  /** Stanowiska dział między odcinkami trasy, po kolei dookoła: x i y w metrach od początku pierwszej prostej. */
  posts: [[12, 28], [74, 27], [122, 124], [66, 113], [14, 113]],
} as const;

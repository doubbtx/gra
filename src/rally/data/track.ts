/** Trasa poligonu z lotu ptaka, w metrach. Między punktami prowadzi ją gładka krzywa, a jazda idzie w kolejności listy. */
export const COURSE = {
  points: [
    [-62, 67], [-18, 64], [32, 62], [74, 54], [92, 26], [80, -4], [50, -12], [24, 6], [-4, 22], [-33, 15], [-41, -13],
    [-14, -31], [22, -36], [44, -56], [26, -80], [-24, -80], [-68, -66], [-90, -36], [-74, -8], [-78, 20], [-100, 38], [-104, 58], [-88, 70],
  ],
  /** Linia startu: tyle metrów za pierwszym punktem. */
  start: 40,
  /** Połowa szerokości drogi i szerokość pobocza. Za poboczem jest wał. */
  half: 5.6,
  verge: 5,
  /** Błoto: gdzie na okrążeniu (część całości), jak daleko od środka drogi w prawo i jaki promień. */
  mud: [
    [0.135, -7, 4], [0.225, 7.5, 4.2], [0.31, 2.6, 2.6], [0.395, -7, 4], [0.445, 7, 3.6], [0.53, -2.4, 2.6],
    [0.6, -7.4, 4.4], [0.72, 7.2, 4], [0.79, 2.2, 2.7], [0.86, -7, 3.8], [0.93, 7.4, 3.8],
  ],
  /** Hopki w poprzek drogi. */
  ramps: [0.085, 0.49, 0.665],
} as const;

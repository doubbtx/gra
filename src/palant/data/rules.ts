/** Palant: wszyscy stoją w kole i odbijają do siebie granaty. Czas jest w tickach, a tych jest 60 na sekundę. */
export const RULES = {
  minPlayers: 3,
  maxPlayers: 16,
  /** W dużej grupie po dwa, bo przy trzech partia ciągnęłaby się cztery minuty. */
  lives: 3,
  crowded: { from: 10, lives: 2 },
  ready: 170,
  time: 130 * 60,
  /** Tyle trwa radość, zanim pokażą się wyniki. */
  end: 110,
  swing: {
    /** O tyle ticków wolno się pomylić: w punkt, zwyczajnie i czubkiem kija. */
    perfect: 2,
    good: 5,
    weak: 8,
    /** Blokada po trafieniu i po machnięciu w powietrze. */
    again: 9,
    whiff: 26,
    /** Wcześniej niż tyle przed granatem machnięcie jeszcze niczego nie przesądza. */
    care: 34,
  },
  /** Ile ticków leci granat i razy ile zmienia to każde odbicie. */
  fly: { first: 78, later: 40, by: 100 * 60, min: 28, crowd: 48, perfect: 0.84, good: 0.91, weak: 1.14, tapped: 0.82, tap: 36 },
  /** Dwa granaty nie dolecą do tej samej osoby w krótszym odstępie. */
  gap: 32,
  /** Leży i wstaje. Nowy granat dolatuje najwcześniej `rise` później. */
  down: 84,
  rise: 30,
  serve: 48,
  balls: { each: 3.5, most: 0.6, more: [60 * 60, 80 * 60, 95 * 60, 105 * 60, 115 * 60] },
  /** Kto odpadł, dorzuca granaty zza worków. */
  crowd: { first: 150, every: 400, each: 5 },
  /** Długi kij ze sklepu: można nim trafić o tyle ticków wcześniej, ale po pudle blokada trwa o tyle dłużej. */
  gear: { reach: 1, slow: 14 },
} as const;

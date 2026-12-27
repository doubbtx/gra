/** Z czego co jest zrobione. Od tego zależy, ile zasłania na prześwietleniu: metal prawie wszystko, reszta tylko przyciemnia. */
export type Stuff = 'metal' | 'glass' | 'soft';
export type ThingKey = 'booze' | 'pan' | 'helmet' | 'iron' | 'trumpet' | 'clock' | 'pin' | 'syrup' | 'thermos' | 'doll' | 'duck' | 'sausage' | 'slippers' | 'book' | 'pickles' | 'carp' | 'seat';

export type Thing = {
  key: ThingKey;
  name: string;
  stuff: Stuff;
  /** Kształt z grubsza, w centymetrach od środka: koła [x, y, promień]. Długie rzeczy leżą wzdłuż osi x. */
  dots: readonly (readonly [x: number, y: number, r: number])[];
  /** Jak bardzo przypomina na prześwietleniu butelkę, od 0 do 1. */
  like: number;
};

/** Numer na liście to numer rzeczy w stanie. Pierwszy jest bimber. */
export const THINGS: readonly Thing[] = [
  { key: 'booze', name: 'Bimber', stuff: 'glass', like: 1, dots: [[-10, 0, 4.5], [-5, 0, 4.5], [0, 0, 4.5], [5, 0, 3.4], [11, 0, 2]] },
  { key: 'pan', name: 'Patelnia', stuff: 'metal', like: 0, dots: [[-7, 0, 11.5], [8, 0, 2], [13, 0, 2], [17, 0, 2]] },
  { key: 'helmet', name: 'Hełm', stuff: 'metal', like: 0, dots: [[0, 0, 12.5]] },
  { key: 'iron', name: 'Żelazko', stuff: 'metal', like: 0, dots: [[-7, 0, 5.5], [-1, 0, 5.5], [5, 0, 4.2], [9, 0, 2]] },
  { key: 'trumpet', name: 'Trąbka', stuff: 'metal', like: 0.15, dots: [[13, 0, 5.5], [6, 0, 3.6], [0, 0, 3.6], [-6, 0, 3.6], [-13, 0, 1.6]] },
  { key: 'clock', name: 'Budzik', stuff: 'metal', like: 0, dots: [[0, 0, 7]] },
  { key: 'pin', name: 'Kręgiel', stuff: 'soft', like: 0.85, dots: [[-10, 0, 3.6], [-5, 0, 5], [1, 0, 4], [6, 0, 2.2], [11, 0, 3]] },
  { key: 'syrup', name: 'Syrop na kaszel', stuff: 'glass', like: 0.8, dots: [[-6, 0, 4.2], [-1, 0, 4.2], [4, 0, 3], [8, 0, 2.2]] },
  { key: 'thermos', name: 'Termos', stuff: 'metal', like: 0.25, dots: [[-10, 0, 4.3], [-4, 0, 4.3], [2, 0, 4.3], [8, 0, 4], [12, 0, 3]] },
  { key: 'doll', name: 'Matrioszka', stuff: 'soft', like: 0.6, dots: [[-7, 0, 5.8], [-1, 0, 6.2], [6, 0, 4.6]] },
  { key: 'duck', name: 'Gumowa kaczka', stuff: 'soft', like: 0, dots: [[-2, 1, 7], [5, -4, 4.6]] },
  { key: 'sausage', name: 'Kiełbasa', stuff: 'soft', like: 0.1, dots: [[-13, 3, 2.6], [-7, 0, 2.6], [0, -1.4, 2.6], [7, 0, 2.6], [13, 3, 2.6]] },
  { key: 'slippers', name: 'Kapcie', stuff: 'soft', like: 0, dots: [[-8, -5, 4], [0, -5, 4], [8, -5, 4.4], [-8, 5, 4], [0, 5, 4], [8, 5, 4.4]] },
  { key: 'book', name: 'Regulamin', stuff: 'soft', like: 0, dots: [[-7, -4, 5], [0, -4, 5], [7, -4, 5], [-7, 4, 5], [0, 4, 5], [7, 4, 5]] },
  { key: 'pickles', name: 'Ogórki', stuff: 'glass', like: 0.35, dots: [[-4, 0, 5.6], [1, 0, 5.6], [6, 0, 4.8]] },
  { key: 'carp', name: 'Karp', stuff: 'soft', like: 0.1, dots: [[-15, 0, 4], [-8, 0, 4], [0, 0, 6.6], [7, 0, 6.2], [13, 0, 3.6]] },
  { key: 'seat', name: 'Deska klozetowa', stuff: 'soft', like: 0, dots: [[-13, 0, 3.4], [-8, -9, 3.4], [0, -11, 3.4], [8, -9, 3.4], [13, 0, 3.4], [8, 9, 3.4], [0, 11, 3.4], [-8, 9, 3.4]] },
];
export const BOOZE = 0;

const numbers = (...keys: ThingKey[]) => keys.map((key) => THINGS.findIndex((t) => t.key === key));
/** Na stosie co rundę leży po kilka rzeczy z każdej grupy: duży metal, mały metal, coś podobnego do butelki i cała reszta. */
export const HEAP: readonly { from: readonly number[]; take: number }[] = [
  { from: numbers('pan', 'helmet'), take: 1 },
  { from: numbers('iron', 'trumpet', 'clock'), take: 1 },
  { from: numbers('pin', 'syrup', 'thermos', 'doll'), take: 2 },
  { from: numbers('duck', 'sausage', 'slippers', 'book', 'pickles', 'carp', 'seat'), take: 4 },
];

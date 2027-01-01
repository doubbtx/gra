/** Cztery miejsca na części, zawsze w tej kolejności. */
export const CHASSIS = 0;
export const FRONT = 1;
export const ROOF = 2;
export const REAR = 3;
export const SLOTS = ['Podwozie', 'Przód', 'Dach', 'Tył'] as const;
/** Czym się tego używa. Podwozie działa samo. */
export const KEYS = ['', 'Prawy przycisk', 'Lewy przycisk', 'Spacja'] as const;

export const JEEP = 0;
export const TRUCK = 1;
export const TRACKS = 2;
export const HOVER = 3;

export const SAW = 0;
export const SPIKES = 1;
export const WEDGE = 2;
export const FLAME = 3;
export const PROD = 4;

export const CANNON = 0;
export const GUN = 1;
export const WATER = 2;
export const MAGNET = 3;
export const HARPOON = 4;

export const OIL = 0;
export const ROCKET = 1;
export const MINES = 2;
export const SMOKE = 3;
export const PLATE = 4;

export type Part = {
  key: string;
  name: string;
  /** Co robi, w jednym zdaniu. */
  how: string;
  /** Ile waży. Dla podwozia to masa całego auta bez części. */
  mass: number;
  /** Działa samo, bez klawisza i bez prądu. */
  passive?: boolean;
};

export const PARTS: readonly (readonly Part[])[] = [
  [
    { key: 'jeep', name: 'Łazik', how: 'Szybki i zwrotny, ale łatwo go zepchnąć i przewrócić.', mass: 1 },
    { key: 'truck', name: 'Ciężarówka', how: 'Dużo wytrzyma i każdego zepchnie, tylko wolno się zbiera.', mass: 2 },
    { key: 'tracks', name: 'Gąsienice', how: 'Skręca w miejscu i nie ślizga się nawet na oleju.', mass: 1.6 },
    { key: 'hover', name: 'Poduszkowiec', how: 'Nie czuje oleju, ognia ani min. W zakrętach strasznie zarzuca.', mass: 0.8 },
  ],
  [
    { key: 'saw', name: 'Piła', how: 'Tnie wszystko, czego dotkniesz przodem.', mass: 0.15 },
    { key: 'spikes', name: 'Kolce', how: 'Taranujesz trzy razy mocniej, a sam prawie nic nie czujesz.', mass: 0.1, passive: true },
    { key: 'wedge', name: 'Klin', how: 'Rozpędź się i wjedź komuś pod koła, a wyląduje na dachu.', mass: 0.25, passive: true },
    { key: 'flame', name: 'Miotacz ognia', how: 'Podpala auta i olej na osiem metrów przed maską.', mass: 0.12 },
    { key: 'prod', name: 'Paralizator', how: 'Gasi silnik i zabiera prąd. Mokrego kopie dwa razy mocniej.', mass: 0.1 },
  ],
  [
    { key: 'cannon', name: 'Działo', how: 'Jeden pocisk, duża dziura. Odrzut popycha Cię w drugą stronę.', mass: 0.3 },
    { key: 'gun', name: 'Karabin', how: 'Długie serie na całe złomowisko. Żre prąd.', mass: 0.12 },
    { key: 'water', name: 'Armatka wodna', how: 'Spycha, moczy i gasi każdy ogień.', mass: 0.22 },
    { key: 'magnet', name: 'Magnes', how: 'Przyciąga auto i obrywa z niego części.', mass: 0.28 },
    { key: 'harpoon', name: 'Harpun', how: 'Trafisz i ciągniesz na linie prosto pod swój przód.', mass: 0.15 },
  ],
  [
    { key: 'oil', name: 'Olej', how: 'Kałuża, na której każdy traci przyczepność. Dobrze się pali.', mass: 0.1 },
    { key: 'rocket', name: 'Rakieta', how: 'Kopniak do przodu. Kto siedzi Ci na ogonie, ten się pali.', mass: 0.15 },
    { key: 'mines', name: 'Miny', how: 'Zostawiasz za sobą. Widać je, ale w tłoku nikt nie patrzy pod koła.', mass: 0.1 },
    { key: 'smoke', name: 'Zasłona dymna', how: 'Chmura, w której nikt nie wyceluje. Zrywa linę i magnes.', mass: 0.05 },
    { key: 'plate', name: 'Pancerz', how: 'Trafienia w tył bolą o połowę mniej, ale sporo waży.', mass: 0.5, passive: true },
  ],
];

/** Połączenia wynikają z tego, co części robią. Nazwa pokazuje się, gdy ktoś złoży obie. */
export type Combo = { name: string; how: string; parts: readonly (readonly [slot: number, part: number])[] };
export const COMBOS: readonly Combo[] = [
  { name: 'Płonąca kałuża', how: 'Rozlej olej, zawróć i podpal.', parts: [[REAR, OIL], [FRONT, FLAME]] },
  { name: 'Suszarka w wannie', how: 'Najpierw zmocz, potem kopnij prądem.', parts: [[ROOF, WATER], [FRONT, PROD]] },
  { name: 'Tartak', how: 'Przyciągnij magnesem i trzymaj na pile.', parts: [[ROOF, MAGNET], [FRONT, SAW]] },
  { name: 'Katapulta', how: 'Rakieta, rozpęd i klin pod koła.', parts: [[REAR, ROCKET], [FRONT, WEDGE]] },
  { name: 'Odrzutowiec', how: 'Strzelaj za siebie, a odrzut Cię rozpędzi.', parts: [[ROOF, CANNON], [CHASSIS, JEEP]] },
  { name: 'Szaszłyk', how: 'Złap na linę i nabij na kolce.', parts: [[ROOF, HARPOON], [FRONT, SPIKES]] },
];
export const combosOf = (car: readonly number[]): Combo[] => COMBOS.filter(({ parts }) => parts.every(([slot, part]) => car[slot] === part));

/** Sześć miejsc na części. Numer miejsca to indeks w `car`, `parts` i `offer`, a na ekranie idą w kolejności `ORDER`. */
export const CHASSIS = 0;
export const FRONT = 1;
export const ROOF = 2;
export const REAR = 3;
export const ENGINE = 4;
export const SIDES = 5;
export const ORDER = [CHASSIS, ENGINE, FRONT, SIDES, ROOF, REAR] as const;
export const SLOTS = ['Podwozie', 'Przód', 'Dach', 'Tył', 'Silnik', 'Boki'] as const;
/** Czym się tego używa. Podwozie, silnik i boki działają same. */
export const KEYS = ['', 'Prawy przycisk', 'Lewy przycisk', 'Spacja', '', ''] as const;

export const JEEP = 0;
export const TRUCK = 1;
export const TRACKS = 2;
export const HOVER = 3;
export const BIKE = 4;
export const TRACTOR = 5;
export const ROLLER = 6;

export const SAW = 0;
export const SPIKES = 1;
export const WEDGE = 2;
export const FLAME = 3;
export const PROD = 4;
export const DRILL = 5;
export const FIST = 6;
export const CLAWS = 7;

export const CANNON = 0;
export const GUN = 1;
export const WATER = 2;
export const MAGNET = 3;
export const HARPOON = 4;
export const MORTAR = 5;
export const COIL = 6;
export const SOUP = 7;

export const OIL = 0;
export const ROCKET = 1;
export const MINES = 2;
export const SMOKE = 3;
export const PLATE = 4;
export const SPRING = 5;
export const BALL = 6;
export const TOOLS = 7;

export const DIESEL = 0;
export const RACE = 1;
export const ELECTRIC = 2;
export const BATTERY = 3;
export const MOONSHINE = 4;

export const SHEETS = 0;
export const BLADES = 1;
export const TYRES = 2;
export const RUBBER = 3;
export const BASKET = 4;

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
    { key: 'bike', name: 'Motocykl z koszem', how: 'Nikt go nie dogoni, ale wystarczy porządnie trafić.', mass: 0.7 },
    { key: 'tractor', name: 'Traktor', how: 'Co złapie liną albo magnesem, to zaciągnie, dokąd chce.', mass: 1.8 },
    { key: 'roller', name: 'Walec', how: 'Powolny, ale kogo dotknie przodem, tego rozjeżdża na płasko.', mass: 2.3 },
  ],
  [
    { key: 'saw', name: 'Piła', how: 'Tnie wszystko, czego dotkniesz przodem.', mass: 0.15 },
    { key: 'spikes', name: 'Kolce', how: 'Taranujesz trzy razy mocniej, a sam prawie nic nie czujesz.', mass: 0.1, passive: true },
    { key: 'wedge', name: 'Klin', how: 'Rozpędź się i wjedź komuś pod koła, a wyląduje na dachu.', mass: 0.25, passive: true },
    { key: 'flame', name: 'Miotacz ognia', how: 'Podpala auta i olej na osiem metrów przed maską.', mass: 0.12 },
    { key: 'prod', name: 'Paralizator', how: 'Gasi silnik i zabiera prąd. Mokrego kopie dwa razy mocniej.', mass: 0.1 },
    { key: 'drill', name: 'Wiertło', how: 'Im dłużej trzymasz, tym głębiej wchodzi. Gruba blacha z przodu nie pomaga.', mass: 0.25 },
    { key: 'fist', name: 'Pięść na sprężynie', how: 'Wysyła każdego na drugi koniec placu. Najlepiej prosto pod maszynę.', mass: 0.2 },
    { key: 'claws', name: 'Szczypce', how: 'Złap, trzymaj i zawieź tam, gdzie będzie bolało.', mass: 0.25 },
  ],
  [
    { key: 'cannon', name: 'Działo', how: 'Jeden pocisk, duża dziura. Odrzut popycha Cię w drugą stronę.', mass: 0.3 },
    { key: 'gun', name: 'Karabin', how: 'Długie serie na całe złomowisko. Żre prąd.', mass: 0.12 },
    { key: 'water', name: 'Armatka wodna', how: 'Spycha, moczy i gasi każdy ogień.', mass: 0.22 },
    { key: 'magnet', name: 'Magnes', how: 'Przyciąga auto i obrywa z niego części.', mass: 0.28 },
    { key: 'harpoon', name: 'Harpun', how: 'Trafisz i ciągniesz na linie prosto pod swój przód.', mass: 0.15 },
    { key: 'mortar', name: 'Moździerz', how: 'Sam namierza i strzela w niebo, także zza sterty. Cel widzi cień.', mass: 0.3 },
    { key: 'coil', name: 'Cewka', how: 'Piorun, który skacze z auta na auto. Im większy tłok, tym lepiej.', mass: 0.2 },
    { key: 'soup', name: 'Kocioł z grochówką', how: 'Trafiony ma całą szybę w grochu i nic nie widzi.', mass: 0.25 },
  ],
  [
    { key: 'oil', name: 'Olej', how: 'Kałuża, na której każdy traci przyczepność. Dobrze się pali.', mass: 0.1 },
    { key: 'rocket', name: 'Rakieta', how: 'Kopniak do przodu. Kto siedzi Ci na ogonie, ten się pali.', mass: 0.15 },
    { key: 'mines', name: 'Miny', how: 'Zostawiasz za sobą. Widać je, ale w tłoku nikt nie patrzy pod koła.', mass: 0.1 },
    { key: 'smoke', name: 'Zasłona dymna', how: 'Chmura, w której nikt nie wyceluje. Zrywa linę i magnes.', mass: 0.05 },
    { key: 'plate', name: 'Pancerz', how: 'Trafienia w tył bolą o połowę mniej, ale sporo waży.', mass: 0.5, passive: true },
    { key: 'spring', name: 'Sprężyna', how: 'Skok nad stertą, liną i miną. Im cięższe auto, tym gorzej dla tego na dole.', mass: 0.15 },
    { key: 'ball', name: 'Kula na łańcuchu', how: 'Wlecze się za Tobą. Ostro skręć, a kogoś zmiecie.', mass: 0.4, passive: true },
    { key: 'tools', name: 'Narzędzia', how: 'Łata blachę i przykręca z powrotem to, co odpadło.', mass: 0.1 },
  ],
  [
    { key: 'diesel', name: 'Diesel', how: 'Nie czuje ciężaru części i mocniej pcha przy zderzeniu.', mass: 0.3, passive: true },
    { key: 'race', name: 'Wyścigowy', how: 'Dużo szybszy, ale całe auto jest od niego kruchsze.', mass: 0.1, passive: true },
    { key: 'electric', name: 'Elektryczny', how: 'Prąd wraca o połowę szybciej. Mokry ledwo jedzie.', mass: 0.15, passive: true },
    { key: 'battery', name: 'Akumulator', how: 'Dwa razy większy zapas prądu, pełny na start bitwy.', mass: 0.3, passive: true },
    { key: 'moonshine', name: 'Na bimber', how: 'Im bardziej rozbity, tym szybszy. Od ognia płonie jak pochodnia.', mass: 0.1, passive: true },
  ],
  [
    { key: 'sheets', name: 'Blachy', how: 'Trafienia w bok bolą dużo mniej.', mass: 0.35, passive: true },
    { key: 'blades', name: 'Kosy na kołach', how: 'Tną każdego, obok kogo przejedziesz. Im szybciej, tym mocniej.', mass: 0.15, passive: true },
    { key: 'tyres', name: 'Opony', how: 'Odbijasz się od wszystkiego jak piłka i prawie tego nie czujesz.', mass: 0.15, passive: true },
    { key: 'rubber', name: 'Guma i gaśnica', how: 'Ogień i prąd robią Ci o połowę mniej.', mass: 0.1, passive: true },
    { key: 'basket', name: 'Kosz na złom', how: 'Zbiera to, co odłupiesz innym, i łata tym Twoją blachę.', mass: 0.15, passive: true },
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
  { name: 'Kulig', how: 'Złap na linę i powoź go po maszynach.', parts: [[CHASSIS, TRACTOR], [ROOF, HARPOON]] },
  { name: 'Karuzela', how: 'Kręć się w miejscu, a kula zrobi resztę.', parts: [[CHASSIS, TRACKS], [REAR, BALL]] },
  { name: 'Elektrownia', how: 'Piorun za piorunem, prądu nie zabraknie.', parts: [[ENGINE, ELECTRIC], [ROOF, COIL]] },
  { name: 'Naleśnik', how: 'Przewróć klinem i rozjedź walcem.', parts: [[CHASSIS, ROLLER], [FRONT, WEDGE]] },
  { name: 'Zaćmienie', how: 'Zalej mu szybę, a potem zostaw minę.', parts: [[ROOF, SOUP], [REAR, MINES]] },
  { name: 'Kosiarka', how: 'Przejeżdżaj obok na pełnym gazie.', parts: [[ENGINE, RACE], [SIDES, BLADES]] },
  { name: 'Złomiarz', how: 'Tnij piłą, a wióry wracają do Ciebie.', parts: [[FRONT, SAW], [SIDES, BASKET]] },
  { name: 'Fortepian', how: 'Dwie tony z nieba prosto na dach.', parts: [[CHASSIS, TRUCK], [REAR, SPRING]] },
  { name: 'Dentysta', how: 'Przytrzymaj magnesem i wierć.', parts: [[ROOF, MAGNET], [FRONT, DRILL]] },
  { name: 'Długa seria', how: 'Trzymaj spust, aż zabraknie komuś blachy.', parts: [[ROOF, GUN], [ENGINE, BATTERY]] },
  { name: 'Flipper', how: 'Wybij pięścią, odbij się oponami.', parts: [[FRONT, FIST], [SIDES, TYRES]] },
];
export const combosOf = (car: readonly number[]): Combo[] => COMBOS.filter(({ parts }) => parts.every(([slot, part]) => car[slot] === part));

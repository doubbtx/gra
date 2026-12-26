/** Czym celuje i strzela pojazd: karabinek, wyciąg, rakieta, chochla z grochówką, działo na kartofle albo armata. */
export type Gadget = 'gun' | 'hook' | 'rocket' | 'soup' | 'potato' | 'cannon';
export type VehicleKey = 'jeep' | 'tow' | 'launcher' | 'bike' | 'kitchen' | 'tank';

/** Jak pojazd zachowuje się w poślizgu. */
export type Slide = {
  /** Jak ciasno idzie bokiem, w metrach na sekundę do kwadratu. */
  hold: number;
  /** Jak szybko dokręcanie pogłębia poślizg, w radianach na sekundę. Kontra działa mocniej. */
  swing: number;
  /** Do jakiego kąta (sinus) poślizg ustawia się sam, gdy kierownica jest puszczona, i jak mocno go tam ciągnie. */
  rest: number;
  settle: number;
  /** Sinus kąta, przy którym pojazd się obraca. */
  limit: number;
  /** Ile prędkości zdziera jazda bokiem. */
  scrub: number;
  /** Jak szybko zbiera się dopalenie i ile daje. */
  fill: number;
  power: number;
};

export type Vehicle = {
  key: VehicleKey;
  /** Prędkość na drodze i przyspieszenie. */
  top: number;
  accel: number;
  /** Najszybszy skręt bez poślizgu, w radianach na sekundę. */
  turn: number;
  /** Jak szybko gaśnie ślizganie się w bok, gdy koła trzymają. */
  grip: number;
  slide: Slide;
  /** Kto cięższy, ten przepycha. */
  mass: number;
  radius: number;
  /** Jaka część prędkości zostaje na poboczu i w błocie. */
  verge: number;
  mud: number;
  gadget: Gadget;
  /** Sekundy ładowania sprzętu u prowadzącego. */
  reload: number;
  /** Ile razy dłużej kręci się po trafieniu. */
  fragile?: number;
  /** Kule i kartofle się odbijają, a na dopaleniu pojazd taranuje. */
  armour?: true;
};

export const VEHICLES: readonly Vehicle[] = [
  // Wyważony: robi, co mu się każe.
  { key: 'jeep', top: 22.35, accel: 12, turn: 2.55, grip: 6, slide: { hold: 27, swing: 1.1, rest: 0.5, settle: 2.2, limit: 0.9, scrub: 7, fill: 1, power: 1 }, mass: 1, radius: 1.5, verge: 0.68, mud: 0.55, gadget: 'gun', reload: 12 },
  // Ciężki tył: powoli wchodzi w poślizg, ale dopala najdłużej.
  { key: 'tow', top: 21.8, accel: 12.5, turn: 2.5, grip: 6, slide: { hold: 27.5, swing: 0.95, rest: 0.5, settle: 1.9, limit: 0.92, scrub: 6.5, fill: 0.9, power: 1.25 }, mass: 1.8, radius: 1.6, verge: 0.7, mud: 0.6, gadget: 'hook', reload: 7 },
  // Trzy osie: szeroki, spokojny łuk, z którego trudno wypaść.
  { key: 'launcher', top: 22.2, accel: 11, turn: 2.45, grip: 6, slide: { hold: 28.5, swing: 0.95, rest: 0.42, settle: 2.4, limit: 0.94, scrub: 6, fill: 1, power: 1 }, mass: 1.6, radius: 1.6, verge: 0.62, mud: 0.5, gadget: 'rocket', reload: 14 },
  // Nerwowy: kąt zmienia najszybciej, bokiem idzie najszerzej, a chwila nieuwagi i leży.
  { key: 'bike', top: 24, accel: 13, turn: 2.6, grip: 5.5, slide: { hold: 22.7, swing: 1.35, rest: 0.52, settle: 2, limit: 0.86, scrub: 9, fill: 1, power: 0.8 }, mass: 0.5, radius: 1.15, verge: 0.55, mud: 0.42, gadget: 'potato', reload: 5.5, fragile: 1.3 },
  // Kocioł chlupie, więc tył ustawia się najgłębiej, blisko bączka. Za to szybko zbiera.
  { key: 'kitchen', top: 22.6, accel: 12.5, turn: 2.6, grip: 6, slide: { hold: 28.5, swing: 1.1, rest: 0.6, settle: 1.9, limit: 0.9, scrub: 7, fill: 1.25, power: 1 }, mass: 1.3, radius: 1.5, verge: 0.62, mud: 0.5, gadget: 'soup', reload: 11 },
  // Gąsienice: w poślizgu skręca najciaśniej i nie da się obrócić, ale jest najwolniejszy.
  { key: 'tank', top: 19.8, accel: 10, turn: 2.35, grip: 8, slide: { hold: 29.5, swing: 1.35, rest: 0.5, settle: 2.6, limit: 0.985, scrub: 7.5, fill: 1, power: 1.1 }, mass: 3.5, radius: 1.75, verge: 0.97, mud: 0.95, gadget: 'cannon', reload: 15, armour: true },
];

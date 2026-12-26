/** Co robi przycisk: karabinek, wyciąg, rakieta, grochówka na drogę, taran albo sam klakson. */
export type Gadget = 'gun' | 'hook' | 'rocket' | 'soup' | 'ram' | 'horn';
export type VehicleKey = 'jeep' | 'tow' | 'launcher' | 'bike' | 'kitchen' | 'tank';

export type Vehicle = {
  key: VehicleKey;
  /** Prędkość na drodze i przyspieszenie. */
  top: number;
  accel: number;
  /** Najszybszy skręt w radianach na sekundę. */
  turn: number;
  /** Jak szybko gaśnie ślizganie się w bok. */
  grip: number;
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
  /** Kule się odbijają. */
  armour?: true;
};

export const VEHICLES: readonly Vehicle[] = [
  { key: 'jeep', top: 22, accel: 12, turn: 2.55, grip: 6, mass: 1, radius: 1.5, verge: 0.68, mud: 0.55, gadget: 'gun', reload: 8 },
  { key: 'tow', top: 22.2, accel: 12.5, turn: 2.5, grip: 6, mass: 1.8, radius: 1.6, verge: 0.7, mud: 0.6, gadget: 'hook', reload: 8 },
  { key: 'launcher', top: 22, accel: 11, turn: 2.45, grip: 6, mass: 1.6, radius: 1.6, verge: 0.62, mud: 0.5, gadget: 'rocket', reload: 13 },
  { key: 'bike', top: 24, accel: 13, turn: 2.5, grip: 5.5, mass: 0.5, radius: 1.15, verge: 0.55, mud: 0.42, gadget: 'horn', reload: 1, fragile: 1.3 },
  { key: 'kitchen', top: 21.8, accel: 12.5, turn: 2.6, grip: 6, mass: 1.3, radius: 1.5, verge: 0.62, mud: 0.5, gadget: 'soup', reload: 7 },
  { key: 'tank', top: 19.8, accel: 9, turn: 2.35, grip: 8, mass: 3.5, radius: 1.75, verge: 0.97, mud: 0.95, gadget: 'ram', reload: 10, armour: true },
];

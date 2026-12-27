/** Czym celuje i strzela pojazd: karabinek, wyciąg, rakieta, chochla z grochówką, działo na kartofle albo armata. */
export type Gadget = 'gun' | 'hook' | 'rocket' | 'soup' | 'potato' | 'cannon';
export type VehicleKey = 'jeep' | 'tow' | 'launcher' | 'bike' | 'kitchen' | 'tank';

/** Jak pojazd trzyma się drogi. */
export type Handling = {
  /** Przyczepność wszystkich opon, w metrach na sekundę do kwadratu. */
  grip: number;
  /** O ile lepiej trzyma tył niż przód. Poniżej 1 tył ucieka sam. */
  tail: number;
  /** Jak bardzo gaz zrywa tylne koła. */
  power: number;
  /** Jak głęboko, w radianach, idzie bokiem na gazie z puszczoną kierownicą. */
  rest: number;
  /** Jak daleko skręcają przednie koła. Gdy zabraknie ich do kontry, pojazd się obraca. */
  lock: number;
  /** Jak ciężko go obrócić: 1 to zwykły pojazd. */
  heavy: number;
  /** Tyle razy więcej płacą za drift tym, kim trudniej. */
  style: number;
};

export type Vehicle = {
  key: VehicleKey;
  /** Prędkość na drodze i przyspieszenie. */
  top: number;
  accel: number;
  handling: Handling;
  /** Kto cięższy, ten przepycha. */
  mass: number;
  /** Ile znosi, zanim się rozleci. 1 to zwykły pojazd. */
  tough: number;
  radius: number;
  /** Jaka część prędkości zostaje na poboczu i w błocie. */
  verge: number;
  mud: number;
  gadget: Gadget;
  /** Sekundy ładowania sprzętu u prowadzącego. */
  reload: number;
  /** Ile razy mocniej szarpie go trafienie. */
  fragile?: number;
  /** Kule i kartofle się odbijają, a z rozpędu pojazd taranuje. */
  armour?: true;
  /** Do urwania ma tylko lewą i prawą stronę: czołg gąsienice, a motocykl przednie koło i koło kosza. */
  sides?: true;
};

export const VEHICLES: readonly Vehicle[] = [
  // Wyważony: robi, co mu się każe.
  { key: 'jeep', top: 22.4, accel: 13, handling: { grip: 21.0, tail: 1.09, power: 0.8, rest: 0.5, lock: 0.95, heavy: 1, style: 1.29 }, mass: 1, tough: 1.1, radius: 1.5, verge: 0.68, mud: 0.55, gadget: 'gun', reload: 15 },
  // Ciężki tył: długo się zbiera, a potem idzie jak wahadło.
  { key: 'tow', top: 21.8, accel: 14, handling: { grip: 21.0, tail: 1.07, power: 0.84, rest: 0.52, lock: 1, heavy: 1.2, style: 1.3 }, mass: 1.8, tough: 1.2, radius: 1.6, verge: 0.7, mud: 0.6, gadget: 'hook', reload: 9.5 },
  // Trzy osie: trzyma się drogi i trudno go obrócić, więc i bokiem idzie płycej.
  { key: 'launcher', top: 22.2, accel: 13, handling: { grip: 21.7, tail: 1.12, power: 0.8, rest: 0.48, lock: 1.05, heavy: 1.2, style: 1.72 }, mass: 1.6, tough: 1.1, radius: 1.6, verge: 0.62, mud: 0.5, gadget: 'rocket', reload: 17 },
  // Nerwowy: lekki, szybki i wystarczy mu chwila nieuwagi.
  { key: 'bike', top: 23.6, accel: 14, handling: { grip: 19.6, tail: 1.05, power: 0.84, rest: 0.52, lock: 0.85, heavy: 0.8, style: 0.89 }, mass: 0.5, tough: 1.3, radius: 1.15, verge: 0.55, mud: 0.42, gadget: 'potato', reload: 8, fragile: 1.3, sides: true },
  // Kocioł chlupie, więc tył ucieka najgłębiej.
  { key: 'kitchen', top: 22.4, accel: 14, handling: { grip: 20.8, tail: 1.04, power: 0.86, rest: 0.6, lock: 1, heavy: 1.1, style: 1.07 }, mass: 1.3, tough: 1.05, radius: 1.5, verge: 0.62, mud: 0.5, gadget: 'soup', reload: 14.5 },
  // Gąsienice: wyraźnie najwolniejszy, ale nic go nie obróci. Musi zarobić driftem i armatą, bo na drodze dojeżdża z tyłu.
  { key: 'tank', top: 18.6, accel: 10, handling: { grip: 21.0, tail: 1.09, power: 0.86, rest: 0.5, lock: 1.5, heavy: 1.15, style: 1.45 }, mass: 3.5, tough: 1.15, radius: 1.75, verge: 0.92, mud: 0.9, gadget: 'cannon', reload: 19, armour: true, sides: true },
];

import type { Back, Build, FaceExtra, Feet, Front, HatShape, Moustache, Nose, Pattern, Weapon } from '../../data/generals.ts';

/** Wszystko, co da się wybrać w przebieralni. Klucz trafia do zapisu, a nazwę widzi gracz. */
type Names<T extends string> = Readonly<Record<T, string>>;

export const HATS: Names<HatShape> = {
  ushanka: 'Uszanka',
  hussar: 'Szyszak',
  chef: 'Kucharska',
  beret: 'Beret',
  garrison: 'Garnizonowa',
  hardhat: 'Kask z budowy',
  sidecap: 'Furażerka',
  rogatywka: 'Rogatywka',
  pot: 'Garnek',
  newspaper: 'Z gazety',
  cone: 'Pachołek',
  tophat: 'Cylinder',
  crown: 'Korona',
  propeller: 'Śmigiełko',
  highland: 'Góralska',
  viking: 'Z rogami',
  duck: 'Z kaczką',
};
export const MOUSTACHES: Names<Moustache> = { handlebar: 'Podkręcone', walrus: 'Mors', pencil: 'Kreska', sideburns: 'Bokobrody', beard: 'Broda', goatee: 'Kozia bródka', dangling: 'Do pasa', none: 'Bez wąsów' };
export const NOSES: Names<Nose> = { bulb: 'Kulka', long: 'Długi', snub: 'Zadarty', red: 'Czerwony', hook: 'Orli', carrot: 'Marchewka' };
export const FACES: Names<FaceExtra> = { none: 'Nic', glasses: 'Okulary', monocle: 'Monokl', patch: 'Opaska', cigar: 'Cygaro', shades: 'Ciemne okulary', pipe: 'Fajka', plaster: 'Plaster', rose: 'Róża w zębach' };
export const BUILDS: Names<Build> = { egg: 'Jajko', barrel: 'Beczka', pear: 'Gruszka', closet: 'Szafa' };
export const FRONTS: Names<Front> = { sash: 'Szarfa i ordery', medals: 'Ordery po pas', apron: 'Fartuch', vest: 'Kamizelka odblaskowa', ammo: 'Pasy z nabojami', tie: 'Krawat', plain: 'Same guziki' };
export const PATTERNS: Names<Pattern> = { none: 'Gładki', stripes: 'W paski', dots: 'W kropki', camo: 'Moro' };
export const BACKS: Names<Back> = { none: 'Nic', wings: 'Skrzydła', cape: 'Peleryna', pack: 'Plecak', radio: 'Radiostacja', guitar: 'Gitara', rug: 'Dywan', jet: 'Plecak odrzutowy' };
export const FEET: Names<Feet> = { boots: 'Oficerki', slippers: 'Kapcie', wellies: 'Kalosze', sandals: 'Klapki i skarpety', flippers: 'Płetwy', skates: 'Wrotki', barefoot: 'Na bosaka' };
export const WEAPONS: Names<Weapon> = { blunderbuss: 'Garłacz', trumpet: 'Trąbka', pipe: 'Rura z kranem', umbrella: 'Parasol', leek: 'Por', vacuum: 'Odkurzacz' };

/** Tusza. Zakres jest taki jak u generałów z gry, żeby strefa trafienia zgadzała się z tym, co widać. */
export const GIRTHS: readonly (readonly [number, string])[] = [[0.86, 'Chudy'], [0.95, 'W normie'], [1.04, 'Gruby'], [1.12, 'Bardzo gruby']];

type Paint = readonly (readonly [color: string, name: string])[];
/** Kolor munduru to też kolor państwa na mapie, więc nie ma tu piaskowego ani koloru morza. */
export const UNIFORMS: Paint = [
  ['#b23a34', 'Czerwony'], ['#e8862a', 'Pomarańczowy'], ['#e3c12f', 'Żółty'], ['#93b832', 'Limonkowy'],
  ['#2f8f50', 'Zielony'], ['#5d6b34', 'Oliwkowy'], ['#1c97a3', 'Turkusowy'], ['#2f5fc4', 'Niebieski'],
  ['#7d55a6', 'Fioletowy'], ['#dd5f9d', 'Różowy'], ['#7a2348', 'Bordowy'], ['#a06c35', 'Brązowy'],
  ['#555a70', 'Szary'], ['#2b2a33', 'Czarny'], ['#86c5f0', 'Błękitny'], ['#c9a2ee', 'Liliowy'], ['#efe9df', 'Biały'],
];
export const TRIMS: Paint = [
  ['#f0e6d6', 'Kremowy'], ['#f0bd3e', 'Złoty'], ['#d0303c', 'Czerwony'], ['#ec8fa6', 'Różowy'],
  ['#d8e88a', 'Seledynowy'], ['#6cc5e8', 'Błękitny'], ['#3f8f5a', 'Zielony'], ['#8a5cc0', 'Fioletowy'], ['#3a3f4c', 'Grafitowy'],
];
export const HAIRS: Paint = [
  ['#2c2422', 'Czarne'], ['#4a3020', 'Brązowe'], ['#c07030', 'Rude'], ['#d9a94e', 'Blond'], ['#a39c97', 'Szpakowate'], ['#e4dfd8', 'Siwe'],
];
/** Pierwszy kolor na tych trzech listach mają generałowie z gry, i dostaje go też stary zapis, w którym tych pól jeszcze nie było. */
export const SKINS: Paint = [
  ['#e8a27c', 'Rumiana'], ['#f6cfb2', 'Blada'], ['#d58a58', 'Opalona'], ['#a9693f', 'Brązowa'], ['#6d4329', 'Ciemna'], ['#e8604a', 'Spalona słońcem'], ['#a3bf74', 'Po bimbrze'],
];
export const GLOVES: Paint = [
  ['#f3eadb', 'Białe'], ['#2b2a33', 'Czarne'], ['#8a5a34', 'Skórzane'], ['#f0c419', 'Gumowe żółte'], ['#dd5f9d', 'Różowe'], ['#c32633', 'Czerwone'], ['#2f8f50', 'Zielone'],
];
export const TROUSERS: Paint = [
  ['#5e5945', 'Polowe'], ['#2f3550', 'Granatowe'], ['#2b2a33', 'Czarne'], ['#e9e2d0', 'Białe'], ['#b23a34', 'Czerwone'], ['#c8a46a', 'Piaskowe'], ['#dd5f9d', 'Różowe'], ['#5a7fb0', 'Dżinsy'],
];

/** Nazwiska i państwa dla „Losuj”. */
export const NAMES: readonly (readonly [name: string, country: string])[] = [
  ['Kotlet', 'Księstwo Schabu'],
  ['Kluska', 'Kluskowo Dolne'],
  ['Pasztet', 'Pasztecja'],
  ['Taboret', 'Republika Taboretów'],
  ['Kompot', 'Królestwo Kompotu'],
  ['Szufla', 'Wolna Szufla'],
  ['Kaloryfer', 'Zimna Republika'],
  ['Bigos', 'Cesarstwo Bigosu'],
  ['Spinacz', 'Hrabstwo Spinaczy'],
  ['Walonek', 'Walonkowo'],
  ['Pierożek', 'Wielka Pierogia'],
  ['Drzazga', 'Drzazgowo Górne'],
];

export type HatShape =
  | 'ushanka'
  | 'hussar'
  | 'chef'
  | 'beret'
  | 'garrison'
  | 'hardhat'
  | 'sidecap'
  | 'rogatywka'
  | 'pot'
  | 'newspaper'
  | 'cone'
  | 'tophat'
  | 'crown'
  | 'propeller'
  | 'highland'
  | 'viking'
  | 'duck';

export type Moustache = 'handlebar' | 'walrus' | 'pencil' | 'sideburns' | 'beard' | 'goatee' | 'dangling' | 'none';
export type Nose = 'bulb' | 'long' | 'snub' | 'red' | 'hook' | 'carrot';
export type FaceExtra = 'none' | 'glasses' | 'monocle' | 'patch' | 'cigar' | 'shades' | 'pipe' | 'plaster' | 'rose';
/** Sylwetka: jajko, beczka z szeroką klatką, gruszka z szerokim dołem albo szafa bez żadnej talii. */
export type Build = 'egg' | 'barrel' | 'pear' | 'closet';
export type Front = 'sash' | 'medals' | 'apron' | 'vest' | 'ammo' | 'tie' | 'plain';
export type Pattern = 'none' | 'stripes' | 'dots' | 'camo';
export type Back = 'none' | 'wings' | 'cape' | 'pack' | 'radio' | 'guitar' | 'rug' | 'jet';
export type Feet = 'boots' | 'slippers' | 'wellies' | 'sandals' | 'flippers' | 'skates' | 'barefoot';
export type Weapon = 'blunderbuss' | 'trumpet' | 'pipe' | 'umbrella' | 'leek' | 'vacuum';

export type General = {
  /** Nazwisko w mianowniku i bierniku, bo dziennik pisze „Klopsik trafił Pompę”. */
  name: string;
  nameAcc: string;
  country: string;
  /** Wojskowy stereotyp, z którego generał jest zrobiony. Jego kwestie są w voices.ts. */
  role: string;
  uniform: string;
  trim: string;
  hat: HatShape;
  moustache: Moustache;
  hair: string;
  /** Tusza: 1 to zwykły brzuch generalski. Nie wpływa na to, jak łatwo trafić. */
  girth: number;
  // Czego tu nie ma, to jest zwyczajne: nos jak kulka, sylwetka jak jajko, szarfa z orderami, oficerki, garłacz.
  nose?: Nose;
  face?: FaceExtra;
  build?: Build;
  front?: Front;
  /** Wzór na mundurze. */
  pattern?: Pattern;
  back?: Back;
  feet?: Feet;
  weapon?: Weapon;
  /** Kolory skóry, rękawiczek i spodni. */
  skin?: string;
  gloves?: string;
  trousers?: string;
  /** Nazwisko generała, którego głosem i kwestiami mówi. Bez tego mówi swoim. */
  voice?: string;
};

const list: General[] = [
  { name: 'Klopsik', nameAcc: 'Klopsika', country: 'Księstwo Klopsji', role: 'Kwatermistrz. Wszystko jest na stanie, tylko nie widać.', uniform: '#b23a34', trim: '#f0e6d6', hat: 'ushanka', moustache: 'handlebar', hair: '#4a3020', girth: 1.1 },
  { name: 'Pompa', nameAcc: 'Pompę', country: 'Cesarstwo Pompadii', role: 'Od defilad. Wojny nie widział, ale ma na nią mundur.', uniform: '#2f5fc4', trim: '#f0bd3e', hat: 'hussar', moustache: 'walrus', hair: '#5a3a26', girth: 1.0, back: 'wings' },
  { name: 'Kartofel', nameAcc: 'Kartofla', country: 'Kartoflandia', role: 'Kuchnia polowa. Nie mówi, co jest w zupie.', uniform: '#a06c35', trim: '#f1e8d8', hat: 'chef', moustache: 'sideburns', hair: '#c07030', girth: 1.12, front: 'apron' },
  { name: 'Ogórek', nameAcc: 'Ogórka', country: 'Wolne Miasto Ogórkowo', role: 'Trzeźwy był raz, na przysiędze. Nie pamięta.', uniform: '#2f8f50', trim: '#d8e88a', hat: 'beret', moustache: 'pencil', hair: '#3a2a22', girth: 0.88 },
  { name: 'Wąsalski', nameAcc: 'Wąsalskiego', country: 'Zjednoczona Wąsacja', role: 'Kiedyś było lepiej. Nie pamięta kiedy.', uniform: '#7d55a6', trim: '#d0303c', hat: 'garrison', moustache: 'handlebar', hair: '#a39c97', girth: 1.06 },
  { name: 'Guzik', nameAcc: 'Guzika', country: 'Republika Guzików', role: 'Od przetargów. Szwagier ma firmę.', uniform: '#e8862a', trim: '#3a3f4c', hat: 'hardhat', moustache: 'pencil', hair: '#2c2422', girth: 0.95 },
  { name: 'Trąba', nameAcc: 'Trąbę', country: 'Wielka Trąbia', role: 'Od musztry. Szeptem też krzyczy.', uniform: '#1c97a3', trim: '#f0e6d6', hat: 'sidecap', moustache: 'walrus', hair: '#d8d2ca', girth: 1.04 },
  { name: 'Kapeć', nameAcc: 'Kapcia', country: 'Hrabstwo Kapci', role: 'Dwa lata do emerytury. Umierać mu się nie opłaca.', uniform: '#555a70', trim: '#ec8fa6', hat: 'rogatywka', moustache: 'sideburns', hair: '#b9b1ab', girth: 0.86, feet: 'slippers' },
  // Ta ósemka doszła na duże wojny. Nagrań nie ma, więc każdy mówi głosem kogoś z pierwszej ósemki.
  { name: 'Szpachla', nameAcc: 'Szpachlę', country: 'Republika Szpachlowa', role: 'Saper. Zostało mu siedem palców i dużo pewności siebie.', uniform: '#e3c12f', trim: '#3a3f4c', hat: 'cone', moustache: 'dangling', hair: '#4a3020', girth: 0.95, face: 'plaster', front: 'vest', weapon: 'pipe', voice: 'Guzik' },
  { name: 'Oscypek', nameAcc: 'Oscypka', country: 'Wolne Góry', role: 'Strzelec górski. Do jednostki ma pod górkę, z powrotem też.', uniform: '#93b832', trim: '#f0e6d6', hat: 'highland', moustache: 'handlebar', hair: '#d9a94e', girth: 1.04, nose: 'hook', face: 'pipe', voice: 'Wąsalski' },
  { name: 'Smalec', nameAcc: 'Smalca', country: 'Smalcowo Zdrój', role: 'Lekarz. Zdolny, zdolny, następny.', uniform: '#dd5f9d', trim: '#f0e6d6', hat: 'newspaper', moustache: 'goatee', hair: '#e4dfd8', girth: 1.12, face: 'glasses', build: 'pear', front: 'apron', feet: 'sandals', voice: 'Kartofel' },
  { name: 'Szept', nameAcc: 'Szepta', country: 'Państwo Tajne', role: 'Wywiad. Nikt nie wie, co robi. On też nie.', uniform: '#2b2a33', trim: '#d0303c', hat: 'tophat', moustache: 'pencil', hair: '#2c2422', girth: 0.92, nose: 'long', face: 'shades', front: 'tie', weapon: 'umbrella', voice: 'Kapeć' },
  { name: 'Wiatrak', nameAcc: 'Wiatraka', country: 'Wietrznia', role: 'Lotnictwo. Samolot jest w naprawie, trzeci rok.', uniform: '#86c5f0', trim: '#d0303c', hat: 'propeller', moustache: 'walrus', hair: '#c07030', girth: 1.0, back: 'jet', front: 'medals', voice: 'Pompa' },
  { name: 'Kajak', nameAcc: 'Kajaka', country: 'Republika Nadwodna', role: 'Marynarka. Flota jest jedna, dmuchana.', uniform: '#efe9df', trim: '#2f5fc4', hat: 'duck', moustache: 'beard', hair: '#a39c97', girth: 1.06, nose: 'red', feet: 'flippers', pattern: 'stripes', voice: 'Ogórek' },
  { name: 'Żurek', nameAcc: 'Żurka', country: 'Wielka Żuria', role: 'Rezerwa. Przyszedł po zaświadczenie i tak został.', uniform: '#7a2348', trim: '#f0bd3e', hat: 'pot', moustache: 'sideburns', hair: '#4a3020', girth: 1.1, build: 'barrel', front: 'plain', feet: 'wellies', weapon: 'leek', voice: 'Klopsik' },
  { name: 'Cekin', nameAcc: 'Cekina', country: 'Cesarstwo Cekinów', role: 'Orkiestra garnizonowa. Fałszuje na rozkaz.', uniform: '#c9a2ee', trim: '#8a5cc0', hat: 'crown', moustache: 'handlebar', hair: '#2c2422', girth: 0.95, face: 'rose', back: 'guitar', weapon: 'trumpet', voice: 'Trąba' },
];

/** Generałowie gry, a po nich, pod numerem OWN, własny generał gracza, jeśli go zrobił. */
export const GENERALS: readonly General[] = list;
export const OWN = list.length;

let own: General | null = null;
/** Wstawia własnego generała, zmienia go albo usuwa. */
export function setOwn(general: General | null): void {
  own = general;
  if (general) list[OWN] = general;
  else list.length = OWN;
}

/**
 * Własni generałowie wszystkich z pokoju, razem z naszym. Oddaje numer pierwszego z nich.
 * Pusta lista przywraca stan sprzed wejścia do pokoju.
 */
export function setGuests(guests: readonly General[]): number {
  list.length = OWN;
  if (guests.length) list.push(own ?? guests[0]!, ...guests);
  else if (own) list.push(own);
  return OWN + 1;
}

/** Pod tym nazwiskiem są jego kwestie i nagrania. */
export const voiceOf = (general: General): string => general.voice ?? general.name;

const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
/** Jak różnie wyglądają dwa kolory: 0 to ten sam, około 440 to czarny i biały. */
export function colorGap(a: string, b: string): number {
  const [p, q] = [channels(a), channels(b)];
  return Math.sqrt(p.reduce((sum, value, i) => sum + (value - q[i]!) * (value - q[i]!), 0));
}
/** Bliższych kolorów nie da się odróżnić na mapie jednym rzutem oka. */
const SAME_COLOR = 70;

/** Tylu rywali przychodzi do minigry otwartej samej, na jej własnej stronie. Adres z `?players=16` to zmienia. */
export const company = { rivals: 7 };

/**
 * Rywale dla wybranego generała, zawsze z tych, których zna gra. `random` losuje, kto przyjdzie.
 * Własny generał może wyglądać jak któryś z nich. Taki rywal zostaje w domu, o ile starczy innych do gry.
 */
export function rivals(general: number, count: number, random?: () => number): number[] {
  const me = GENERALS[general]!;
  const free = Array.from({ length: OWN }, (_, i) => i).filter((i) => i !== general);
  if (general === OWN) {
    const gap = (i: number) => colorGap(me.uniform, GENERALS[i]!.uniform);
    // Kolor jest ważniejszy niż czapka, bo na mapie oznacza prowincje.
    const closest = [...free].sort((a, b) => gap(a) - gap(b))[0]!;
    const twins = [...(gap(closest) < SAME_COLOR ? [closest] : []), ...free.filter((i) => GENERALS[i]!.hat === me.hat)];
    for (const twin of twins) if (free.length > count && free.includes(twin)) free.splice(free.indexOf(twin), 1);
  }
  if (random) {
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [free[i], free[j]] = [free[j]!, free[i]!];
    }
  }
  return free.slice(0, count);
}

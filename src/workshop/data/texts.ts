import type { PartKey } from './parts.ts';
import { RULES } from './rules.ts';

/** Nazwa części i ta sama nazwa po „weź”. */
export const NAMES: Record<PartKey, readonly [string, string]> = {
  wheel: ['koło', 'koło'], radiator: ['chłodnica', 'chłodnicę'], exhaust: ['wydech', 'wydech'], chimney: ['komin', 'komin'], lid: ['pokrywka', 'pokrywkę'],
  barrel: ['lufa', 'lufę'], track: ['gąsienica', 'gąsienicę'], hatch: ['właz', 'właz'], piston: ['tłok', 'tłok'], battery: ['akumulator', 'akumulator'],
  steering: ['kierownica', 'kierownicę'], lamp: ['reflektor', 'reflektor'], ladle: ['chochla', 'chochlę'], radio: ['radio', 'radio'],
  plug: ['świeca', 'świecę'], belt: ['pasek', 'pasek'], bolt: ['śruba', 'śrubę'],
};

/** Wszystkie teksty Warsztatu. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Warsztat',
  lead: 'Każdy ma ten sam pojazd i każdemu brakuje czegoś innego. Znajdź to w hali, wygrzeb ze złomu albo wykręć koledze.',
  scoring: 'Dokręconej części nikt Ci nie zabierze, ale koło można przepompować, aż pęknie. Kto pierwszy wyjedzie, ten zostawia reszcie dwadzieścia sekund.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'chodzisz, a myszą się rozglądasz' },
    { keys: ['Lewy przycisk'], text: 'weź, włóż, dokręć, rzuć' },
    { keys: ['Lewy przycisk'], text: 'trzymaj, żeby kraść i grzebać w złomie' },
    { keys: ['Prawy przycisk'], text: 'kluczem w głowę' },
  ],
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  round: (n: number) => `Runda ${n} z ${RULES.rounds}`,
  vehicles: { jeep: 'Łazik', kitchen: 'Kuchnia polowa', tank: 'Czołg' },
  ready: 'Zobacz, czego brakuje',
  start: 'Do roboty!',
  list: { missing: 'brak', loose: 'luźne', tight: 'dokręcone' },
  /** Koło się pompuje, a nie dokręca. */
  wheel: { missing: 'brak', loose: 'bez powietrza', tight: 'napompowane' },
  crankIt: 'Komplet! Kręć korbą z przodu',
  gone: 'Wyjechane. Teraz możesz przeszkadzać reszcie',
  deeds: {
    pick: (part: string) => `Weź ${part}`,
    swap: (part: string) => `Zamień na ${part}`,
    fit: (part: string) => `Włóż ${part}`,
    tighten: (part: string) => `Dokręć ${part}`,
    pump: 'Napompuj koło',
    steal: (part: string, whose: string) => `Trzymaj i wykręć ${part}: ${whose}`,
    burst: (whose: string) => `Przepompuj koło, aż pęknie: ${whose}`,
    dig: 'Trzymaj i grzeb w złomie',
    crank: 'Trzymaj i kręć korbą',
    throw: 'Rzuć',
  },
  tight: 'Dokręcone, nie ruszysz',
  tasks: { turn: 'Kręć myszą w kółko', hit: 'Klikaj, gdy młotek jest na zielonym', wires: 'Podłącz kabel do gniazda w tym kolorze', pull: 'Trzymaj, ciągnij w dół i puść na zielonym', pump: 'Klikaj w rytm, gdy tłok jest na zielonym' },
  burstTask: 'Pompuj w rytm, aż pęknie!',
  leaveTask: 'Odejdź, żeby przerwać',
  /** Dokąd zanieść to, co jest w rękach. */
  guide: (part: string, where: string, metres: number) => `${part}: Twój pojazd, ${where}, ${metres} m`,
  where: { front: 'z przodu', back: 'z tyłu', side: 'z boku', inside: 'w środku' },
  useless: 'Tego nie potrzebujesz. Rzuć w kogoś',
  sick: 'Grochówka. Na razie tylko patrzysz',
  digging: 'Grzebiesz…',
  prying: (part: string) => `Wykręcasz ${part}…`,
  cranking: 'Kręcisz…',
  gain: (points: number) => `+${points}`,
  news: {
    pry: (name: string, part: string) => `${name} wykręca Ci ${part}!`,
    puff: (name: string) => `${name} zaraz rozsadzi Ci koło!`,
    burst: (name: string) => `Bum! Koło z pojazdu: ${name}`,
    burstOn: (name: string) => `${name} rozsadza Ci koło`,
    blown: 'Koło pękło Ci przy uchu',
    robbed: (name: string, part: string) => `${name} ma Twój łup: ${part}`,
    loot: (name: string) => `Część z pojazdu: ${name}`,
    tight: 'Dokręcone',
    out: (name: string, seconds: number) => `${name} wyjeżdża! Zostało ${seconds} s`,
    left: (name: string) => `${name} też wyjeżdża`,
    bonked: (name: string) => `${name} daje Ci kluczem w głowę`,
    hit: (name: string) => `${name} rzuca w Ciebie częścią`,
    bonk: (name: string) => `${name} widzi gwiazdy`,
    you: (place: number) => `Wyjeżdżasz. Miejsce ${place}`,
  },
  tally: { title: 'Koniec zmiany', points: 'za rundę', stayed: 'stoi', out: (place: number) => `${place}.` },
  columns: { tight: 'Części', engines: 'Silniki', stolen: 'Łupy', bonks: 'Guzy' },
  signs: { heap: 'ZŁOM', brew: 'KAWA TYLKO DLA MECHANIKÓW', wrench: ['ZGINĄŁ KLUCZ 13', 'znowu'], rule: ['CO NIEDOKRĘCONE,', 'TO WSPÓLNE'], days: ['DNI BEZ WYPADKU', '0'], smoke: 'NIE PALIĆ GUMY' },
} as const;

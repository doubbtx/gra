/** Wszystkie teksty gry. Tłumaczenie to podmiana tego pliku i nazw w generals.ts. */
export const TEXTS = {
  title: 'Jeden nabój',
  lead: 'Przetarg na amunicję rozstrzygnięty: jeden nabój na generała. Trafiasz, zabierasz czapkę. Po 90 sekundach wygrywa najwyższy stos.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'bieg' },
    { keys: ['Mysz'], text: 'rozglądanie się i strzał' },
    { keys: ['Spacja'], text: 'szarża, wytrąca rywalowi nabój albo czapkę' },
  ],
  hint: 'Spudłujesz, biegnij po nabój, zanim ktoś go zajebie. Po śmierci wracasz z nowym. Za murem Cię nie widać, ale stos czapek wystaje.',
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Rywale',
  difficulty: { easy: 'Rezerwiści', normal: 'Zawodowi', hard: 'Komandosi' },
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  next: 'Dalej',
  giveUp: 'Poddaję się',
  resume: 'Graj dalej',
  paused: 'Pauza',
  pausedLead: 'Przerwa na papierosa. Wojna poczeka.',
  live: 'Menu',
  liveLead: 'Reszta gra dalej, a Twój generał stoi jak kołek.',
  keysHint: 'Esc: pauza, M: dźwięk',
  sensitivity: 'Czułość myszy',
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  needKeyboard: 'Ta gra potrzebuje klawiatury i myszy. Otwórz ją na komputerze.',
  you: 'Ty',
  soundOn: 'Dźwięk włączony',
  soundOff: 'Dźwięk wyłączony',
  go: 'Ognia!',
  unarmed: 'Nie masz naboju. Zbierz dowolny z ziemi albo wytrąć komuś szarżą.',
  /** Komunikaty z frontu. Generałowie to wymyślone postacie, więc rodzaj męski jest w porządku. */
  hits: [
    (shooter: string, victim: string) => `${shooter} trafił ${victim}`,
    (shooter: string, victim: string) => `${shooter} odesłał ${victim} do cywila`,
    (shooter: string, victim: string) => `${shooter} wypisał ${victim} z obiadów`,
    (shooter: string, victim: string) => `${shooter} położył ${victim} spać`,
    (shooter: string, victim: string) => `${shooter} trafił ${victim}. Sam się zdziwił`,
    (shooter: string, victim: string) => `${shooter} uciszył ${victim}. Nareszcie`,
  ],
  ricochet: (shooter: string, victim: string) => `${shooter} trafił ${victim} rykoszetem. Mówi, że celowo`,
  youHit: (victim: string) => `Trafiasz ${victim}!`,
  youKnock: (hats: number) => (hats === 1 ? 'Strącasz czapkę!' : `Strącasz czapki: ${hats}`),
  gotHit: (shooter: string) => `${shooter} Cię trafia`,
  gotSelf: 'Trafiasz siebie!',
  self: (name: string) => `${name} trafił we własny łeb. Dostanie medal`,
  /** Pod napisem, kto trafił, gdy gracz leci w górę. Ma około dwóch sekund na przeczytanie. */
  condolences: [
    'Rodzina dostanie medal i rachunek za nabój.',
    'Zwolnienie lekarskie: 2,5 sekundy.',
    'Zgon nieusprawiedliwiony.',
    'Wojsko składa kondolencje i prosi o zwrot butów.',
    'Śmierć nie zwalnia ze służby.',
    'Kapelan był pijany, ale szczery.',
    'Do jutra przejdzie.',
    'Dyżur i tak trzeba odrobić.',
    'Obiad przepada.',
  ],
  youWin: 'Wygrywasz!',
  someoneWins: (name: string) => `Wygrywa ${name}`,
  draw: 'Remis na szczycie',
  yourPlace: (place: number, hats: string) => `Twoje miejsce: ${place}. Na koniec masz ${hats}.`,
  medals: {
    deaths: (n: number) => ({ name: 'Krzyż Stałego Klienta', why: `${times(n)} trafiony` }),
    accuracy: (percent: number) => ({ name: 'Medal za Dobre Chęci', why: `${percent}% celności` }),
    unarmed: (seconds: number) => ({ name: 'Złoty Pusty Magazynek', why: `${seconds} s bez naboju` }),
  },
  resultColumns: { hats: 'Czapki', kills: 'Trafienia' },
} as const;

function times(n: number): string {
  return n === 1 ? 'raz' : `${n} razy`;
}

/** „1 zdobytą czapkę”, „3 zdobyte czapki”, „5 zdobytych czapek”. */
export function hatsAccusative(n: number): string {
  if (n === 0) return 'tylko własną czapkę';
  if (n === 1) return '1 zdobytą czapkę';
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${few ? 'zdobyte czapki' : 'zdobytych czapek'}`;
}

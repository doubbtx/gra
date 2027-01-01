/** Wszystkie teksty gry. Tłumaczenie to podmiana tego pliku i nazw w generals.ts. */
export const TEXTS = {
  difficulty: { easy: 'Rezerwiści', normal: 'Zawodowi', hard: 'Komandosi' },
  title: 'Jeden nabój',
  lead: 'Przetarg na amunicję rozstrzygnięty: jeden nabój na generała. Za trafienie jest punkt, którego nikt Ci nie zabierze, a za prowadzącego, czyli tego z gwiazdą nad głową, są trzy. Po dwóch i pół minuty każda czapka na głowie to jeszcze jeden punkt.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'bieg' },
    { keys: ['Mysz'], text: 'rozglądanie się i strzał' },
    { keys: ['Spacja'], text: 'szarża, wytrąca rywalowi nabój albo czapkę' },
  ],
  hint: 'Spudłujesz, biegnij po nabój, zanim ktoś go zajebie. Po śmierci wracasz z nowym. Za murem Cię nie widać, ale stos czapek wystaje.',
  live: 'Menu',
  liveLead: 'Reszta gra dalej, a Twój generał stoi jak kołek.',
  keysHint: 'Esc: pauza, M: dźwięk',
  sensitivity: 'Czułość myszy',
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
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
  leaderDown: (points: number) => `Prowadzący leży: +${points}`,
  bounty: 'Prowadzi. Za trafienie są 3 punkty',
  kept: 'za trafienia, na stałe',
  worn: 'w czapkach na głowie',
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

/** Wszystkie teksty Pętli. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Pętla',
  lead: 'Nocna zmiana w magazynie. Nosisz skrzynie na swoją paletę, a w każdej następnej zmianie Twoja tekturowa kopia robi dokładnie to samo jeszcze raz.',
  scoring: 'Skrzynia to 1 punkt, ciężka 3. Punkty kopii są Twoje. Cudzą kopię można przewrócić i wtedy leży do końca zmiany, a z cudzej palety można kraść.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'chodzenie. Skrzynię bierzesz, wchodząc w nią' },
    { keys: ['Spacja', 'Klik'], text: 'pchnięcie. Ze skrzynią w rękach rzut, a przy cudzej palecie kradzież' },
  ],
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',
  yourCopy: 'Twoja kopia',
  steal: 'Spacja: kradnij',
  go: 'Do roboty!',
  round: (round: number, rounds: number) => `Zmiana ${round} z ${rounds}`,
  /** Podpowiedzi na początku kolejnych zmian. */
  hints: [
    'Wejdź w skrzynię i zanieś ją na swoją paletę. Z bliska możesz rzucić ją spacją.',
    'Tektura powtarza Twoją poprzednią zmianę. Weź teraz inne skrzynie.',
    'Cudze kopie też noszą. Przewróć taką pchnięciem, rzuć w nią skrzynią albo zostaw ją na jej drodze.',
    'Stań przy cudzej palecie z pustymi rękami i wciśnij spację. Skrzynia z wierzchu jest Twoja.',
  ],
  roundOver: (points: number, copies: number) => (copies ? `Punkty za zmianę: ${points}, w tym od kopii: ${copies}` : `Punkty za zmianę: ${points}`),
  columns: { own: 'Generał', copies: 'Kopie', steals: 'Łupy' },
} as const;

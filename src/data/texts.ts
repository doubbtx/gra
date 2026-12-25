/** Wszystkie teksty gry. Tłumaczenie to podmiana tego pliku i nazw w generals.ts. */
export const TEXTS = {
  title: 'Jeden nabój',
  lead: 'Ośmiu generałów, po jednym naboju na głowę. Trafiasz, zabierasz czapkę. Po 90 sekundach wygrywa najwyższy stos.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'bieg' },
    { keys: ['Mysz'], text: 'celowanie i strzał' },
    { keys: ['Spacja'], text: 'szarża, wytrąca rywalowi nabój albo czapkę' },
  ],
  hint: 'Spudłujesz, biegnij po nabój. Każdy może go zabrać przed Tobą.',
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Rywale',
  difficulty: { easy: 'Niezdarni', normal: 'Normalni', hard: 'Bezlitośni' },
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  resume: 'Graj dalej',
  paused: 'Pauza',
  pausedLead: 'Generałowie czekają. Esc wraca do gry.',
  needKeyboard: 'Ta gra potrzebuje klawiatury i myszy. Otwórz ją na komputerze.',
  you: 'Ty',
  pause: 'Pauza',
  soundOn: 'Dźwięk włączony',
  soundOff: 'Dźwięk wyłączony',
  go: 'Ognia!',
  unarmed: 'Nie masz naboju. Zbierz dowolny z ziemi albo wytrąć komuś szarżą.',
  hit: (shooter: string, victim: string) => `${shooter} trafił ${victim}`,
  ricochet: (shooter: string, victim: string) => `${shooter} trafił ${victim} po odbiciu`,
  self: (name: string) => `${name} trafił sam siebie`,
  youWin: 'Wygrywasz!',
  someoneWins: (name: string) => `Wygrywa ${name}`,
  draw: 'Remis na szczycie',
  yourPlace: (place: number, hats: string) => `Twoje miejsce: ${place}. Na koniec masz ${hats}.`,
  resultColumns: { hats: 'Czapki', kills: 'Trafienia' },
} as const;

/** „1 zdobytą czapkę”, „3 zdobyte czapki”, „5 zdobytych czapek”. */
export function hatsAccusative(n: number): string {
  if (n === 0) return 'tylko własną czapkę';
  if (n === 1) return '1 zdobytą czapkę';
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${few ? 'zdobyte czapki' : 'zdobytych czapek'}`;
}

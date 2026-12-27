/** Tajne zadania. Trudne dostaje silniejsza połowa graczy, a łatwe słabsza. W pierwszej rundzie wszyscy mają łatwe. */
export const HARD = ['factory', 'outnumbered', 'hold', 'leader', 'army', 'coast', 'rival', 'tanks'] as const;
export const EASY = ['take', 'build', 'muster', 'upper'] as const;

export type TaskKey = (typeof HARD)[number] | (typeof EASY)[number];

/** Treść zadania. `n` to liczba z zadania, a `rival` to nazwisko w bierniku, gdy zadanie kogoś dotyczy. */
export const TASKS: Readonly<Record<TaskKey, (n: number, rival: string) => string>> = {
  factory: () => 'Zdobądź cudzą fabrykę.',
  outnumbered: () => 'Wygraj bitwę, mając mniej wojska niż przeciwnik.',
  hold: (n) => `Przez ${n} rundy z rzędu nie strać żadnej prowincji.`,
  leader: () => 'Wygraj bitwę z najpotężniejszym rywalem.',
  army: () => 'Miej najliczniejszą armię.',
  coast: (n) => `Miej ${n} prowincje nad wodą.`,
  rival: (_, rival) => `Zabierz prowincję. Ofiara: ${rival}.`,
  tanks: (n) => `Miej ${n} czołgi naraz.`,
  take: () => 'Zajmij dowolną prowincję.',
  build: () => 'Zbuduj cokolwiek.',
  muster: (n) => `Miej razem ${n} żołnierzy i czołgów.`,
  upper: () => 'W następnej minigrze bądź w górnej połowie.',
};

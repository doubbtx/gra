/** Medale na koniec wojny. Złote dodają potęgi, a pocieszenia nic nie dają. */
export const GOLD = ['minigames', 'conquest', 'damage'] as const;
/** Pocieszenia rozdaje się w tej kolejności, więc najrzadsze są na początku. */
export const CONSOLATION = ['losses', 'hats', 'saver', 'second', 'hospital', 'generous', 'last', 'fence', 'presence'] as const;

export type Gold = (typeof GOLD)[number];
export type Medal = Gold | (typeof CONSOLATION)[number];

export const isGold = (medal: Medal): medal is Gold => (GOLD as readonly string[]).includes(medal);

/** Nazwa i powód. `n` to liczba, za którą ktoś dostał medal. */
export const MEDALS: Readonly<Record<Medal, { name: string; why: (n: number) => string }>> = {
  minigames: { name: 'Za Minigry', why: () => 'Najlepsze miejsca w minigrach przez całą wojnę.' },
  conquest: { name: 'Za Podboje', why: (n) => `Prowincje zabrane innym: ${n}.` },
  damage: { name: 'Za Obrażenia', why: () => 'Najwięcej trafionych rywali.' },
  losses: { name: 'Za Straty w Ludziach', why: (n) => `Stracone wojsko: ${n}. Przyślą nowe.` },
  hats: { name: 'Honorowy Dawca Czapek', why: (n) => `Stracone czapki: ${n}. Głowa została.` },
  saver: { name: 'Za Oszczędność', why: (n) => `Niewydane złote: ${n}. Będą na następną wojnę.` },
  second: { name: 'Wieczny Zastępca', why: (n) => `Drugie miejsca: ${n}. Prawie.` },
  hospital: { name: 'Zasłużony dla Szpitala', why: () => 'Za stałe miejsce na izbie przyjęć.' },
  generous: { name: 'Za Hojność', why: (n) => `Prowincje oddane rywalom: ${n}.` },
  last: { name: 'Za Zamykanie Pochodu', why: (n) => `Ostatnie miejsca: ${n}. Ktoś musi.` },
  fence: { name: 'Za Kruszenie Betonu', why: (n) => `Zburzone fortyfikacje: ${n}. Głową.` },
  presence: { name: 'Za Obecność', why: () => 'Szukaliśmy długo. Nic więcej nie było.' },
};

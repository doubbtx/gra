/** Pani Halinka z kadr. Czyta komunikaty przez szczekaczkę na placu, bo nikt inny nie umie włączyć mikrofonu. */
export const NARRATOR = 'Halinka';

/**
 * Jej kwestie według chwili. Zatwierdził je autor gry i wszystkie są nagrane.
 * Dwie nagrane nie mają już swojej chwili, bo Tor pułapek ma nowe zasady: o stawianiu pułapek i o własnej pułapce.
 */
export const NARRATOR_LINES = {
  /** Początek każdej minigry. */
  start: ['Ćwiczenia uznaje się za rozpoczęte. Kto nie podpisał listy, też bierze udział.', 'Kurwa, znowu oni. A, włączone. Dzień dobry.'],
  oneBullet: ['Uwaga, uwaga. Starczyło po jednym naboju na osobę. Proszę się nie pchać.'],
  ball: ['Bal uznaje się za otwarty. Krzesła wydajemy do odwołania.'],
  /** Zawody snajperskie: początek i złoty krasnal na łące. */
  range: ['Strzelamy do celów. Krowa nie jest celem.'],
  gnome: ['Wystawiono złotego krasnala. Proszę go nie oszczędzać.'],
  /** Dyktando: początek, ostatnie zadanie i słowo, którego nikt nie napisał. */
  dictation: ['Dyktando. Ściągać może tylko komisja.'],
  sentence: ['Teraz całe zdanie. Proszę się skupić.'],
  blank: ['Nikt nie napisał. Wpiszę, że wszyscy byli na przepustce.'],
  /** Zamiana: czapki przeskakują. */
  swap: ['Zamiana. Reklamacji ciał nie przyjmujemy.', 'Proszę zmienić głowę. Dziękuję.'],
  /** Pętla: następna zmiana. */
  shift: ['Kopie zostają po godzinach. Nadgodzin nie płacimy.'],
  /** Ktoś inny wychodzi na prowadzenie. */
  lead: ['Zmiana na prowadzeniu. Poprzedni proszony o zdanie czapki.', 'Mamy nowego lidera. Premii nie przewidziano.'],
  /** Prowadzący oberwał. */
  leadDown: ['Prowadzący leży. Proszę nie deptać.', 'Lider odpadł. Zwolnienie do odbioru w pokoju osiem.'],
  /** Ktoś trafia trzeci raz z rzędu. */
  streak: ['Trzeci pod rząd. Kończą mi się druki.', 'Proszę zwolnić. Nie nadążam z pieczątkami.'],
  self: ['Postrzelił się sam. Wpisuję: wypadek przy pracy.'],
  /** Zostało dokładnie dwadzieścia sekund. */
  lastSeconds: ['Zostało dwadzieścia sekund. Potem obiad.', 'Kończymy. Kto coś jeszcze chce, to teraz.'],
  /** Zaraz koniec, ale nie wiadomo dokładnie kiedy. */
  closing: ['Kończymy. Kto coś jeszcze chce, to teraz.'],
  /** Tor pułapek: następny i ostatni bieg oraz bieg, w którym nikt nie dobiegł. */
  run: ['Tor przejezdny. Do wczoraj.'],
  lastRun: ['Ostatni bieg. Potem zamykam.'],
  nobody: ['Nikt nie dobiegł. Napiszę, że tor był za długi.'],
  /** Mapa: prowincja zmienia właściciela, losuje się minigra i koniec całej gry. */
  province: ['Prowincja przekazana. Klucze u portiera.'],
  draw: ['Losujemy następne zadanie. Reklamacji nie przyjmujemy.'],
  end: ['Koniec. Wygrał ten, co jeszcze stoi.', 'Dziękuję wszystkim. Mundury do prania, czapki do zwrotu.'],
} satisfies Record<string, readonly string[]>;

export type Announcement = keyof typeof NARRATOR_LINES;

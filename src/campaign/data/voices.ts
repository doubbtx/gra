/**
 * Co generałowie mówią na mapie. Obowiązuje to samo co w src/data/voices.ts: żywa mowa, najwyżej 44 znaki.
 * Dobrane pod wzory z docs/DESIGN.md. Każda kwestia pasuje do każdego generała.
 */
export type MapMoment = 'take' | 'steal' | 'robbed' | 'breach' | 'blocked' | 'held' | 'paid' | 'win' | 'last' | 'unused';

export const MAP_LINES: Readonly<Record<MapMoment, readonly string[]>> = {
  take: [
    'Stało puste, to wziąłem, nie?',
    'Ładnie tu. Znaczy chujowo, ale moje.',
    'Dobra, biorę. Kto to będzie kosił?',
    'Tu się postawi garaż i chuj.',
  ],
  steal: [
    'No co? Trzeba było pilnować.',
    'Nie płacz, i tak tu nic nie było.',
    'Od dzisiaj moje. Pismo ci przyjdzie.',
    'Zostaw klucze i wypierdalaj.',
    'Tylko na chwilę biorę. No, może dwie.',
  ],
  robbed: [
    'Dobra. Dobra, kurwa. Zapamiętam.',
    'No i co ja teraz żonie powiem?',
    'Ale tam były moje kapcie!',
  ],
  breach: [
    'Nowy był? No to już nie jest.',
    'Kto to stawiał? Bo chujowo.',
    'Ja tylko oglądam. Samo się urwało.',
  ],
  blocked: [
    'No nie, blachę dał. No weź.',
    'Dobra, to ja może jutro przyjdę.',
    'O ty chuju. Dobre. Ale chuju.',
  ],
  held: ['Ja pierdolę, to naprawdę zadziałało?'],
  paid: ['O, dla mnie? No nie trzeba było.', 'Biorę, zanim się ktoś doliczy.'],
  win: ['Wszystko moje. I kto to teraz posprząta?', 'No i po wojnie. To ja idę spać.'],
  last: ['Małe, ale za to czynsz niski.', 'Dobra, pierdolę, idę na emeryturę.'],
  /** Nagrane do pułapek i skrzyń, których już nie ma na mapie. Czekają na nowe miejsce. */
  unused: [
    'Halo? Wyciągnie mnie ktoś?',
    'No i siedzę. No i zajebiście.',
    'Siedź tam, obiad ci zrzucimy.',
    'No i którędy ja mam teraz iść?',
    'Dobra, to nigdzie nie idę. Też dobrze.',
    'Co to jest i czemu cieknie?',
  ],
};

/** Kwestie, które na mapie mówi tylko jeden generał. Klucz to jego nazwisko. */
export const OWN_MAP_LINES: Readonly<Record<string, Partial<Record<MapMoment, readonly string[]>>>> = {
  Klopsik: { take: ['O, tu mieszka ta kurwa z księgowości.'], breach: ['Łopatę połamał. No artysta, kurwa.'], robbed: ['Kto zajebał drzwi od kibla?!'] },
  Ogórek: { robbed: ['Nazwisko! Dobra, już cię pamiętam.'] },
  Kapeć: { robbed: ['Kurwa, człowiek na pięć minut wyjdzie.'] },
  Pompa: { blocked: ['No popatrzcie, jaki kurwa samodzielny.'] },
  Guzik: { blocked: ['Kto wam pozwolił mieć własne zdanie?'] },
  Wąsalski: { held: ['Kurwa, skąd oni was biorą?'] },
  Trąba: { win: ['Wypierdalać malować trawę na zielono!'] },
};

/** Wszystko, co dana osoba może powiedzieć w tej chwili. */
export const mapLines = (voice: string, moment: MapMoment): readonly string[] => [...(OWN_MAP_LINES[voice]?.[moment] ?? []), ...MAP_LINES[moment]];

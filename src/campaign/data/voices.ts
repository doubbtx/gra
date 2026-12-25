/**
 * Co generałowie mówią na mapie. Obowiązuje to samo co w src/data/voices.ts: żywa mowa, najwyżej 44 znaki.
 * To propozycja do przeczytania. Każda kwestia pasuje do każdego generała.
 */
export type MapMoment = 'take' | 'steal' | 'robbed' | 'breach' | 'blocked' | 'trapped' | 'trapper' | 'cutoff' | 'item' | 'win' | 'last';

export const MAP_LINES: Readonly<Record<MapMoment, readonly string[]>> = {
  take: [
    'Stało puste, to wziąłem, nie?',
    'Ładnie tu. Znaczy chujowo, ale moje.',
    'Dobra, biorę. Kto to będzie kosił?',
    'A co tu, kurwa, tak śmierdzi?',
    'No i fajnie. Będzie gdzie grilla zrobić.',
    'Tu się postawi garaż i chuj.',
  ],
  steal: [
    'No co? Trzeba było pilnować.',
    'Nie płacz, i tak tu nic nie było.',
    'Od dzisiaj moje. Pismo ci przyjdzie.',
    'A co się tak patrzysz? Wojna jest.',
    'Zostaw klucze i wypierdalaj.',
    'Tylko na chwilę biorę. No, może dwie.',
  ],
  robbed: [
    'Ej! Ej, kurwa, ja tu mieszkam!',
    'Dopiero co żem tam posprzątał!',
    'Dobra. Dobra, kurwa. Zapamiętam.',
    'No i co ja teraz żonie powiem?',
    'Ale tam były moje kapcie!',
    'Znowu ja? Tamtego weź, on ma więcej.',
  ],
  breach: [
    'Płot ci się, kurwa, przewrócił.',
    'Nowy był? No to już nie jest.',
    'Kto to stawiał? Bo chujowo.',
    'Ja tylko oglądam. Samo się urwało.',
  ],
  blocked: [
    'Ała! Kto to tu, kurwa, postawił?',
    'No nie, blachę dał. No weź.',
    'Dobra, to ja może jutro przyjdę.',
    'O ty chuju. Dobre. Ale chuju.',
  ],
  trapped: [
    'Kto tu, kurwa, dziurę wykopał?!',
    'Halo? Wyciągnie mnie ktoś?',
    'Nic mi nie jest! Nogi nie czuję!',
    'No i siedzę. No i zajebiście.',
  ],
  trapper: [
    'Tabliczki nie było? No to teraz wiesz.',
    'Siedź tam, obiad ci zrzucimy.',
    'Ja pierdolę, to naprawdę zadziałało?',
  ],
  cutoff: ['No i którędy ja mam teraz iść?', 'Przecież tu, kurwa, była droga.', 'Dobra, to nigdzie nie idę. Też dobrze.'],
  item: ['O, dla mnie? No nie trzeba było.', 'Co to jest i czemu cieknie?', 'Bez instrukcji, kurwa. Jak zwykle.', 'Biorę, zanim się ktoś doliczy.'],
  win: ['Wszystko moje. I kto to teraz posprząta?', 'No i po wojnie. To ja idę spać.', 'Wygrałem. A diety za to jakieś są?'],
  last: ['Kawalerka to też, kurwa, państwo.', 'Małe, ale za to czynsz niski.', 'Dobra, pierdolę, idę na emeryturę.'],
};

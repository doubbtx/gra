/**
 * Co generałowie wykrzykują w dymkach. Każdy to inny wojskowy stereotyp z generals.ts.
 * Dymek czyta się w biegu, więc kwestia ma najwyżej 44 znaki. Pilnuje tego test.
 */
export type Moment = 'start' | 'kill' | 'miss' | 'die' | 'self' | 'tackle' | 'knocked' | 'back' | 'empty' | 'win';

/** Kwestie, które może powiedzieć każdy. */
export const COMMON_LINES: Record<Exclude<Moment, 'kill' | 'miss' | 'die'>, readonly string[]> = {
  start: [
    'Kto zajebał resztę amunicji?!',
    'Jeden nabój? Na całą, kurwa, wojnę?',
    'Za Ojczyznę i dodatek mieszkaniowy!',
    'Kto tu, kurwa, dowodzi?!',
    'Szeregowych brak. Sami, kurwa, generałowie.',
  ],
  self: ['Nikt tego, kurwa, nie widział.', 'Ogień własny. Bardzo, kurwa, własny.', 'Trafiony. Przez debila.'],
  tackle: ['Z bara, kurwa!', 'Z drogi, trepie!', 'Oddawaj, złodzieju!', 'Przepustkę, kurwa, masz?!'],
  knocked: ['Moja czapka, kurwa!', 'Ej! To za zasługi było!', 'Do czapki strzela, bydlak!'],
  back: [
    'Koniec L4, kurwa.',
    'W piekle też brak amunicji.',
    'Kapelan mnie, kurwa, wyrzucił.',
    'Święty Piotr kazał, kurwa, odsłużyć.',
  ],
  empty: ['Pyk. No i chuj.', 'Pusty, kurwa!', 'Pif-paf, kurwa! Padnij!'],
  win: ['Więcej czapek niż rozumu, kurwa!', 'Wygrałem wojnę. Gdzie, kurwa, premia?', 'I to na jednym naboju, kurwa!'],
};

/** Kwestie własne, w tej samej kolejności co GENERALS. */
export const OWN_LINES: Record<string, Record<'kill' | 'miss' | 'die', readonly string[]>> = {
  Klopsik: {
    kill: ['Czapka na stan, zwłoki na straty.', 'Buty też, kurwa, zdejmuj!', 'Twój mundur już sprzedałem.'],
    miss: ['Jedyny nabój, kurwa mać!', 'Wpiszę, że ukradli.'],
    die: ['Spiszcie mnie na straty…', 'I kto teraz będzie kradł?!'],
  },
  Pompa: {
    kill: ['Leż równo, kurwa!', 'Ładnie padł. Prawie w szeregu.', 'Pogrzeb z orkiestrą, nie ma za co.'],
    miss: ['Na defiladzie to działało!', 'Słońce mi, kurwa, świeciło!'],
    die: ['Tylko nie w galowy…', 'Kurwa, świeżo prasowany!'],
  },
  Kartofel: {
    kill: ['Smacznego, skurwysynu!', 'Jutro grochówka z wkładką.', 'I tak zdrowiej niż moja kuchnia.'],
    miss: ['Nosz kurwa, przesoliłem!', 'Ja pierdolę, kipi mi zupa!'],
    die: ['Grochówka… na gazie…', 'Zamiesza to, kurwa, ktoś?'],
  },
  Ogórek: {
    kill: ['Celowałem w tego drugiego!', 'Zdrowie nieboszczyka!', 'Jeden strzał, kurwa. Jak zwykle.'],
    miss: ['Który z was trzech to był?!', 'Stój prosto, kurwa! Albo ja stanę.'],
    die: ['To kac czy śmierć?', 'Nareszcie się, kurwa, wyśpię…'],
  },
  Wąsalski: {
    kill: ['Za komuny byś, kurwa, żył!', 'Tak się strzelało w siedemdziesiątym!', 'Raport wyślę do Mosk… a, kurwa.'],
    miss: ['Radziecki nabój by trafił!', 'Kiedyś to wróg, kurwa, stał!'],
    die: ['Kiedyś to się umierało…', 'Dzwońcie po sojuszników! Nie tych, kurwa!'],
  },
  Guzik: {
    kill: ['Zgon w trzech kopiach, kurwa!', 'Zgodnie z procedurą. W ryj.', 'Pieczątka i do piachu!'],
    miss: ['Następny nabój za osiem lat!', 'Kto, kurwa, wygrał ten przetarg?!'],
    die: ['Nie mam na to formularza…', 'Odwołuję się, kurwa!'],
  },
  Trąba: {
    kill: ['PADNIJ! I już, kurwa, nie powstań!', 'CZEGO LEŻYSZ?! A, no tak.', 'BACZNOŚĆ! W TRUMNIE TEŻ!'],
    miss: ['NABÓJ! DO MNIE, KURWA!', 'KTO GO, KURWA, PRZESUNĄŁ?!'],
    die: ['Spocznij… kurwa…', 'NIE POZWOLIŁEM STRZELAĆ!'],
  },
  Kapeć: {
    kill: ['Ty już masz wolne, szczęściarzu.', 'Nic osobistego, kurwa. Emerytura.', 'Jeden mniej w kolejce do ZUS-u.'],
    miss: ['Pierdolę, nie idę po niego.', 'A chuj, i tak zaraz fajrant.'],
    die: ['Dwa lata, kurwa… dwa lata…', 'ZUS się, kurwa, ucieszy…'],
  },
};

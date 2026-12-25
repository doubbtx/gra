/**
 * Co generałowie mówią w dymkach. Mają brzmieć jak ktoś, kto marudzi pod nosem, a nie jak hasło z plakatu:
 * „Wygrałem i co? Jakaś, kurwa, premia może?”.
 * Dymek czyta się w biegu, więc kwestia ma najwyżej 44 znaki. Pilnuje tego test.
 */
export type OwnMoment = 'kill' | 'miss' | 'die';
export type Moment = OwnMoment | 'start' | 'self' | 'tackle' | 'knocked' | 'back' | 'empty' | 'win';

/** Kwestie, które może powiedzieć każdy. */
export const COMMON_LINES: Record<Moment, readonly string[]> = {
  start: [
    'Jeden? No chyba was pojebało.',
    'Jeden nabój. No to żeśmy się uzbroili.',
    'Dobra, chuj, miejmy to z głowy.',
    'A reszta naboi to niby gdzie, ja się pytam?',
    'No i po chuj ja dzisiaj wstawałem.',
    'Ja to nawet śniadania nie zjadłem.',
    'I co ja mam z tym jednym, w dupę se wsadzić?',
    'Kto to, kurwa, w ogóle wymyślił?',
  ],
  kill: [
    'No i po co żeś tu lazł?',
    'O kurwa, trafiłem. No nie wierzę.',
    'I kto to teraz będzie sprzątał?',
    'Dawaj tę czapkę i nie pierdol.',
    'No i chuj, no i leży.',
    'Mówiłem, żebyś spierdalał? Mówiłem.',
    'Tobie to już i tak niepotrzebna.',
    'A mogłeś, kurwa, siedzieć w domu.',
  ],
  miss: [
    'No żesz kurwa mać!',
    'No i teraz zapierdalaj po niego, człowieku.',
    'Przecież celowałem, no!',
    'Ja pierdolę, no obok samego łba.',
    'Krzywe to jakieś, chuja się tym trafi.',
    'No i gdzie to, kurwa, poleciało?',
    'Nie no, zajebiście. Po prostu zajebiście.',
    'Dobra, nie patrzcie tak na mnie.',
  ],
  die: [
    'No i chuj, no i cześć.',
    'Ała! Pojebało cię?!',
    'No kurwa, dopiero co przyszedłem!',
    'Ja pierdolę, znowu ja?',
    'No i kto mnie teraz pozbiera?',
    'Dobra, pierdolę, nie gram.',
    'Moje plecy, kurwa!',
    'Czemu zawsze, kurwa, ja?',
  ],
  self: [
    'Nic nie mówcie. Ani, kurwa, słowa.',
    'No nie. No ja pierdolę, no nie.',
    'Ja to jednak głupi chuj jestem.',
    'Sam się, kurwa, zajebałem.',
    'Co ja odpierdalam w ogóle?',
    'To się nie liczy, nie?',
    'Tylko żonie nie mówcie.',
    'No brawo, stary. No zajebiście.',
  ],
  tackle: [
    'No suń dupę, no!',
    'Gdzie się, kurwa, pchasz, jak ja idę?',
    'Spierdalaj mi stąd z tym!',
    'Oddawaj to, bo se krzywdę zrobisz.',
    'Oczy masz w dupie czy co?',
    'I co? I chuja masz, nie nabój.',
    'Jak stoisz, kurwa, na środku!',
    'No i czego leżysz? Wstawaj.',
  ],
  knocked: [
    'Ej, ej, ej! Zostaw to, kurwa!',
    'Kurwa, tyle to zbierałem!',
    'Co ty odpierdalasz? To moje!',
    'No weź, no. Tak ładnie stały.',
    'I po chuj to ruszałeś?',
    'No i zapierdalaj to teraz pozbierać!',
    'Własnych, kurwa, nie masz?',
  ],
  back: [
    'Dobra, który to był?',
    'No i co się gapicie? Żyję.',
    'Nawet umrzeć, kurwa, nie dadzą.',
    'I znowu to samo, ja pierdolę.',
    'A tak mi tam, kurwa, dobrze było.',
    'Teraz to się wkurwiłem.',
    'Długo mnie nie było?',
  ],
  empty: [
    'A, no tak. Pusty.',
    'No i czym ja mam strzelać? Palcem?',
    'No i chuj, nie ma.',
    'Ty, poczekaj no chwilę, co?',
    'Zapomniałem, kurwa, że nie mam.',
    'Zacięło się, kurwa, czy jak?',
    'No i po chuj ja to w ogóle noszę?',
  ],
  win: [
    'Wygrałem i co? Jakaś, kurwa, premia może?',
    'No i co, i to już? I chuj, i tyle?',
    'No wygrałem. I tak mi gówno zapłacą.',
    'Dobra, to gdzie się po premię idzie?',
    'I po chuj mi teraz tyle czapek?',
    'I kto się, kurwa, nie nadaje? No kto?',
    'No, to kto dzisiaj stawia?',
    'Zajebiście. To mogę już iść do domu?',
    'Sam jestem, kurwa, w szoku.',
  ],
};

/** Kwestie własne. Klucz to nazwisko z GENERALS. */
export const OWN_LINES: Record<string, Record<OwnMoment, readonly string[]>> = {
  Klopsik: {
    kill: ['O, buty zajebiste. To ja biorę.', 'Za tę czapkę to ze dwie stówki będą.', 'Nie wierzgaj, bo mi mundur pobrudzisz!'],
    miss: ['Kurwa, a już miałem na niego kupca.', 'Dobra, chuj, wpisze się, że nie było.', 'Jeden mi został i tego żem zjebał.'],
    die: ['Tylko mi się nie wpierdalać do szafek!', 'Kluczy do magazynu, kurwa, nie oddam!', 'To nie ja brałem! A, to nie o to?'],
  },
  Pompa: {
    kill: ['Nogi razem, jak już leżysz.', 'No i chuj, i nikt nie widział, jak ładnie.', 'Tylko mi, kurwa, nie nachlap na buty.'],
    miss: ['Bo mi się rękaw, kurwa, podwinął!', 'W tym się, kurwa, nie da ręki podnieść.', 'Nikt mi nie mówił, że to trzeba umieć.'],
    die: ['Wiesz, ile to pranie kosztuje?!', 'No i cały mundur w pizdu.', 'Z tej strony źle wychodzę!'],
  },
  Kartofel: {
    kill: ['A na zupę to, kurwa, narzekałeś.', 'Trzeba było, kurwa, zjeść, jak dawałem.', 'No, jedna porcja mniej do wydania.'],
    miss: ['Ja od garów jestem, czego wy chcecie?', 'Kurwa, ręce mam całe w smalcu!', 'No to chuj, obiadu dzisiaj nie będzie.'],
    die: ['Gaz żem zostawił, ja pierdolę!', 'Niech ktoś, kurwa, ziemniaki odcedzi!', 'Jeść to przyszli, a pomóc nie ma komu.'],
  },
  Ogórek: {
    kill: ['O kurwa, to nabite było?', 'To ty nie jesteś ten drugi?', 'No to po maluchu, za kolegę.'],
    miss: ['No nie kręć się tak, kurwa!', 'Dwóch was było, to jebnąłem w środek.', 'Na trzeźwo to bym w ogóle nie trafił.'],
    die: ['Flaszka cała? Sprawdź, czy cała!', 'Ja się tylko, kurwa, położę na chwilę.', 'O kurwa, latam. Dobra, więcej nie piję.'],
  },
  Wąsalski: {
    kill: ['Kiedyś to by cię za to zamknęli.', 'I na chuj ci była ta demokracja?', 'Za moich czasów to się, kurwa, uciekało.'],
    miss: ['Kiedyś to były naboje, a nie to gówno.', 'Czterdzieści lat służby i takie gówno.'],
    die: ['Za komuny by mnie tak nie zajebali.', 'I na chuj mi to było, na starość?', 'A legitymację to sobie zostawię!'],
  },
  Guzik: {
    kill: ['I teraz przez ciebie pisz, kurwa, raport.', 'Podpisz tu tylko, że nie masz uwag.', 'Załatwione. Na fakturę czy bez?'],
    miss: ['Najtańsze były, kurwa, no to macie.', 'Miało, kurwa, samo naprowadzać!', 'A dobra, weźmie się z innej kupki.'],
    die: ['A kamizelki to miały przyjść w marcu…', 'Ja tam gówno podpisywałem, żeby nie było!', 'Kurwa, a szwagrowi obiecałem ten most.'],
  },
  Trąba: {
    kill: ['I CO SIĘ, KURWA, KŁADZIESZ?!', 'MÓWIŁEM, ŻEBYŚ STAŁ PROSTO?! MÓWIŁEM!', 'I CZEGO LEŻYSZ?! WSTAWAJ, KURWA!'],
    miss: ['CO TO, KURWA, MA BYĆ?!', 'WRACAJ MI TU, ALE W PODSKOKACH!', 'KTO SIĘ ŚMIEJE?! KTO SIĘ, KURWA, ŚMIEJE?!'],
    die: ['JAK TY DO MNIE, KURWA, STRZELASZ?!', 'JA JESZCZE, KURWA, NIE SKOŃCZYŁEM!', 'NO JA CI ZARAZ, GÓWNIARZU, DAM!'],
  },
  Kapeć: {
    kill: ['No widzisz, i masz już spokój.', 'Mnie to się nawet, kurwa, nie chciało.', 'I przez ciebie, kurwa, wstać musiałem.'],
    miss: ['Pierdolę, niech leży. Nie schylam się.', 'A chuj, młodszy niech strzela.', 'Za te pieniądze to i tak dobrze.'],
    die: ['Dwa lata mi, kurwa, zostały!', 'I tyle z tej działki, ja pierdolę.', 'To ja całe życie składki płaciłem i co?'],
  },
};

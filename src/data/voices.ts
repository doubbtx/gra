/**
 * Co generałowie mówią w dymkach. Wszystkie kwestie są zatwierdzone przez autora gry, nowe też muszą przejść ocenę.
 * Co śmieszy, a co nie, opisuje docs/DESIGN.md.
 * Dymek czyta się w biegu, więc kwestia ma najwyżej 44 znaki. Pilnuje tego test.
 */
export type OwnMoment = 'kill' | 'miss' | 'die';
export type Moment = OwnMoment | 'start' | 'self' | 'tackle' | 'knocked' | 'back' | 'empty' | 'win';

/** Kwestie, które może powiedzieć każdy. */
export const COMMON_LINES: Record<Moment, readonly string[]> = {
  start: [
    'Jeden? No chyba was pojebało.',
    'Dobra, chuj, miejmy to z głowy.',
    'No i po chuj ja dzisiaj wstawałem.',
    'Kto to, kurwa, w ogóle wymyślił?',
  ],
  kill: [
    'No i po co żeś tu lazł?',
    'O kurwa, trafiłem. No nie wierzę.',
    'I kto to teraz będzie sprzątał?',
    'Dawaj tę czapkę i nie pierdol.',
    'Tobie to już i tak niepotrzebna.',
  ],
  miss: [
    'No żesz kurwa mać!',
    'No i teraz zapierdalaj po niego, człowieku.',
    'Ja pierdolę, no obok samego łba.',
    'Krzywe to jakieś, chuja się tym trafi.',
    'Nie no, zajebiście. Po prostu zajebiście.',
  ],
  die: [
    'No i chuj, no i cześć.',
    'Dobra, pierdolę, nie gram.',
  ],
  self: [
    'Nic nie mówcie. Ani, kurwa, słowa.',
    'Ja to jednak głupi chuj jestem.',
    'Tylko żonie nie mówcie.',
  ],
  tackle: [
    'Gdzie się, kurwa, pchasz, jak ja idę?',
    'Spierdalaj mi stąd z tym!',
    'I co? I chuja masz, nie nabój.',
    'No i czego leżysz? Wstawaj.',
  ],
  knocked: [
    'Kurwa, tyle to zbierałem!',
    'Co ty odpierdalasz? To moje!',
    'No weź, no. Tak ładnie stały.',
    'Własnych, kurwa, nie masz?',
  ],
  back: [
    'Dobra, który to był?',
    'I znowu to samo, ja pierdolę.',
    'Teraz to się wkurwiłem.',
  ],
  empty: [
    'A, no tak. Pusty.',
    'No i chuj, nie ma.',
    'Ty, poczekaj no chwilę, co?',
    'Zacięło się, kurwa, czy jak?',
    'No i po chuj ja to w ogóle noszę?',
  ],
  win: [
    'No i co, i to już? I chuj, i tyle?',
    'I po chuj mi teraz tyle czapek?',
    'I kto się, kurwa, nie nadaje? No kto?',
    'No, to kto dzisiaj stawia?',
    'Zajebiście. To mogę już iść do domu?',
    'Sam jestem, kurwa, w szoku.',
  ],
};

/** Kwestie własne. Klucz to nazwisko z GENERALS. Pusta lista znaczy, że generał mówi wtedy tylko kwestie wspólne. */
export const OWN_LINES: Record<string, Record<OwnMoment, readonly string[]>> = {
  Klopsik: {
    kill: ['O, buty zajebiste. To ja biorę.', 'Za tę czapkę to ze dwie stówki będą.', 'Nie wierzgaj, bo mi mundur pobrudzisz!'],
    miss: ['Kurwa, a już miałem na niego kupca.', 'Dobra, chuj, wpisze się, że nie było.'],
    die: ['Tylko mi się nie wpierdalać do szafek!'],
  },
  Pompa: {
    kill: ['Nogi razem, jak już leżysz.', 'No i chuj, i nikt nie widział, jak ładnie.'],
    miss: ['Nikt mi nie mówił, że to trzeba umieć.'],
    die: ['No i cały mundur w pizdu.'],
  },
  Kartofel: {
    kill: ['No, jedna porcja mniej do wydania.'],
    miss: ['Kurwa, ręce mam całe w smalcu!', 'No to chuj, obiadu dzisiaj nie będzie.'],
    die: [],
  },
  Ogórek: {
    kill: ['O kurwa, to nabite było?', 'To ty nie jesteś ten drugi?', 'No to po maluchu, za kolegę.'],
    miss: ['Dwóch was było, to jebnąłem w środek.', 'Na trzeźwo to bym w ogóle nie trafił.'],
    die: [],
  },
  Wąsalski: {
    kill: ['Kiedyś to by cię za to zamknęli.', 'I na chuj ci była ta demokracja?', 'Za moich czasów to się, kurwa, uciekało.'],
    miss: ['Czterdzieści lat służby i takie gówno.'],
    die: ['Za komuny by mnie tak nie zajebali.', 'A legitymację to sobie zostawię!'],
  },
  Guzik: {
    kill: ['Podpisz tu tylko, że nie masz uwag.', 'Załatwione. Na fakturę czy bez?'],
    miss: ['A dobra, weźmie się z innej kupki.'],
    die: ['A kamizelki to miały przyjść w marcu…', 'Kurwa, a szwagrowi obiecałem ten most.'],
  },
  Trąba: {
    kill: [],
    miss: ['CO TO, KURWA, MA BYĆ?!', 'KTO SIĘ ŚMIEJE?! KTO SIĘ, KURWA, ŚMIEJE?!'],
    die: ['JA JESZCZE, KURWA, NIE SKOŃCZYŁEM!', 'NO JA CI ZARAZ, GÓWNIARZU, DAM!'],
  },
  Kapeć: {
    kill: ['No widzisz, i masz już spokój.', 'Mnie to się nawet, kurwa, nie chciało.'],
    miss: ['Pierdolę, niech leży. Nie schylam się.', 'A chuj, młodszy niech strzela.', 'Za te pieniądze to i tak dobrze.'],
    die: ['Dwa lata mi, kurwa, zostały!', 'I tyle z tej działki, ja pierdolę.', 'To ja całe życie składki płaciłem i co?'],
  },
};

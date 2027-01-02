import { COMMON_LINES, OWN_LINES } from '../../data/voices.ts';

/**
 * Które z zatwierdzonych kwestii pasują do Rajdu i kiedy. Nowych kwestii tu nie ma i nie wolno ich dopisywać:
 * tekst, którego nie ma w src/data/voices.ts, i tak nie pojawi się w grze. Pilnuje tego też test.
 * `hit` mówi ten, kto wykręcił bączka prowadzącemu, a `spun` prowadzący, który go zrobił.
 */
export type Moment = 'start' | 'hit' | 'spun' | 'win';

export const COMMON_FIT: Readonly<Record<Moment, readonly string[]>> = {
  start: ['Dobra, chuj, miejmy to z głowy.', 'No i po chuj ja dzisiaj wstawałem.', 'Kto to, kurwa, w ogóle wymyślił?', 'Dobra, kto ma mapę? Nikt? Zajebiście.', 'Gdzie tu się podpisuje, że się było?', 'Ja tu tylko za kolegę.', 'Dobra, kto komu i za co?'],
  hit: ['I kto to teraz będzie sprzątał?', 'Nic osobistego. No, trochę.', 'Dobra, następny.', 'Przepraszam. A nie, jednak nie.', 'Gdzie się, kurwa, pchasz, jak ja idę?', 'Spierdalaj mi stąd z tym!', 'Przepraszam, pan tu nie stał.', 'Ja z rozpędu. Samo poszło.'],
  spun: ['Dobra, który to był?', 'Teraz to się wkurwiłem.', 'A szło tak dobrze. No, nie szło.', 'O. To chyba we mnie.', 'Nic nie mówcie. Ani, kurwa, słowa.', 'Kto mi to w ogóle dał do ręki?', 'Zacięło się, kurwa, czy jak?', 'No żesz kurwa mać!', 'Nie no, zajebiście. Po prostu zajebiście.'],
  win: ['No i co, i to już? I chuj, i tyle?', 'I kto się, kurwa, nie nadaje? No kto?', 'No, to kto dzisiaj stawia?', 'Zajebiście. To mogę już iść do domu?', 'Sam jestem, kurwa, w szoku.'],
};

export const OWN_FIT: Readonly<Record<string, Partial<Record<Moment, readonly string[]>>>> = {
  Klopsik: { spun: ['Dobra, chuj, wpisze się, że nie było.'] },
  Pompa: { hit: ['No i chuj, i nikt nie widział, jak ładnie.'], spun: ['Nikt mi nie mówił, że to trzeba umieć.', 'Na defiladzie to nikt tak nie lata.', 'No i cały mundur w pizdu.'] },
  Kartofel: { spun: ['Kurwa, ręce mam całe w smalcu!'], start: ['Nie ma, że deszcz. Ja też moknę.'] },
  Ogórek: { spun: ['Dwóch was było, to jebnąłem w środek.'], start: ['Co to za mordy niewyspane?'], hit: ['A ty dokąd? Wojna ci się skończyła?'] },
  Wąsalski: { hit: ['Kiedyś to by cię za to zamknęli.', 'Wolniej, kurwa, bo się spocisz.'], spun: ['Czterdzieści lat służby i takie gówno.'] },
  Guzik: { hit: ['Załatwione. Na fakturę czy bez?'], spun: ['Reklamację się napisze.'] },
  Trąba: { spun: ['CO TO, KURWA, MA BYĆ?!', 'KTO SIĘ ŚMIEJE?! KTO SIĘ, KURWA, ŚMIEJE?!'], start: ['Jak skończycie, to zaczniecie od nowa.'] },
  Kapeć: { hit: ['Mnie to się nawet, kurwa, nie chciało.'], spun: ['Za te pieniądze to i tak dobrze.', 'Dwa lata mi, kurwa, zostały!', 'Jeszcze jeden taki i idę na rentę.'] },
  Szpachla: { hit: ['Nie deptać trawnika, mówiłem, kurwa.'], spun: ['To nie ja, to fabryka tak daje.', 'Nic się nie stało, mam jeszcze siedem.'] },
  Oscypek: { hit: ['Za zdjęcie płacisz, za leżenie też.'], spun: ['Halny, kurwa. Zawsze halny.', 'I znowu na dół, ja pierdolę.'] },
  Smalec: { hit: ['Proszę nie umierać w kolejce.'], spun: ['Kurwa, okulary zostały w kimś.', 'Tylko nie do naszego szpitala.'] },
  Szept: { hit: ['Mnie tu nie było. Ciebie też już nie ma.'], spun: ['Kurwa. Znaczy: bez komentarza.', 'To celowo. Nie mogę powiedzieć czemu.'] },
  Wiatrak: { hit: ['Pasy to się, kurwa, zapina.', 'Pilot na ziemi też potrafi, nie?'], spun: ['W symulatorze to siedziało.', 'Turbulencje były. Tu, nisko.'] },
  Kajak: { hit: ['Człowiek za burtą. No i niech tam siedzi.'], spun: ['Bujało. Co z tego, że na lądzie.', 'Ktoś mi, kurwa, korek wyjął.'] },
  Żurek: { hit: ['Ja tylko po zaświadczenie, przepraszam.'], spun: ['Ja tu w ogóle nie pracuję.', 'Na komisji mówiłem, że nie widzę.'] },
  Cekin: { hit: ['I proszę bardzo, finał. Kłaniamy się.'], spun: ['Fałsz. Jeden mały, kurwa, fałsz.', 'I nawet, kurwa, nikt nie klaszcze.'] },
};

const approved = new Set([...Object.values(COMMON_LINES), ...Object.values(OWN_LINES).flatMap((own) => Object.values(own))].flat());

/** Kwestie generała na daną chwilę. */
export function linesFor(general: string, moment: Moment): { own: readonly string[]; common: readonly string[] } {
  const only = (list: readonly string[] = []) => list.filter((line) => approved.has(line));
  return { own: only(OWN_FIT[general]?.[moment]), common: only(COMMON_FIT[moment]) };
}

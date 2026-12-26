import { spoken } from '../../data/clips.ts';
import { COMMON_LINES, OWN_LINES } from '../../data/voices.ts';
import type { TrapKind } from '../sim/types.ts';

/**
 * Które z zatwierdzonych kwestii pasują do Toru pułapek i kiedy. Nowych kwestii tu nie ma i nie wolno ich dopisywać:
 * tekst, którego nie ma w src/data/voices.ts, i tak nie pojawi się w grze. Pilnuje tego też test.
 */
export type Moment = 'start' | 'own' | 'win' | `caught-${TrapKind}` | `got-${TrapKind}`;
type Fit = readonly [line: string, ...moments: Moment[]];

/** Wpadł w cudzą pułapkę. */
const CAUGHT = ['caught-mine', 'caught-wire', 'caught-ice', 'caught-kettle'] as const;
/** Leży, a nie tylko się zaplątał. */
const LYING = ['caught-mine', 'caught-ice', 'caught-kettle'] as const;
/** Ktoś wpadł w jego pułapkę. */
const GOT = ['got-mine', 'got-wire', 'got-ice', 'got-kettle'] as const;

export const COMMON_FIT: readonly Fit[] = [
  ['Dobra, chuj, miejmy to z głowy.', 'start'],
  ['No i po chuj ja dzisiaj wstawałem.', 'start'],
  ['Kto to, kurwa, w ogóle wymyślił?', 'start'],
  ['Dobra, kto ma mapę? Nikt? Zajebiście.', 'start'],
  ['Gdzie tu się podpisuje, że się było?', 'start'],
  ['Ja tu tylko za kolegę.', 'start'],
  ['No żesz kurwa mać!', ...CAUGHT],
  ['Nie no, zajebiście. Po prostu zajebiście.', ...CAUGHT],
  ['Dobra, który to był?', ...CAUGHT],
  ['A szło tak dobrze. No, nie szło.', ...CAUGHT],
  ['No i chuj, no i cześć.', ...CAUGHT],
  ['Dobra, pierdolę, nie gram.', ...LYING],
  ['No dobra, to ja se poleżę.', ...LYING],
  ['Trudno. Obudźcie na obiad.', ...LYING],
  ['Zajebiście. Przynajmniej se odpocznę.', ...LYING],
  ['Starej powiedzcie, że delegacja.', 'caught-mine'],
  ['Nic nie mówcie. Ani, kurwa, słowa.', 'own'],
  ['Ja to jednak głupi chuj jestem.', 'own'],
  ['Tylko żonie nie mówcie.', 'own'],
  ['Dobra, to zostaje między nami.', 'own'],
  ['Kto mi to w ogóle dał do ręki?', 'own'],
  ['W raporcie piszcie, że wróg.', 'own'],
  ['Nie pytajcie. Sam, kurwa, nie wiem.', 'own'],
  ['No i po co żeś tu lazł?', ...GOT],
  ['Nic osobistego. No, trochę.', ...GOT],
  ['Dobra, następny.', ...GOT],
  ['Przepraszam. A nie, jednak nie.', ...GOT],
  ['I kto to teraz będzie sprzątał?', 'got-mine', 'got-kettle'],
  ['No i co, i to już? I chuj, i tyle?', 'win'],
  ['I kto się, kurwa, nie nadaje? No kto?', 'win'],
  ['No, to kto dzisiaj stawia?', 'win'],
  ['Zajebiście. To mogę już iść do domu?', 'win'],
  ['Sam jestem, kurwa, w szoku.', 'win'],
];

/** Klucz to nazwisko z GENERALS. Kogo tu nie ma, ten mówi tylko kwestie wspólne. */
export const OWN_FIT: Readonly<Record<string, readonly Fit[]>> = {
  Klopsik: [['Nie wierzgaj, bo mi mundur pobrudzisz!', 'got-wire']],
  Pompa: [
    ['Nogi razem, jak już leżysz.', 'got-mine', 'got-ice', 'got-kettle'],
    ['No i chuj, i nikt nie widział, jak ładnie.', ...GOT],
    ['No i cały mundur w pizdu.', 'caught-mine', 'caught-wire', 'caught-kettle'],
    ['Nikt mi nie mówił, że to trzeba umieć.', 'caught-ice'],
    ['Na defiladzie to nikt tak nie lata.', 'caught-mine'],
  ],
  Kartofel: [
    ['No, jedna porcja mniej do wydania.', ...GOT],
    ['Gorsze rzeczy w tej zupie pływały.', 'got-kettle'],
    ['Dobra, sami se gotujcie.', 'caught-kettle'],
    ['Zupę zamieszajcie. Albo nie, chuj z nią.', 'caught-kettle'],
    ['No to chuj, obiadu dzisiaj nie będzie.', ...LYING],
  ],
  Ogórek: [
    ['To ty nie jesteś ten drugi?', ...GOT],
    ['No to po maluchu, za kolegę.', ...GOT],
    ['O kurwa, to nabite było?', 'got-mine'],
    ['O, już zamykają?', ...LYING],
  ],
  Wąsalski: [
    ['Kiedyś to by cię za to zamknęli.', ...GOT],
    ['Za moich czasów to się, kurwa, uciekało.', ...GOT],
    ['Za komuny by mnie tak nie zajebali.', ...LYING],
    ['Czterdzieści lat służby i takie gówno.', ...CAUGHT],
  ],
  Guzik: [
    ['Załatwione. Na fakturę czy bez?', ...GOT],
    ['Reklamację się napisze.', ...CAUGHT],
    ['A kamizelki to miały przyjść w marcu…', 'caught-mine'],
  ],
  Trąba: [
    ['KTO CI POZWOLIŁ UMIERAĆ?!', 'got-mine'],
    ['CO TO, KURWA, MA BYĆ?!', ...CAUGHT],
    ['KTO SIĘ ŚMIEJE?! KTO SIĘ, KURWA, ŚMIEJE?!', 'own'],
    ['JA JESZCZE, KURWA, NIE SKOŃCZYŁEM!', ...LYING],
    ['NO JA CI ZARAZ, GÓWNIARZU, DAM!', ...CAUGHT],
  ],
  Kapeć: [
    ['No widzisz, i masz już spokój.', ...GOT],
    ['Mnie to się nawet, kurwa, nie chciało.', ...GOT],
    ['Dwa lata mi, kurwa, zostały!', ...LYING],
    ['I tyle z tej działki, ja pierdolę.', 'caught-mine', 'caught-kettle'],
  ],
};

const COMMON_APPROVED = new Set<string>(Object.values(COMMON_LINES).flat());
const pick = (fits: readonly Fit[], approved: ReadonlySet<string>, moment: Moment) =>
  fits.filter(([line, ...moments]) => approved.has(line) && moments.includes(moment)).map(([line]) => line);

/** Kwestie generała na daną chwilę: własne i wspólne. Tylko te, które nadal są w src/data/voices.ts i które ma nagrane. */
export function linesFor(general: string, moment: Moment): { own: string[]; common: string[] } {
  const approved = new Set<string>(Object.values(OWN_LINES[general] ?? {}).flat());
  const said = (lines: string[]) => [...spoken(general, lines)];
  return { own: said(pick(OWN_FIT[general] ?? [], approved, moment)), common: said(pick(COMMON_FIT, COMMON_APPROVED, moment)) };
}

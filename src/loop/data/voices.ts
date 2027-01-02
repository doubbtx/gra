import { COMMON_LINES, OWN_LINES } from '../../data/voices.ts';

/**
 * Które z zatwierdzonych kwestii pasują do Pętli i kiedy. Nowych kwestii tu nie ma i nie wolno ich dopisywać:
 * tekst, którego nie ma w src/data/voices.ts, i tak nie pojawi się w grze. Pilnuje tego też test.
 * `lost` to chwila, w której ktoś wytrącił generałowi ciężką skrzynię albo ukradł mu ją z palety.
 */
export type Moment = 'start' | 'again' | 'lost' | 'win';

export const COMMON_FIT: Readonly<Record<Moment, readonly string[]>> = {
  start: ['Dobra, chuj, miejmy to z głowy.', 'No i po chuj ja dzisiaj wstawałem.', 'Kto to, kurwa, w ogóle wymyślił?', 'Gdzie tu się podpisuje, że się było?', 'Ja tu tylko za kolegę.', 'Dobra, kto komu i za co?'],
  again: ['I znowu to samo, ja pierdolę.', 'Dobra, na czym skończyliśmy?'],
  lost: ['Kurwa, tyle to zbierałem!', 'Co ty odpierdalasz? To moje!', 'Własnych, kurwa, nie masz?', 'No i od nowa, ja pierdolę.'],
  win: ['No i co, i to już? I chuj, i tyle?', 'I kto się, kurwa, nie nadaje? No kto?', 'No, to kto dzisiaj stawia?', 'Zajebiście. To mogę już iść do domu?', 'Sam jestem, kurwa, w szoku.'],
};

export const OWN_FIT: Readonly<Record<string, Partial<Record<Moment, readonly string[]>>>> = {
  Klopsik: { lost: ['Kurwa, a już miałem na niego kupca.', 'Dobra, wpiszę, że myszy zjadły.'] },
  Guzik: { lost: ['A dobra, weźmie się z innej kupki.', 'Reklamację się napisze.'] },
  Trąba: { lost: ['CO TO, KURWA, MA BYĆ?!'], start: ['Jak skończycie, to zaczniecie od nowa.'] },
  Kapeć: { lost: ['Pierdolę, niech leży. Nie schylam się.'] },
  Kartofel: { lost: ['Kto to tak spierdolił? Przyznać się!'] },
  Szpachla: { lost: ['To nie ja, to fabryka tak daje.'] },
  Oscypek: { lost: ['I znowu na dół, ja pierdolę.'] },
  Szept: { lost: ['Kurwa. Znaczy: bez komentarza.'] },
  Wiatrak: { lost: ['Części miały być we wtorek. W którym, kurwa?'] },
  Żurek: { lost: ['Ja tu w ogóle nie pracuję.', 'Mnie tu miało być na godzinę.'] },
};

const approved = new Set([...Object.values(COMMON_LINES), ...Object.values(OWN_LINES).flatMap((own) => Object.values(own))].flat());

/** Kwestie generała na daną chwilę. */
export function linesFor(general: string, moment: Moment): { own: readonly string[]; common: readonly string[] } {
  const only = (list: readonly string[] = []) => list.filter((line) => approved.has(line));
  return { own: only(OWN_FIT[general]?.[moment]), common: only(COMMON_FIT[moment]) };
}

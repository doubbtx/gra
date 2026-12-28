import type { Kind } from './rules.ts';

/** Słowa w odmianie, której wymagają zdania z instrukcji. */
const COLOR = [
  { one: 'czerwony', of: 'czerwonego', two: 'czerwone', her: 'czerwona', tool: 'czerwoną' },
  { one: 'niebieski', of: 'niebieskiego', two: 'niebieskie', her: 'niebieska', tool: 'niebieską' },
  { one: 'żółty', of: 'żółtego', two: 'żółte', her: 'żółta', tool: 'żółtą' },
  { one: 'biały', of: 'białego', two: 'białe', her: 'biała', tool: 'białą' },
] as const;
const NTH = ['pierwszy', 'drugi', 'trzeci'] as const;
const STICKER = ['czaszka', 'kotwica', 'słońce', 'grzyb'] as const;
/** Napisy na dużym guziku. */
const WORD = ['NIE DOTYKAĆ', 'WCISNĄĆ', 'OBIAD', 'ALARM'] as const;

export const TEXTS = {
  title: 'Rozbrajanie bomby',
  lead: 'Obracaj bombę i rozbrajaj klapki w dowolnej kolejności. Co z którą zrobić, mówi instrukcja, ale każdy wzór bomby ma w niej osobną stronę. Klapka to 2 punkty i psikus, a cała bomba jeszcze 3. Potem dostajesz następną. Pomyłka zabiera 10 sekund z budzika. Wybuch zabiera tylko czas.',
  controls: [
    { keys: ['Mysz'], text: 'tnij, kręć, wciskaj i obracaj bombę' },
    { keys: ['A', 'D'], text: 'następny bok' },
    { keys: ['Q', 'E'], text: 'strony instrukcji, także kółkiem' },
    { keys: ['1', '2', '3'], text: 'wybierz psikus i kliknij w generała' },
  ],
  columns: { hits: 'Klapki', bombs: 'Bomby', falls: 'Wybuchy' },

  // Na bombie
  model: (model: number) => ['wz. 44', 'wz. 56'][model]!,
  serial: (letters: string, digits: readonly number[]) => `${letters} ${digits.join('')}`,
  lamp: 'KONTROLKA',
  cells: 'BATERIE',
  ok: 'OK',
  words: WORD,
  colors: COLOR.map(({ her }) => her),
  empty: ['Tu nic', 'nie ma'],
  emptySmall: 'sprawdzone, saper Wąs',

  // Instrukcja
  book: 'Instrukcja',
  page: (n: number) => `strona ${n}`,
  contents: 'Spis treści',
  contentsHow: 'Wzór bomby jest na tabliczce. Strona od innego wzoru kłamie.',
  names: { wires: 'Kable', dial: 'Pokrętło', signs: 'Znaki', button: 'Guzik', levers: 'Wajchy', crank: 'Korba' } satisfies Record<Kind, string>,
  others: 'Inne',
  facts: {
    odd: 'Numer kończy się cyfrą nieparzystą',
    even: 'Numer kończy się cyfrą parzystą',
    lamp: 'Kontrolka świeci',
    nolamp: 'Kontrolka nie świeci',
    cells: (n: number) => `Baterii jest ${n} lub więcej`,
    sticker: (n: number) => `Na naklejce jest ${STICKER[n]}`,
  },
  wires: {
    how: 'Licz od góry. Przetnij tylko jeden. Liczy się pierwsza zasada, która pasuje.',
    none: (color: number) => `Nie ma ${COLOR[color]!.of}`,
    two: (color: number) => `Są dokładnie dwa ${COLOR[color]!.two}`,
    first: (color: number) => `Pierwszy jest ${COLOR[color]!.one}`,
    last: (color: number) => `Ostatni jest ${COLOR[color]!.one}`,
    other: 'Nic nie pasuje',
    nth: (n: number) => `tnij ${NTH[n]}`,
    end: 'tnij ostatni',
    firstOf: (color: number) => `tnij pierwszy ${COLOR[color]!.one}`,
    lastOf: (color: number) => `tnij ostatni ${COLOR[color]!.one}`,
  },
  dial: {
    how: 'Policz, ustaw liczbę i wciśnij OK.',
    start: { first: 'Weź pierwszą cyfrę numeru', last: 'Weź ostatnią cyfrę numeru', cells: 'Policz baterie' },
    add: (n: number) => `dodaj ${n}`,
    always: 'Zawsze',
    end: 'Wyszło ponad 9? Zostaje tylko ostatnia cyfra.',
  },
  signs: { how: 'Znajdź kolumnę, w której są wszystkie cztery znaki. Wciskaj je od góry.' },
  button: {
    how: 'Wciśnij i trzymaj, aż zapali się lampka. Puść, gdy na końcu budzika będzie:',
    word: (word: number) => `Na guziku pisze „${WORD[word]}”`,
    always: (n: number) => `zawsze puszczaj przy ${n}`,
  },
  levers: {
    how: 'Każda wajcha osobno. Potem OK.',
    lit: 'Świeci',
    dark: 'Nie świeci',
    star: 'z gwiazdką',
    plain: 'bez gwiazdki',
    up: 'w górę',
    down: 'w dół',
    fact: 'patrz niżej',
    then: 'w górę',
    otherwise: 'Inaczej: w dół',
  },
  crank: {
    how: 'Kręć bez puszczania. Puścisz, to znaczy, że gotowe.',
    turns: (add: number) => (add ? `Obroty: liczba baterii plus ${add}` : 'Obroty: tyle, ile baterii'),
    more: (n: number) => `${n} więcej`,
    way: (right: boolean) => (right ? 'Kręć w prawo' : 'Kręć w lewo'),
    swap: (color: number, right: boolean) => `Z ${COLOR[color]!.tool} gałką ${right ? 'w prawo' : 'w lewo'}`,
  },
  jokes: [
    { title: 'Gdy bomba wybuchnie', lines: ['Nie panikować.', 'Na poprzedni punkt jest już za późno.', 'Pozamiatać po sobie. Sprzątaczka jest jedna.'] },
    { title: 'Kiełbasa po sapersku', lines: ['Kiełbasę pokroić w kostkę.', 'Bomby nie kroić.', 'Dusić na małym ogniu, z dala od punktu drugiego.'] },
    { title: 'Notatki poprzednika', lines: ['Czerwony.', 'Na pewno czerwony.', 'Zawsze jest czerwo'] },
    { title: 'Errata', lines: ['W wydaniu z 1953 roku na stronie 7 zamiast „przeciąć” miało być „nie przecinać”.', 'Drukarnia przeprasza Wydział III, a w zasadzie to, co z niego zostało.', 'W tym wydaniu błąd poprawiono.'] },
  ],
  torn: (who: string) => `Tę stronę ma teraz ${who}`,
  tornBack: (seconds: number) => `Odda za ${seconds} s`,

  // Psikusy
  pranks: 'Psikusy',
  prankNames: ['Zabierz 10 sekund', 'Wyrwij stronę', 'Zgaś lampę'],
  prankShort: ['−10 s', 'wyrwij stronę', 'zgaś lampę'],
  prankHow: 'Kliknij w generała',
  prankNone: 'Rozbrój klapkę, a dostaniesz psikusa',
  safe: 'chwila spokoju',

  // W trakcie
  start: 'Rozbrajaj!',
  defused: 'Rozbrojona!',
  boom: 'Łubudu!',
  coming: 'Już niosą następną',
  sick: 'Grochówka była nieświeża. Siedzisz w latrynie, a Twoja bomba już tyka.',
  wrong: 'Źle! Bomba iskrzy, zaczekaj chwilę',
  loss: '−10 s',
  shield: 'Bezpiecznik uratował sprawę',
  last: 'Ostatnie 15 sekund!',
  hitMe: [(who: string) => `${who} zabiera Ci 10 sekund`, (who: string) => `${who} wyrywa Ci stronę`, (who: string) => `${who} gasi Ci lampę`],
  waiting: 'czeka na bombę',
  sooty: 'kaszle',
  dark: 'po ciemku',
  search: 'szuka strony',
} as const;

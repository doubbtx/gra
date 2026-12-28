import { KINDS } from './things.ts';

/** Wszystkie teksty Chowanego w graty. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Chowany w graty',
  lead: 'Jedna osoba szuka, a reszta udaje beczki, worki i kible. Każdy szuka raz.',
  scoring: 'Kwatermistrz dostaje 2 punkty za znalezionego, ale strzał w prawdziwy grat zacina mu broń na 2 sekundy. Schowany dostaje punkt za każdą przetrwaną jedną trzecią rundy i punkt, gdy zagwiżdże tuż przy kwatermistrzu. Znaleziony biega i kopie graty: gdy kwatermistrz strzeli w kopnięty, też jest punkt.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'chodzenie' },
    { keys: ['Mysz'], text: 'rozglądanie się' },
    { keys: ['Lewy przycisk'], text: 'strzał, przebranie albo kopniak' },
    { keys: ['Spacja'], text: 'gwizd, gdy jesteś schowany' },
  ],
  difficulty: { easy: 'Rezerwiści', normal: 'Zawodowi', hard: 'Komandosi' },
  round: (now: number, all: number) => `Runda ${now} z ${all}`,
  youSeek: 'Ty szukasz',
  someoneSeeks: (who: string) => `Szuka ${who}`,
  hideNow: 'Chowaj się!',
  go: 'Szukaj!',
  coming: 'Idzie!',
  photo: 'Magazyn przed inwentaryzacją. Zapamiętaj, co gdzie stoi',
  list: 'Spis z natury',
  hints: {
    hide: 'Kliknij grat, żeby się w niego zamienić, i stań tam, gdzie nikogo nie zdziwi',
    still: 'Stój. Gdy się ruszasz, spod grata widać buty',
    sing: 'Spacja: gwizdnij mu za plecami i weź punkt',
    seek: 'Strzel w grat, którego wcześniej tu nie było',
    found: 'Kopnij grat. Może kwatermistrz się nabierze',
  },
  turnInto: (kind: string) => `Zmień się: ${kind}`,
  kick: 'Kopnij',
  whistle: 'Gwizd',
  near: 'Blisko! +1',
  self: 'Wyrwie Ci się za',
  hidden: (n: number) => `Schowanych: ${n}`,
  fine: 'Zacięta!',
  foundYou: 'Mają Cię! Teraz kop graty',
  found: (who: string) => `${who} wpada! +2`,
  tipped: 'Nabrał się na Twój kopniak! +1',
  betrayed: (who: string) => `Zdradza Cię ${who}`,
  pellet: 'Dostajesz śrutem',
  showAll: 'Wszyscy znalezieni!',
  show: 'Koniec chowania',
  columns: { finds: 'Znalezieni', cheek: 'Gwizdy', tips: 'Nabrani', caught: 'Wpadki' },
  /** Napisy w magazynie. */
  signs: { store: 'MAGAZYN NR 3', count: 'INWENTARYZACJA', leave: 'NIE WYNOSIĆ', smoke: 'ZAKAZ PALENIA', lost: 'BRAKUJE 1 KIBLA' },
} as const;
export const nameOf = (kind: number): string => KINDS[kind]!.name;

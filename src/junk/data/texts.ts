import { KINDS, LOOT } from './things.ts';

/** „Kapeć, Guzik i Pompa”. */
const list = (who: readonly string[]): string => [who.slice(0, -1).join(', '), ...who.slice(-1)].filter(Boolean).join(' i ');

/** Wszystkie teksty Chowanego w graty. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Chowany w graty',
  lead: 'Przebierz się za grat, bierz pod siebie spirytus i konserwy i wynoś je oknem. Reszta pilnuje ze śrutówkami.',
  scoring: 'Spirytus i konserwa to po 1 punkcie, a kiełbasa generała 3, ale dopiero za oknem. Kwatermistrz dostaje 2 punkty za znalezionego i tyle, ile wart był jego łup. Strzał w prawdziwy grat zacina broń na 3 sekundy. Znaleziony po 6 sekundach wraca oknem jako inny grat. Każdy szuka raz.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'chodzenie. Łup bierzesz, gdy na nim staniesz' },
    { keys: ['Mysz'], text: 'rozglądanie się' },
    { keys: ['Lewy przycisk'], text: 'strzał, przebranie albo kopniak w kolegę' },
    { keys: ['Spacja'], text: 'gwizd. Blisko kwatermistrza daje punkt' },
  ],
  round: (now: number, all: number) => `Runda ${now} z ${all}`,
  places: ['Magazyn', 'Kuchnia', 'Kancelaria generała', 'Magazyn bez prądu'],
  youSeek: 'Ty pilnujesz',
  seekers: (who: readonly string[]) => (who.length > 1 ? `Pilnują ${list(who)}` : `Pilnuje ${who[0]}`),
  withYou: (who: readonly string[]) => `${who.length > 1 ? 'Pilnują' : 'Pilnuje'} też ${list(who)}`,
  hideNow: 'Udawaj grat!',
  go: 'Pilnuj!',
  coming: 'Idą!',
  photo: ['Magazyn przed inwentaryzacją', 'Kuchnia przed inwentaryzacją', 'Kancelaria przed inwentaryzacją', 'Ten sam magazyn, tylko korki wywaliło'],
  remember: 'Zapamiętaj, co gdzie stoi',
  list: 'Spis z natury',
  hints: {
    hide: 'Kliknij grat, żeby się w niego zamienić, i stań blisko łupu',
    steal: 'Stań na łupie, a potem dotrzyj do okna. Gdy ktoś patrzy, stój',
    full: 'Masz łup. Wynieś go przez okno',
    seek: 'Strzelaj w graty, które się ruszają albo których tu nie było',
    out: 'Jesteś za oknem. Zaraz wracasz jako inny grat',
  },
  turnInto: (kind: string) => `Zmień się: ${kind}`,
  kick: 'Kopnij kolegę',
  whistle: 'Gwizd',
  near: 'Blisko! +1',
  still: 'Nie wytrzymasz za',
  pockets: 'Pod spodem',
  exit: 'Okno',
  gained: (points: number) => `Ta runda: ${points}`,
  picked: LOOT.map((l) => `${l.name}${l.worth > 1 ? '!' : ''}`),
  fine: 'Zacięta!',
  foundYou: (who: string) => `Dopada Cię ${who}`,
  found: (who: string, points: number) => `${who} wpada! +${points}`,
  outNow: (points: number) => `Wyniesione! +${points}`,
  kickedYou: (who: string, lost: boolean) => (lost ? `${who} wykopuje Ci łup!` : `Kopie Cię ${who}!`),
  pellet: 'Dostajesz śrutem od kolegi',
  show: 'Koniec zmiany',
  columns: { finds: 'Znalezieni', stole: 'Wyniesione', cheek: 'Gwizdy', caught: 'Wpadki' },
  /** Napisy na ścianach: nad drzwiami, naprzeciwko, po bokach i za plecami. */
  signs: [
    { door: 'MAGAZYN NR 3', front: 'INWENTARYZACJA', left: 'NIE WYNOSIĆ', right: 'BRAKUJE 1 KIBLA', near: 'ZAKAZ PALENIA' },
    { door: 'KUCHNIA', front: 'DZIŚ: GROCHÓWKA', left: 'WCZORAJ: GROCHÓWKA', right: 'NIE PRÓBOWAĆ', near: 'MYJ RĘCE' },
    { door: 'KANCELARIA', front: 'TU SIĘ MYŚLI', left: 'PROSZĘ NIE PUKAĆ', right: 'DECYZJE PO OBIEDZIE', near: 'CISZA' },
    { door: 'MAGAZYN NR 3', front: 'INWENTARYZACJA', left: 'NIE WYNOSIĆ', right: 'KORKI: SZUKAĆ U SĄSIADA', near: 'ZAKAZ PALENIA' },
  ],
} as const;
export const nameOf = (kind: number): string => KINDS[kind]!.name;

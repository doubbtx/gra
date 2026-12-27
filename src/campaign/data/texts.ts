import { GENERALS } from '../../data/generals.ts';
import type { CampaignEvent } from '../sim/types.ts';
import { ITEMS } from './items.ts';
import { PROVINCE_NAMES } from './map.ts';
import { MINIGAMES } from './minigames.ts';
import { CAMPAIGN } from './rules.ts';

/** Odmiana po liczebniku: 1 atak, 2 ataki, 5 ataków. */
export function count(n: number, one: string, few: string, many: string): string {
  const last = n % 10;
  const teen = n % 100 > 10 && n % 100 < 20;
  return `${n} ${n === 1 ? one : last > 1 && last < 5 && !teen ? few : many}`;
}
export const attacksText = (n: number): string => count(n, 'atak', 'ataki', 'ataków');
export const landText = (n: number): string => count(n, 'prowincja', 'prowincje', 'prowincji');

export const RULES_TEXT: readonly string[] = [
  'Minigra rozdaje ataki: zwycięzca ma 3, górna połowa 2, reszta 1.',
  'Pusta prowincja kosztuje 1 atak. Cudza też, chyba że stoi na niej płot. Wtedy kosztuje 2.',
  'Płot wyrasta na Twojej prowincji, gdy przez całą rundę nikt na nią nie wszedł.',
  'Wszyscy wydają rozkazy naraz. Potem rusza najpierw ostatni z minigry, a zwycięzca na końcu.',
  'Kto na koniec rundy trzyma prowincję ze skrzynią, dostaje z niej przedmiot.',
  `Po minigrze każdy dostaje żołd. Kto ma ziemię przy sklepie, może przed następną kupić jedną rzecz. Właściciel sklepu bierze ${CAMPAIGN.tax} zł haraczu.`,
  `Po ${CAMPAIGN.rounds} rundach wygrywa największe państwo. Stolicy nie da się stracić.`,
  'Na koniec są trzy złote medale: za minigry, za podboje i za trafianie rywali. Każdy liczy się jak jedna prowincja.',
];

export const TEXTS = {
  title: 'Za dużo generałów',
  lead: 'Minigra, wojna o prowincje i następna minigra. Kto po ośmiu rundach ma najwięcej ziemi i medali, ten wygrywa.',
  whoAreYou: 'Twój generał',
  dress: 'Zrób własnego generała',
  redress: 'Przebierz własnego generała',
  howMany: 'Ilu graczy',
  rivals: 'Rywale',
  practice: 'Sama minigra, bez mapy',
  start: 'Zaczynamy',
  rules: 'Zasady',
  drawing: 'Losujemy minigrę',
  ordered: 'Rozkaz dzienny',
  play: 'Gramy',
  draw: 'Losuj wynik',
  needKeyboard: 'Do minigier potrzeba klawiatury i myszy. Bez nich losujemy wynik.',
  backToMap: 'Na mapę',
  backToMenu: 'Koniec treningu',
  ready: 'Wydaj rozkazy',
  undo: 'Cofnij',
  faster: 'Przyspiesz',
  again: 'Jeszcze raz',
  menu: 'Menu',
  noItems: 'Nie masz przedmiotów. Leżą w skrzyniach na mapie.',
  cancel: 'Anuluj',
  pickMinigame: 'W co gracie w następnej rundzie?',
  broken: 'Mapa potrzebuje grafiki 3D (WebGL), a ta przeglądarka jej nie włączyła. Spróbuj w innej przeglądarce.',
} as const;

/** Sklepy przed minigrą. */
export const SHOP = {
  money: (n: number) => `${n} zł`,
  have: (n: number) => `Masz ${n} zł. Możesz kupić jedną rzecz.`,
  poor: (n: number) => `Masz ${n} zł. Na nic nie starczy.`,
  far: (n: number) => `Masz ${n} zł. Do sklepu wejdziesz, gdy zajmiesz ziemię obok.`,
  tax: (name: string) => `Haracz bierze ${name}.`,
  victim: 'Kto ma ją zjeść?',
  full: 'Masz pełne ręce.',
  eats: (names: string) => `Zepsutą grochówkę je: ${names}`,
  shop: (name: string) => `Sklep: ${name}`,
} as const;

/** Apel na koniec wojny. */
export const APEL = {
  title: 'Apel końcowy',
  lead: 'Tyle płyt, ile prowincji. Teraz medale.',
  comfort: 'Na pocieszenie',
  gold: 'Złoty medal i jedna prowincja',
  goesTo: 'Dostaje go...',
  youWin: 'Wygrywasz wojnę',
  wins: (name: string) => `Wojnę wygrywa ${name}`,
  score: (land: number, gold: number) => (gold ? `${landText(land)} i ${count(gold, 'złoty medal', 'złote medale', 'złotych medali')}` : landText(land)),
  land: 'Prowincje',
  medals: 'Medale',
  total: 'Razem',
  ties: 'Złoty medal liczy się jak prowincja. Przy remisie wyżej jest ten, komu lepiej poszła ostatnia minigra.',
} as const;

/** Granie ze znajomymi. */
export const ONLINE = {
  open: 'Zagraj ze znajomymi',
  connecting: 'Łączymy się z serwerem',
  waking: 'Serwer spał i właśnie się budzi. To trwa najwyżej minutę.',
  title: 'Poczekalnia',
  lead: 'Wyślij znajomym link. Kto go otworzy, ten jest w pokoju.',
  nick: {
    title: 'Twój nick',
    lead: 'Zobaczą go wszyscy: przy punktach, na mapie i nad Twoim generałem.',
    label: 'Nick, najwyżej 12 znaków',
    create: 'Załóż pokój',
    join: 'Wchodzę',
    rename: 'Zapisz',
    change: 'Zmień nick',
    wrong: 'Wpisz nick, najwyżej 12 znaków. Może mieć litery, cyfry, spacje, kropki, myślniki, podkreślenia i apostrofy.',
  },
  copy: 'Kopiuj link',
  copied: 'Skopiowane',
  people: (n: number) => `W pokoju: ${count(n, 'osoba', 'osoby', 'osób')}`,
  bots: (n: number) => (n > 0 ? `Do składu dołączy ${count(n, 'bot', 'boty', 'botów')}.` : 'Komplet, bez botów.'),
  you: 'Ty',
  host: 'zakłada',
  changed: 'Ten kolor już ktoś ma, więc dostajesz inny.',
  hostStarts: (name: string) => `Zaczyna ten, kto założył pokój: ${name}.`,
  leave: 'Wyjdź z pokoju',
  ready: 'Gotowe',
  waitFor: (ready: number, all: number) => `Gotowi: ${ready} z ${all}`,
  waiting: 'Czekamy na resztę',
  ordersSent: 'Rozkazy wysłane.',
  stillPlaying: 'Reszta jeszcze gra.',
  lost: 'Zgubiliśmy połączenie. Wracamy na Twoje miejsce.',
  again: 'Jeszcze raz w tym składzie',
  refused: {
    missing: 'Nie ma takiego pokoju. Może wszyscy już wyszli? Poproś o nowy link albo załóż własny pokój.',
    full: 'Pokój jest pełny. Mieści osiem osób.',
    playing: 'W tym pokoju wojna już trwa. Poczekaj, aż skończą, i otwórz link jeszcze raz.',
    version: 'Gra właśnie się zmieniła. Odśwież stronę, a jeśli to nie pomoże, spróbuj za kilka minut.',
    busy: 'Na serwerze nie ma już miejsca. Spróbuj za kilka minut.',
    offline: 'Serwer nie odpowiada. Z botami zagrasz bez niego.',
  },
} as const;

type Names = { player: (id: number) => string; victim: (id: number) => string; place: (id: number) => string };

/** Jedno zdanie o tym, co właśnie widać na mapie. */
export function describe(event: CampaignEvent, { player, victim, place }: Names): string {
  switch (event.type) {
    case 'take':
      if (event.from < 0) return `${player(event.player)} zajmuje: ${place(event.province)}`;
      return `${player(event.player)} okrada ${victim(event.from)}: ${place(event.province)}`;
    case 'breach':
      return `${player(event.player)} rozwala płot: ${place(event.province)}`;
    case 'blocked':
      return `${player(event.player)} odbija się od tarczy: ${place(event.province)}`;
    case 'trapped':
      return `${player(event.player)} wpada w pułapkę: ${place(event.province)}${event.lost ? `. Przepada jeszcze ${attacksText(event.lost)}` : ''}`;
    case 'cutoff':
      return `${player(event.player)} nie ma już skąd zaatakować: ${place(event.province)}`;
    case 'item':
      return `${player(event.player)} otwiera skrzynię: ${ITEMS[event.item].name}`;
    case 'full':
      return `${player(event.player)} ma pełne ręce. Skrzynia czeka: ${place(event.province)}`;
    case 'choice':
      return `${player(event.player)} wybiera następną minigrę: ${MINIGAMES[event.minigame]!.name}`;
    default:
      return '';
  }
}

export const placeName = (key: string): string => PROVINCE_NAMES[key]!;
export const generalName = (general: number): string => GENERALS[general]!.name;

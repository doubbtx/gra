import { GENERALS } from '../../data/generals.ts';
import type { Army, Building, CampaignEvent, Order, Task } from '../sim/types.ts';
import { PROVINCE_NAMES } from './map.ts';
import { CAMPAIGN } from './rules.ts';
import { TASKS } from './tasks.ts';

/** Odmiana po liczebniku: 1 czołg, 2 czołgi, 5 czołgów. */
export function count(n: number, one: string, few: string, many: string): string {
  const last = n % 10;
  const teen = n % 100 > 10 && n % 100 < 20;
  return `${n} ${n === 1 ? one : last > 1 && last < 5 && !teen ? few : many}`;
}
export const landText = (n: number): string => count(n, 'prowincja', 'prowincje', 'prowincji');
export const powerText = (n: number): string => count(n, 'punkt', 'punkty', 'punktów');
/** Wojsko słowami, na przykład „3 żołnierzy i 1 czołg”. */
export const armyText = ({ soldiers, tanks }: Army): string =>
  [...(soldiers || !tanks ? [soldiers || tanks ? count(soldiers, 'żołnierz', 'żołnierze', 'żołnierzy') : 'brak'] : []), ...(tanks ? [count(tanks, 'czołg', 'czołgi', 'czołgów')] : [])].join(' i ');

const { units, power, build, fort, ground, factoryPay, barracksGive } = CAMPAIGN;

export const RULES_TEXT: readonly string[] = [
  'Minigra daje pieniądze: za lepsze miejsce więcej, ale każdy coś dostaje.',
  `Potem wydajesz ${CAMPAIGN.orders} rozkazy: budujesz, rekrutujesz albo maszerujesz. Wszyscy robią to naraz i w tajemnicy.`,
  `Fabryka zarabia ${factoryPay} zł na rundę, koszary dają ${barracksGive} żołnierzy, a fortyfikacje dokładają obronie ${fort}. Budynki można zdobyć.`,
  `Żołnierz ma siłę ${units.soldier.attack}. Czołg ma ${units.tank.attack} w ataku i ${units.tank.defence} w obronie. Każda prowincja sama broni się z siłą ${ground}.`,
  'W bitwie wygrywa większa siła, a przy równej obrońca. Przegrany traci wszystkich, a zwycięzca połowę tego, co miał przegrany.',
  'Po swojej ziemi wojsko przejdzie wszędzie, a atakuje przez granicę. Stolicy nikt nie zabierze.',
  'Najpierw bije się ostatni z minigry, a na końcu zwycięzca, więc wchodzi na gotowe.',
  `Każdy ma tajne zadanie za ${CAMPAIGN.task.pay} zł. Duża armia i każda kolejna fabryka kosztują coraz więcej.`,
  `Wygrywa najpotężniejszy: prowincja to ${power.land} punkty, fabryka, zadanie i wygrana minigra po ${power.factory}, wygrana bitwa ${power.battle}, a złoty medal na koniec ${power.medal}.`,
];

export const TEXTS = {
  title: 'Za dużo generałów',
  lead: 'Minigra, tajne rozkazy i wojna. Kto po ośmiu rundach ma najpotężniejsze państwo, ten wygrywa.',
  whoAreYou: 'Twój generał',
  dress: 'Zrób własnego generała',
  redress: 'Przebierz własnego generała',
  howMany: 'Ilu graczy',
  rivals: 'Rywale',
  practice: 'Sama minigra, bez mapy',
  start: 'Zaczynamy',
  rules: 'Zasady',
  drawing: 'Losujemy minigrę',
  play: 'Gramy',
  draw: 'Losuj wynik',
  backToMap: 'Na mapę',
  backToMenu: 'Koniec treningu',
  ready: 'Gotowe',
  undo: 'Cofnij',
  faster: 'Przyspiesz',
  again: 'Jeszcze raz',
  menu: 'Menu',
  cancel: 'Anuluj',
  broken: 'Mapa potrzebuje grafiki 3D (WebGL), a ta przeglądarka jej nie włączyła. Spróbuj w innej przeglądarce.',
} as const;

/** Budynki: nazwa, w dwóch słowach co dają i pełny opis. */
export const BUILDINGS: Readonly<Record<Building | 'fort', { name: string; short: string; how: string }>> = {
  factory: { name: 'Fabryka', short: `+${factoryPay} zł co rundę`, how: `Zarabia ${factoryPay} zł co rundę. Następna będzie o ${build.more} zł droższa.` },
  barracks: { name: 'Koszary', short: `+${barracksGive} ludzi co rundę`, how: `Co rundę ${barracksGive} żołnierzy za darmo. Tu też stają rekruci.` },
  fort: { name: 'Fortyfikacje', short: `obrona +${fort}`, how: `Obrona większa o ${fort}. Padają razem z prowincją.` },
};
export const UNITS = {
  soldier: { name: 'Żołnierze', short: `siła ${units.soldier.attack}`, how: `Siła ${units.soldier.attack} w ataku i w obronie.` },
  tank: { name: 'Czołgi', short: `atak ${units.tank.attack}, obrona ${units.tank.defence}`, how: `Siła ${units.tank.attack} w ataku i ${units.tank.defence} w obronie.` },
} as const;

/** Wydawanie rozkazów. */
export const WAR = {
  start: 'Twoje państwo',
  hint: 'Kliknij swoją prowincję, żeby budować i rekrutować, albo cudzą, żeby ją zaatakować.',
  full: 'Wszystkie rozkazy wydane. Możesz je jeszcze skreślić na liście obok.',
  /** Bez obrony to stolica. */
  garrison: (army: Army, defence: number) => `Wojsko: ${armyText(army)}. ${defence ? `Obrona ${defence}.` : 'Stolica, nikt jej nie zabierze.'}`,
  move: 'Wyślij',
  moveHow: 'na inną prowincję',
  moveTo: 'Dokąd? Kliknij jedną z uniesionych prowincji.',
  noTroops: 'Nie masz wojska, które tam dojdzie. Zrekrutuj kogoś w stolicy albo w koszarach.',
  tooFar: 'Za daleko. Atakuje się przez granicę.',
  capital: 'Stolicy nie da się zabrać.',
  from: (from: string, to: string) => `${from} → ${to}`,
  attack: 'Atakuj',
  send: 'Przerzuć',
  recruit: (cost: number) => `Rekrutuj za ${cost} zł`,
  /** Co wyjdzie z bitwy, jeśli obrońca nic nie dośle. */
  odds: (attack: number, defence: number, won: boolean, left: Army) =>
    won ? `Siła ${attack} kontra ${defence}. Wygrywasz, zostaje ci: ${armyText(left)}. Chyba że ktoś dośle obrońców.` : `Siła ${attack} kontra ${defence}. Za mało, potrzeba co najmniej ${defence + 1}.`,
  task: 'Tajne zadanie',
  taskPay: `${CAMPAIGN.task.pay} zł i ${powerText(power.task)}`,
  had: (n: number, of: number) => `Masz ${n} z ${of}. Nagroda:`,
  noTask: 'Zadanie wykonane. Następne przyjdzie w następnej rundzie.',
  income: ({ minigame, factories, upkeep }: { minigame: number; factories: number; upkeep: number }) =>
    `Wypłata: ${[`minigra ${minigame}`, ...(factories ? [`fabryki ${factories}`] : []), ...(upkeep ? [`armia −${upkeep}`] : [])].join(', ')}`,
  empty: 'wolny rozkaz',
  building: 'Budowy i pobór',
  buildingHow: 'Kto co postawił i kogo wziął do wojska.',
  marching: 'Wszyscy ruszają',
  marchingHow: 'Strzałka ma kolor tego, kto atakuje.',
  peace: 'Nikt nikogo nie zaatakował. Podejrzane.',
  turn: (name: string, place: number) => `Bije się ${name}, miejsce ${place}`,
  tasksDone: 'Wykonane zadania',
  power: 'Potęga',
} as const;

/** Treść zadania. `victim` podaje nazwisko w bierniku. */
export const taskText = (task: Task, victim: (id: number) => string): string => TASKS[task.key](task.n, task.key === 'rival' ? victim(task.n) : '');

/** Rozkaz w kilku słowach, na listę obok mapy. */
export function orderText(order: Order, place: (id: number) => string, own: (id: number) => boolean): string {
  if (order.act === 'build') return `${BUILDINGS[order.what].name}: ${place(order.at)}`;
  if (order.act === 'recruit') return `${order.unit === 'tank' ? count(order.n, 'czołg', 'czołgi', 'czołgów') : count(order.n, 'rekrut', 'rekruci', 'rekrutów')}: ${place(order.at)}`;
  return `${own(order.to) ? 'Przerzut' : 'Atak'}: ${place(order.to)}`;
}

/** Sklepy przed minigrą. */
export const SHOP = {
  money: (n: number) => `${n} zł`,
  have: (n: number) => `Masz ${n} zł. Możesz kupić jedną rzecz.`,
  poor: (n: number) => `Masz ${n} zł. Na nic nie starczy.`,
  far: (n: number) => `Masz ${n} zł. Do sklepu wejdziesz, gdy zajmiesz ziemię obok.`,
  tax: (name: string) => `Haracz bierze ${name}.`,
  victim: 'Kto ma ją zjeść?',
  eats: (names: string) => `Zepsutą grochówkę je: ${names}`,
  shop: (name: string) => `Sklep: ${name}`,
} as const;

/** Apel na koniec wojny. */
export const APEL = {
  title: 'Apel końcowy',
  lead: 'Im potężniejsze państwo, tym wyżej stoi. Teraz medale.',
  comfort: 'Na pocieszenie',
  gold: `Złoty medal i ${powerText(power.medal)}`,
  goesTo: 'Dostaje go...',
  finale: 'Wojnę wygrywa...',
  youWin: 'Wygrywasz wojnę',
  wins: (name: string) => `Wojnę wygrywa ${name}`,
  score: (total: number) => `Potęga: ${powerText(total)}`,
  columns: { land: 'Ziemia', factories: 'Fabryki', battles: 'Bitwy', tasks: 'Zadania', minigames: 'Minigry', gold: 'Medale' },
  medals: 'Medale',
  total: 'Potęga',
  ties: 'Przy remisie wyżej jest ten, komu lepiej poszła ostatnia minigra.',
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
  if (event.type === 'task') return `${player(event.player)}: ${taskText(event.task, victim)}`;
  if (event.type !== 'battle') return '';
  const { attack, defence, owner, won } = event;
  const at = place(event.province);
  if (won && owner < 0) return `${player(event.player)} zajmuje: ${at}`;
  if (won) return `${player(event.player)} okrada ${victim(owner)}: ${at}. Siła ${attack} kontra ${defence}.`;
  return `${player(event.player)} dostaje w dupę: ${at}. Siła ${attack} kontra ${defence}.`;
}

export const placeName = (key: string): string => PROVINCE_NAMES[key]!;
export const generalName = (general: number): string => GENERALS[general]!.name;

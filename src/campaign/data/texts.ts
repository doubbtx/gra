import { GENERALS } from '../../data/generals.ts';
import type { Army, Building, CampaignEvent, Income, Order, Task } from '../sim/types.ts';
import { PROVINCE_NAMES } from './map.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import type { Options } from '../../net/messages.ts';
import { MINIGAMES, type MinigameKey } from './minigames.ts';
import { betPay, CAMPAIGN } from './rules.ts';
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

const { units, power, build, fort, ground, factoryPay, barracksGive, shell, spy } = CAMPAIGN;

export const RULES_TEXT: readonly string[] = [
  'Minigra daje pieniądze: za lepsze miejsce więcej, ale każdy coś dostaje.',
  `Potem wydajesz ${CAMPAIGN.orders} rozkazy: budujesz, rekrutujesz, maszerujesz, strzelasz albo szpiegujesz. Wszyscy robią to naraz i w tajemnicy.`,
  `Fabryka zarabia ${factoryPay} zł na rundę, koszary dają ${barracksGive} żołnierzy, a fortyfikacje dokładają obronie ${fort}. Budynki można zdobyć.`,
  `Żołnierz ma siłę ${units.soldier.attack}. Czołg ma ${units.tank.attack} w ataku i ${units.tank.defence} w obronie. Każda prowincja sama broni się z siłą ${ground}.`,
  'W bitwie wygrywa większa siła, a przy równej obrońca. Przegrany traci wszystkich, a zwycięzca połowę tego, co miał przegrany.',
  'Wojsko i budynki widzisz u siebie i tuż za granicą. Dalej leży mgła: widać tylko, czyja to ziemia i gdzie się bili.',
  `Bateria strzela na ${shell.range} prowincje za ${shell.price} zł. Burzy mur, a gdzie muru nie ma, zabiera ${shell.kills} żołnierzy. Potem wszyscy widzą, skąd padł strzał.`,
  `Szpieg za ${spy.price} zł siedzi u kogoś ${spy.lasts} następne rundy. Widzisz wtedy całe jego państwo, tajne zadanie i strzałki, które rysuje.`,
  'Po swojej ziemi wojsko przejdzie wszędzie, a atakuje przez granicę. Stolicy nikt nie zabierze.',
  'Najpierw bije się ostatni z minigry, a na końcu zwycięzca, więc wchodzi na gotowe.',
  `Każdy ma tajne zadanie za ${CAMPAIGN.task.pay} zł. Duża armia i każda kolejna fabryka kosztują coraz więcej.`,
  `Wygrywa najpotężniejszy: prowincja to ${power.land} punkty, fabryka, zadanie i wygrana minigra po ${power.factory}, wygrana bitwa ${power.battle}, a złoty medal na koniec ${power.medal}.`,
];

export const TEXTS = {
  title: 'Za dużo generałów',
  howMany: 'Ilu graczy',
  rivals: 'Rywale',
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
  close: 'Zamknij',
  exact: 'Dokładne zasady',
  turnBack: 'Z powrotem',
  round: (n: number, of: number) => `Runda ${n} z ${of}`,
  broken: 'Mapa potrzebuje grafiki 3D (WebGL), a ta przeglądarka jej nie włączyła. Spróbuj w innej przeglądarce.',
} as const;

/** Budynki: nazwa, w dwóch słowach co dają i pełny opis. */
export const BUILDINGS: Readonly<Record<Building | 'fort', { name: string; short: string; how: string }>> = {
  factory: { name: 'Fabryka', short: `+${factoryPay} zł co rundę`, how: `Zarabia ${factoryPay} zł co rundę. Następna będzie o ${build.more} zł droższa.` },
  barracks: { name: 'Koszary', short: `+${barracksGive} ludzi co rundę`, how: `Co rundę ${barracksGive} żołnierzy za darmo. Tu też stają rekruci.` },
  battery: { name: 'Bateria', short: `strzela na ${shell.range} prowincje`, how: `Od następnej rundy strzela na ${shell.range} prowincje. Burzy mur albo zabiera ${shell.kills} żołnierzy. Strzał kosztuje ${shell.price} zł.` },
  fort: { name: 'Fortyfikacje', short: `obrona +${fort}`, how: `Obrona większa o ${fort}. Padają razem z prowincją.` },
};
export const UNITS = {
  soldier: { name: 'Żołnierze', short: `siła ${units.soldier.attack}`, how: `Siła ${units.soldier.attack} w ataku i w obronie.` },
  tank: { name: 'Czołgi', short: `atak ${units.tank.attack}, obrona ${units.tank.defence}`, how: `Siła ${units.tank.attack} w ataku i ${units.tank.defence} w obronie.` },
} as const;

/** Wydawanie rozkazów. */
export const WAR = {
  hint: 'Kliknij swoją prowincję, żeby budować i rekrutować, albo cudzą, żeby ją zaatakować.',
  full: 'Wszystkie rozkazy wydane. Żeby zmienić zdanie, skreśl któryś.',
  /** Bez obrony to stolica. */
  garrison: (army: Army, defence: number) => `Wojsko: ${armyText(army)}. ${defence ? `Obrona ${defence}.` : 'Stolica, nikt jej nie zabierze.'}`,
  move: 'Wyślij',
  moveHow: 'gdzie indziej',
  moveTo: 'Dokąd? Kliknij jedną z uniesionych prowincji.',
  noTroops: 'Nie masz wojska, które tam dojdzie. Zrekrutuj kogoś w stolicy albo w koszarach.',
  tooFar: 'Za daleko. Atakuje się przez granicę.',
  capital: 'Stolicy nie da się zabrać.',
  attack: 'Atakuj',
  send: 'Przerzuć',
  recruit: (cost: number) => `Rekrutuj za ${cost} zł`,
  /** Co wyjdzie z bitwy, jeśli obrońca nic nie dośle. */
  odds: (defence: number, won: boolean, left: Army) =>
    won ? `Zostanie: ${armyText(left)}. Chyba że ktoś dośle obrońców.` : `Trzeba mieć co najmniej ${defence + 1}.`,
  you: 'Ty',
  they: 'oni',
  won: 'Wygrywasz',
  lost: 'Przegrywasz',
  shell: 'Ostrzał',
  shelling: 'Strzela artyleria',
  shellHow: 'raz na rundę',
  aim: 'W co? Kliknij jedną z uniesionych prowincji.',
  shellAt: (place: string) => `Ostrzał: ${place}`,
  fire: `Strzelaj za ${shell.price} zł`,
  /** Co zrobi pocisk, jeśli nic się nie zmieni. */
  shellWill: (wall: boolean, soldiers: number) =>
    wall ? 'Zburzy mur, zanim zacznie się bitwa.' : soldiers ? `Zabierze ${armyText({ soldiers: Math.min(soldiers, shell.kills), tanks: 0 })}, chyba że wcześniej wyjdą.` : 'Nikogo tam nie ma. Może ktoś dojdzie.',
  fog: 'Mgła. Nie wiadomo, co tam stoi.',
  whole: 'Cały stół',
  closer: 'Bliżej',
  report: 'Meldunek szpiega',
  hasTask: 'Zadanie:',
  spy: 'Szpieg',
  spyOn: (name: string) => `Szpieg: ${name}`,
  spyHow: `Przez ${spy.lasts} następne rundy widzisz całe to państwo, tajne zadanie i strzałki, zanim ruszą.`,
  spySend: `Wyślij za ${spy.price} zł`,
  spySent: 'Szpieg już dziś wychodzi. Więcej niż jednego nie masz.',
  spyIn: (name: string) => `Twój szpieg podgląda: ${name}`,
  spyLast: 'Wraca po tej rundzie.',
  spyNothing: 'Na razie żadnych strzałek.',
  watched: 'Ktoś zagląda Ci w papiery. Narysuj mu coś głupiego i zmień w ostatniej chwili.',
  attackOn: (place: string) => `Atak na: ${place}`,
  sendTo: (place: string) => `Przerzut: ${place}`,
  task: 'Tajne zadanie',
  taskPay: `${CAMPAIGN.task.pay} zł i ${powerText(power.task)}`,
  had: (n: number, of: number) => `Masz ${n} z ${of}. Nagroda:`,
  noTask: 'Zadanie wykonane. Następne przyjdzie w następnej rundzie.',
  income: ({ minigame, factories, upkeep, bet }: Omit<Income, 'total'>) =>
    `Wypłata: ${[`minigra ${minigame}`, ...(factories ? [`fabryki ${factories}`] : []), ...(upkeep ? [`armia −${upkeep}`] : []), ...(bet ? [`zakład ${bet}`] : bet === 0 ? ['zakład przepadł'] : [])].join(', ')}`,
  empty: ['Pierwszy rozkaz', 'Drugi rozkaz', 'Trzeci rozkaz'],
  building: 'Budowy i pobór',
  buildingHow: 'Kto co postawił i kogo wziął do wojska.',
  marching: 'Wszyscy ruszają',
  marchingHow: 'Strzałka ma kolor tego, kto atakuje.',
  peace: 'Nikt nikogo nie zaatakował. Podejrzane.',
  turn: (name: string, place: number) => `Bije się ${name}, miejsce ${place}`,
  tasksDone: 'Wykonane zadania',
  power: 'Potęga',
  best: (name: string) => `Wygrywa ${name}`,
} as const;

/** Nazwisko gracza, nazwisko w bierniku i nazwa prowincji. */
export type Names = { player: (id: number) => string; victim: (id: number) => string; place: (id: number) => string };

/** Treść zadania. `victim` podaje nazwisko w bierniku. */
export const taskText = (task: Task, victim: (id: number) => string): string => TASKS[task.key](task.n, task.key === 'rival' ? victim(task.n) : '');

/** Rozkaz na kartkę: co i gdzie. */
export function orderWords(order: Order, { place, player }: Names, own: (id: number) => boolean): [what: string, where: string] {
  if (order.act === 'build') return [BUILDINGS[order.what].name, place(order.at)];
  if (order.act === 'recruit') return [order.unit === 'tank' ? count(order.n, 'czołg', 'czołgi', 'czołgów') : count(order.n, 'rekrut', 'rekruci', 'rekrutów'), place(order.at)];
  if (order.act === 'shell') return [WAR.shell, place(order.at)];
  if (order.act === 'spy') return [WAR.spy, player(order.player)];
  return [own(order.to) ? 'Przerzut' : 'Atak', place(order.to)];
}
/** To samo w jednym wierszu. */
export const orderText = (...order: Parameters<typeof orderWords>): string => orderWords(...order).join(': ');

/** Jedno zdanie na kartę minigry. Dokładne zasady są na odwrocie zdjęcia. */
export const PITCH: Readonly<Record<MinigameKey, string>> = {
  'one-bullet': 'Każdy ma jeden nabój. Trafisz, to masz punkt i cudzą czapkę. Za prowadzącego są trzy.',
  swap: 'Bijatyka, w której rzut czapką zamienia Was ciałami. Zostaw mu swoje siniaki.',
  loop: 'Noś skrzynie na swoją paletę. W każdej zmianie robią to z Tobą Twoje kopie.',
  parade: 'Udawaj rekruta i rób to, co każe tablica. Kto się pomyli, ten się wyda.',
  rally: 'Bierz zakręty bokiem. Za drift są punkty, za powolną jazdę nic.',
  snipers: 'Strzelaj, w co chcesz. Im dalej, tym więcej punktów, ale wiatr znosi, a pocisk opada.',
  portrait: 'Szpieg mignie Ci w bramie. Złóż z pamięci jego portret, zanim zapomnisz, jakie miał wąsy.',
  dictation: 'Pani Halinka dyktuje, a Ty piszesz. Od byka maszyna się zacina.',
  exam: 'Odpowiadaj, strzelaj na oko i zmyślaj tak, żeby reszta uwierzyła.',
  crew: 'Dwie osoby w jednym czołgu: jedna prowadzi, druga strzela. Dogadajcie się jakoś.',
  smuggle: 'Schowaj bimber w walizce, a potem wypatruj cudzego na prześwietleniu.',
  enigma: 'Wszyscy łamią ten sam szyfr. Podglądaj cudze próby, ale nie wierz we wszystkie.',
  assembly: 'Złóż broń z części szybciej niż reszta. Kto pierwszy, ten strzela, do kogo chce.',
  vip: 'Połowa pilnuje ministra, a połowa na niego poluje: z okna, tortem albo z bliska.',
  workshop: 'Każdemu brakuje innej części. Znajdź ją, wygrzeb ze złomu albo wykręć koledze.',
  auction: 'Połóż na wierzchu kasę pułku, pod nią kozę i minę, a potem patrz, jak koledzy się przebijają.',
  liar: 'Połóż trzech szeregowych, przysięgnij, że to generałowie, i nie mrugnij.',
  bomb: 'Czytaj drobny druk, zanim przetniesz kabel.',
  planes: 'Odstrzel rywalom skrzydła, a jak spadasz, zabierz kogoś ze sobą.',
  heroes: 'Załóż pelerynę z zasłony i przebij kogoś przez pół miasta.',
  scrap: 'Złóż auto ze złomu, a potem zrób złom z cudzych.',
  fog: 'Licz sekundy od błysku do huku. Ile sekund, tyle kratek, a potem modlitwa.',
  submarine: 'Okręt przecieka. Łataj kapciem, a wodę pompuj sąsiadowi.',
  palant: 'Stoicie w kole i walicie kijami w granat. Kto nie trafi, ten leci.',
  cyrk: 'Szeregowy kręci się na kole. Rzucasz nożami tak blisko niego, jak się odważysz.',
  palki: 'Pałki żandarmerii spadają, kiedy im się podoba. Łap, zanim gruchną o podest.',
  olimpiada: 'Trzy konkurencje, a każdą steruje się inaczej. Strój dostajesz taki, jaki został.',
  szlaban: 'Kręcą się szlabany. Nad niskim skacz, pod wysokim kucaj, a potem siadaj przy korbie.',
  poczta: 'Paczki z domu jadą taśmą. W co czwartej jest kiełbasa, a w co piątej bomba.',
  lopata: 'Wystaw głowę z okopu i licz punkty. Zanim ktoś przypieprzy w nią łopatą.',
  nail: 'Szeregowy puszcza gwóźdź, a Ty walisz pierwszy. Uważaj na jego palce.',
  junk: 'Przebierz się za beczkę i wynieś oknem spirytus. Strażnicy pilnują ze śrutówkami.',
};

/** Sklepy przed minigrą. */
export const SHOP = {
  money: (n: number) => `${n} zł`,
  have: (n: number) => `Masz ${n} zł. Możesz kupić jedną rzecz.`,
  poor: (n: number) => `Masz ${n} zł. Na nic nie starczy.`,
  far: (n: number) => `Masz ${n} zł. Do sklepu wejdziesz, gdy zajmiesz ziemię obok.`,
  tax: (name: string) => `Haracz bierze ${name}.`,
  victim: 'Kto ma ją zjeść?',
  /** Zakład o to, kto będzie ostatni. Nikt nie wie, kto na kogo postawił, tylko ile osób. */
  bet: 'Zakład',
  betHow: (players: number) => `Kto będzie ostatni? Trafisz, bierzesz ${betPay(players)} zł.`,
  betWho: 'Kto zajmie ostatnie miejsce?',
  betOn: (name: string) => `Ostatnie miejsce: ${name}`,
  odds: (name: string, n: number) => `Zakłady na ostatnie miejsce: ${name} (${count(n, 'osoba', 'osoby', 'osób')})`,
  betWon: (names: string, each: number) => `Na zakładach zarobili: ${names}. Po ${each} zł.`,
  eater: (name: string) => `Zje ją ${name}.`,
  betLost: 'Nikt nie zgadł, kto będzie ostatni. Stawki wziął kwatermistrz.',
  eats: (names: string) => `Zepsutą grochówkę je: ${names}`,
  shop: (name: string) => `Sklep: ${name}`,
} as const;

/** Apel na koniec wojny. */
export const APEL = {
  title: 'Apel końcowy',
  lead: 'Im potężniejsze państwo, tym wyżej stoi. Teraz medale.',
  comfort: 'Na pocieszenie',
  gold: `Złoty medal i ${powerText(power.medal)}`,
  finale: 'Wojnę wygrywa...',
  youWin: 'Wygrywasz wojnę',
  wins: (name: string) => `Wojnę wygrywa ${name}`,
  score: (total: number) => `Potęga: ${powerText(total)}`,
  columns: { land: 'Ziemia', factories: 'Fabryki', battles: 'Bitwy', tasks: 'Zadania', minigames: 'Minigry', gold: 'Medale' },
  total: 'Potęga',
  /** Kogo właśnie przeskoczył dzięki medalowi. */
  passes: (names: string) => `Wyprzedza: ${names}`,
  ties: 'Remis rozstrzyga ostatnia minigra.',
} as const;

/** Podsumowanie wieczoru po apelu. */
export const EVENING = {
  title: 'Podsumowanie wieczoru',
  open: 'Podsumowanie',
  back: 'Wróć na apel',
  course: 'Runda',
  after: 'Po rozdaniu medali',
  columns: { firsts: 'Wygrane minigry', average: 'Średnie miejsce', earned: 'Zarobione', rival: 'Najczęściej pokonuje', climb: 'Największy awans' },
  medals: 'Medale',
  best: 'Najlepszy wynik',
  climbed: (from: number, to: number) => `z ${from}. na ${to}.`,
} as const;

/** Ekrany przed wojną: menu, wybór wojny, same minigry i poczekalnia. */
export const FRONT = {
  back: 'Wróć',
  war: 'Wojna',
  warHow: `Mapa, tajne rozkazy i ${CAMPAIGN.rounds} minigier`,
  photos: 'Same minigry',
  photosHow: `${MINIGAMES.length} do wyboru, bez mapy`,
  online: 'Ze znajomymi',
  onlineHow: 'Pokój z linkiem, do 16 osób',
  previous: 'Poprzedni generał',
  next: 'Następny generał',
  dress: 'Zrób własnego',
  redress: 'Przebierz',
  bot: 'bot',
  link: 'Link do pokoju',
  ready: 'Gotowe',
  notReady: 'Jednak nie',
  change: 'Zmień',
  see: 'Zobacz',
  settings: 'Ustawienia pokoju',
  terms: ({ bots, arcade, rounds, shops, level, excluded }: Options) =>
    [`<b>${arcade ? 'Same minigry' : 'Wojna'}</b>`, bots ? `boty: ${Object.values(COMMON.difficulty)[level]}` : 'bez botów', count(rounds, 'runda', 'rundy', 'rund'), ...(arcade ? [] : [shops ? 'sklepy' : 'bez sklepów']), ...(excluded.length ? [`${MINIGAMES.length - excluded.length} z ${MINIGAMES.length} minigier`] : [])].join(', '),
} as const;

/** Granie ze znajomymi. */
export const ONLINE = {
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
  you: 'Ty',
  host: 'zakłada',
  changed: 'Ten kolor już ktoś ma, więc dostajesz inny.',
  hostStarts: (name: string) => `Zaczyna ten, kto założył pokój: ${name}.`,
  leave: 'Wyjdź z pokoju',
  /** Dlaczego nie można jeszcze zacząć. */
  missing: (n: number) => `Brakuje ${n === 1 ? 'jeszcze jednej osoby' : `jeszcze ${n} osób`}.`,
  orBots: 'Możesz też uzupełnić skład botami w ustawieniach.',
  done: 'Zapisz i zaproś znajomych',
  ready: 'Gotowe',
  waitFor: (ready: number, all: number) => `Gotowi: ${ready} z ${all}`,
  waiting: 'Czekamy na resztę',
  ordersSent: 'Rozkazy wysłane.',
  stillPlaying: 'Reszta jeszcze gra.',
  lost: 'Zgubiliśmy połączenie. Wracamy na Twoje miejsce.',
  /** Dla tych, dla których nie ma miejsca. */
  full: 'Brak wolnych miejsc',
  queue: (place: number) => `W kolejce: ${place}. Oglądasz, a gdy ktoś wyjdzie, wchodzisz za niego.`,
  watching: (name: string, place: number) => `Oglądasz oczami: ${name}. W kolejce: ${place}.`,
  watchers: (names: string) => `Ogląda: ${names}`,
  watchOrders: 'Generałowie układają rozkazy',
  again: 'Jeszcze raz w tym składzie',
  refused: {
    missing: 'Nie ma takiego pokoju. Może wszyscy już wyszli? Poproś o nowy link albo załóż własny pokój.',
    version: 'Gra właśnie się zmieniła. Odśwież stronę, a jeśli to nie pomoże, spróbuj za kilka minut.',
    busy: 'Na serwerze nie ma już miejsca. Spróbuj za kilka minut.',
    offline: 'Serwer nie odpowiada. Z botami zagrasz bez niego.',
  },
} as const;

/** Jedno zdanie o tym, co właśnie widać na mapie. */
export function describe(event: CampaignEvent, { player, victim, place }: Names): string {
  if (event.type === 'task') return `${player(event.player)}: ${taskText(event.task, victim)}`;
  if (event.type === 'shell') return `${player(event.player)} strzela: ${place(event.province)}. ${event.fort ? 'Po murze.' : event.killed ? `Mniej o: ${count(event.killed, 'żołnierz', 'żołnierze', 'żołnierzy')}.` : 'W puste pole.'}`;
  if (event.type !== 'battle') return '';
  const { attack, defence, owner, won } = event;
  const at = place(event.province);
  if (won && owner < 0) return `${player(event.player)} zajmuje: ${at}`;
  if (won) return `${player(event.player)} okrada ${victim(owner)}: ${at}. Siła ${attack} kontra ${defence}.`;
  return `${player(event.player)} dostaje w dupę: ${at}. Siła ${attack} kontra ${defence}.`;
}

export const placeName = (key: string): string => PROVINCE_NAMES[key]!;
export const generalName = (general: number): string => GENERALS[general]!.name;

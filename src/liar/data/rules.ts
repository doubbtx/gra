/** Stopnie na kartach. Kucharz pasuje do każdego. */
export const RANKS = ['private', 'sergeant', 'general'] as const;
export const COOK = 3;

export const RULES = {
  minPlayers: 2,
  maxPlayers: 16,
  hand: 5,
  /** Najwięcej kart w jednym ruchu. */
  most: 3,
  chambers: 6,
  /** Cała partia. Rozpoczęte strzelanie zawsze się kończy. */
  playTicks: 10800,
  /** Od tylu żywych osób siedzi się przy osobnych stołach, najwyżej po `seats`. Co `shiftTicks` dzwoni dzwonek i wszyscy się przesiadają. */
  apart: 7,
  seats: 5,
  shiftTicks: 3600,
  /** Z tylu losowych układów stołów bierze się ten, w którym najmniej osób trafia na siebie znowu. */
  tries: 60,
  dealTicks: 96,
  /** Przed nowym rozdaniem tyle leżą odkryte karty z poprzedniego. */
  showTicks: 84,
  /** Tyle ma się na ruch. Pierwszy ruch rozdania jest dłuższy, bo trzeba obejrzeć karty. Po czasie gra niczego nie kładzie, tylko przepada kolejka. */
  turnTicks: 840,
  firstTicks: 1020,
  /** Tyle widać przy nazwisku, że ktoś przespał kolejkę. */
  napTicks: 150,
  /** Tyle karty lecą na stół. Wcześniej następna osoba nic nie położy. */
  flyTicks: 36,
  /** Gdy nikt już nie ma kart albo zadzwonił dzwonek, tyle można jeszcze sprawdzić ostatnie. */
  lastTicks: 210,
  check: {
    /** Pierwsza karta się odwraca, a następne co tyle. */
    flip: 30,
    each: 18,
    /** Wyrok, rewolwer przed przegranym, gasną światła, strzał i koniec. */
    verdict: 88,
    gun: 128,
    dark: 152,
    shot: 230,
    ends: 306,
  },
  kick: {
    /** Wypadniętą kartę widać tyle, a kopnięty przez chwilę nic nie położy. */
    shows: 210,
    numb: 50,
    /** Ile kopniaków na rozdanie ma każdy, także ten pod stołem. */
    each: 1,
  },
  /** `card` za prawdziwą kartę, `lie` za fałszywą, której nikt nie sprawdził, `nap` za przespaną kolejkę, a `nose` i `fuss` za trafne i nietrafne „Ściema!”, gdy ktoś sprawdził. */
  points: { card: 1, lie: 2, caught: 2, innocent: 3, alive: 4, shin: 1, nap: -2, nose: 1, fuss: -2 },
} as const;

/** Ile w talii jest kucharzy i kart każdego stopnia. Kucharzy jest tylu, żeby stopnie wyszły po równo, ale co najmniej jeden. */
export function deckOf(players: number): { cooks: number; each: number } {
  const total = players * RULES.hand;
  let cooks = total % 3;
  while (!cooks || Math.abs(cooks + 3 - players * 0.4) < Math.abs(cooks - players * 0.4)) cooks += 3;
  return { cooks, each: (total - cooks) / 3 };
}

/** Ile stołów stoi dla tylu żywych osób. */
export const tablesFor = (living: number): number => (living < RULES.apart ? 1 : Math.ceil(living / RULES.seats));

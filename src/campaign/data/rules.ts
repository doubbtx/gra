/** Liczby kampanii. Balans zmieniaj tutaj i sprawdzaj skryptem scripts/simulate-campaign.ts. */
export const CAMPAIGN = {
  rounds: 8,
  /** W mniej osób nie ma z kim wojować. */
  minPlayers: 3,
  maxPlayers: 16,
  /** Tyle rozkazów wolno wydać w jednej rundzie. */
  orders: 3,
  /** Prowincje na start razem ze stolicą i kto ich pilnuje. */
  start: { land: 3, capital: 3, province: 2, money: 4 },
  /** Tylu żołnierzy pilnuje niczyjej ziemi. Tylko sklepy ktoś obstawił. */
  locals: { land: 0, shop: 1 },
  /** Cena fabryki rośnie o `more` za każdą, którą już się ma. */
  build: { factory: 5, more: 2, barracks: 4, battery: 4, fort: 3 },
  /** Tyle zarabia fabryka i tylu żołnierzy dają koszary po każdej minigrze. */
  factoryPay: 2,
  barracksGive: 2,
  units: {
    soldier: { price: 1, attack: 1, defence: 1 },
    tank: { price: 3, attack: 4, defence: 2 },
  },
  /** Każda prowincja broni się sama z taką siłą, nawet pusta: chłopi mają widły. */
  ground: 2,
  /** Tyle siły dokładają fortyfikacje. */
  fort: 4,
  /** Ostrzał z baterii: cena, ile prowincji dalej sięga i ilu żołnierzy zabiera tam, gdzie nie ma muru. Skąd padł strzał, to miejsce przez `seen` rund widzą wszyscy. */
  shell: { price: 1, range: 2, kills: 3, seen: 2 },
  /** Szpieg siedzi u kogoś tyle następnych rund. */
  spy: { price: 2, lasts: 2 },
  /** Do tylu jednostek utrzymanie jest za darmo. Potem każde zaczęte `per` kosztuje złotówkę. */
  upkeep: { free: 8, per: 2 },
  /** Tyle najmniej dostaje się po minigrze, nawet gdy armia zjada wszystko. */
  leastIncome: 2,
  /** Nagroda za zadanie. Po `lasts` rundach niewykonane zadanie zmienia się na inne. */
  task: { pay: 4, lasts: 3 },
  /** Z czego składa się potęga państwa. `medal` to każdy złoty medal na apelu. */
  power: { land: 3, factory: 2, battle: 1, task: 2, minigame: 2, medal: 3 },
  /** Punkty do medalu za obrażenia i za leżenie dla trzech osób, które w minigrze zebrały najwięcej. W każdej minigrze liczy się co innego, więc samych trafień nie da się dodać. */
  podium: [3, 2, 1],
  /** Pieniądze za minigrę: zwycięzca, górna połowa, reszta. Różnice są małe, żeby ostatni też miał za co wojować. */
  pay: [6, 5, 4],
  prices: { gear: 4, soup: 3 },
  /** Tyle z ceny bierze właściciel sklepu, gdy kupuje ktoś inny. */
  tax: 1,
  /** Więcej grochówek nikt na raz nie zje. */
  maxSoup: 2,
  /** Zakład o to, kto będzie ostatni: stawka i największa wypłata. */
  bet: { price: 1, most: 6 },
  /** W pierwszej rundzie wszyscy dopiero uczą się mapy, więc dostają tyle sekund więcej. */
  firstOrderExtra: 30,
} as const;

export const payFor = (place: number, players: number): number => CAMPAIGN.pay[tierOf(place, players)]!;

/** Tyle dostaje ten, kto trafił. W większej grupie trudniej zgadnąć, więc wypłata rośnie. */
export const betPay = (players: number): number => Math.min(CAMPAIGN.bet.most, 1 + Math.floor(players / 2));

const tierOf = (place: number, players: number): number => (place === 1 ? 0 : place <= Math.ceil(players / 2) ? 1 : 2);

export const ROUND_COUNTS = [5, 8, 10, 12, 16];
export const TIMES = [15, 30, 45];
export const ORDER_TIMES = [30, 45, 60];
export type Settings = {
  rounds: number;
  excluded: number[];
  arcade: boolean;
  shops: boolean;
  soup: boolean;
  /** Co trzecia runda z utrudnieniem. */
  strange: boolean;
  /** Zakłady o to, kto będzie ostatni. */
  bets: boolean;
  shopping: number;
  orders: number;
};
export const DEFAULTS: Settings = {
  rounds: CAMPAIGN.rounds, excluded: [], arcade: false, shops: true, soup: true, strange: true, bets: true, shopping: 30, orders: 45,
};

/** Tyle sekund jest na rozkazy w tej rundzie. */
export const orderSeconds = (settings: Settings, round: number): number => settings.orders + (round === 1 ? CAMPAIGN.firstOrderExtra : 0);

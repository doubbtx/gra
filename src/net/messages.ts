import { MINIGAMES } from '../campaign/data/minigames.ts';
import { CAMPAIGN, DEFAULTS, ORDER_TIMES, ROUND_COUNTS, TIMES, type Settings } from '../campaign/data/rules.ts';
import type { Buy, CampaignState, MinigameResult, Order, Orders } from '../campaign/sim/types.ts';
import { OWN, type General } from '../data/generals.ts';
import { checkOwn, cleanText } from '../wardrobe/data/own.ts';

/** Generał z gry to numer, a własny generał gracza przychodzi z całym opisem. */
export type Look = number | General;
/** Ustawienia pokoju. `players` i `level` liczą się tylko wtedy, gdy `bots` każe zapełnić wolne miejsca botami. */
export type Options = { bots: boolean; players: number; level: number } & Settings;
/** Ile osób zagra, gdy w pokoju są `people`. */
export const sizeOf = ({ bots, players }: Options, people: number): number => (bots ? Math.max(players, people) : people);
/** Ilu osób jeszcze brakuje, żeby zacząć. */
export const missing = (options: Options, people: number): number => Math.max(0, CAMPAIGN.minPlayers - sizeOf(options, people));

/** Wiadomości od gracza. Rozkazy w minigrze idą osobno, jako lista liczb: [tick, ...rozkaz]. */
export type FromClient =
  /** Bez kodu zakłada pokój. `key` pozwala wrócić na swoje miejsce. */
  | { t: 'hello'; version: number; look: Look; nick: string; code?: string; key?: string }
  | { t: 'nick'; nick: string }
  | { t: 'look'; look: Look }
  | { t: 'options'; options: Options }
  | { t: 'start' }
  /** Gotowy na to, na co właśnie czeka pokój: minigrę, start meczu albo rozkazy. */
  | { t: 'shopping' }
  | { t: 'present' }
  | { t: 'ready' }
  | { t: 'orders'; orders: Orders }
  /** Rozkazy, które gracz dopiero układa. Zobaczy je ten, czyj szpieg u niego siedzi. */
  | { t: 'plan'; orders: Orders }
  /** Zakup przed minigrą. Liczy się ostatni wysłany przed „Gotowe”. */
  | { t: 'buy'; buy: Buy | null }
  /** Zakład, że ostatni będzie gracz `on`. -1 go wycofuje. */
  | { t: 'bet'; on: number }
  /** Stan się rozjechał, proszę o cały. */
  | { t: 'sync' }
  | { t: 'lobby' }
  | { t: 'ping'; at: number };

/** Na co czeka pokój. */
export type Stage = 'lobby' | 'draw' | 'load' | 'match' | 'result' | 'orders' | 'over';
export type Refusal = 'missing' | 'version' | 'busy';
/** Pusty nick znaczy, że podpisuje go nazwisko generała. */
export type Guest = { look: Look; nick: string; here: boolean; ready: boolean };
export type Match = { minigame: number; seed: number };

/** Wiadomości od serwera. Rozkazy wszystkich na kolejne ticki idą osobno, jako lista: [pierwszy tick, zapas, rozkazy]. */
export type FromServer =
  | { t: 'no'; why: Refusal }
  /** `watchers` to nicki tych, dla których nie ma miejsca, a `place` mówi, który w tej kolejce jest odbiorca. Zero znaczy, że gra. Kto ogląda, ma w `me` numer gracza, którego oczami patrzy. */
  | { t: 'room'; code: string; key: string; me: number; host: number; guests: Guest[]; watchers: string[]; place: number; options: Options; stage: Stage }
  /** Początek kampanii albo powrót do niej. `looks` i `nicks` mają też boty. `seconds` zostało na to, na co czeka pokój. */
  | { t: 'campaign'; me: number; looks: Look[]; nicks: string[]; state: CampaignState; stage: Stage; seconds: number; match: Match | null }
  | { t: 'draw'; seconds: number }
  /** Sklepy zamknięte, minigra się otwiera. `buys` i `bets` to zakupy i zakłady kolejnych graczy. */
  | { t: 'load'; match: Match; buys: (Buy | null)[]; bets: number[] }
  | { t: 'state'; state: unknown }
  | { t: 'print'; tick: number; print: number }
  | ({ t: 'result' } & MinigameResult)
  | { t: 'orders'; seconds: number }
  /** Co właśnie rysuje ten, u kogo siedzi szpieg. */
  | { t: 'plan'; orders: Orders }
  | { t: 'march'; orders: Orders[]; seconds: number }
  | { t: 'pong'; at: number };

const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const KEY = /^[0-9a-f]{32}$/;
export const isCode = (value: unknown): value is string => typeof value === 'string' && CODE.test(value);
export const isKey = (value: unknown): value is string => typeof value === 'string' && KEY.test(value);

const whole = (value: unknown, low: number, high: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high;
const list = (value: unknown, most: number): unknown[] | null => (Array.isArray(value) && value.length <= most ? value : null);

export function checkLook(value: unknown): Look | null {
  return typeof value === 'number' ? (whole(value, 0, OWN - 1) ? value : null) : checkOwn(value);
}

/** Nick to to samo co nazwisko własnego generała: litery, cyfry i kilka znaków, z których nie da się złożyć HTML. */
export const checkNick = (value: unknown): string | null => cleanText('name', value);

/** Tylko kształt. Czy rozkaz jest zgodny z zasadami, sprawdza `legalOrders`. */
export function checkOrders(value: unknown): Orders | null {
  const checked = list(value, CAMPAIGN.orders)?.map((raw): Order | null => {
    const { act, what, unit, n, at, from, to, soldiers, tanks, player } = (raw ?? {}) as Record<string, unknown>;
    const place = (id: unknown): id is number => whole(id, 0, 999);
    if (act === 'build') return (what === 'factory' || what === 'barracks' || what === 'battery' || what === 'fort') && place(at) ? { act, what, at } : null;
    if (act === 'recruit') return (unit === 'soldier' || unit === 'tank') && place(at) && whole(n, 1, 999) ? { act, unit, n, at } : null;
    if (act === 'shell') return place(from) && place(at) ? { act, from, at } : null;
    if (act === 'spy') return whole(player, 0, CAMPAIGN.maxPlayers - 1) ? { act, player } : null;
    return act === 'march' && place(from) && place(to) && whole(soldiers, 0, 9999) && whole(tanks, 0, 9999) ? { act, from, to, soldiers, tanks } : null;
  });
  return !checked || checked.includes(null) ? null : (checked as Orders);
}

/** Tylko kształt. Czy kogoś na to stać, sprawdza `canBuy`. */
export function checkBuy(value: unknown): Buy | null {
  const { what, player } = (value ?? {}) as Record<string, unknown>;
  if (what === 'gear') return { what };
  return what === 'soup' && whole(player, 0, CAMPAIGN.maxPlayers - 1) ? { what, player } : null;
}

/** Składa wiadomość od nowa tylko ze znanych pól. Null, gdy coś się nie zgadza. */
export function readClient(raw: unknown): FromClient | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  switch (m.t) {
    case 'hello': {
      const look = checkLook(m.look);
      const nick = m.nick === undefined ? '' : checkNick(m.nick);
      if (look === null || nick === null || !whole(m.version, 0, 2 ** 32)) return null;
      if ((m.code !== undefined && !isCode(m.code)) || (m.key !== undefined && !isKey(m.key))) return null;
      return { t: 'hello', version: m.version, look, nick, ...(m.code ? { code: m.code as string } : {}), ...(m.key ? { key: m.key as string } : {}) };
    }
    case 'look': {
      const look = checkLook(m.look);
      return look === null ? null : { t: 'look', look };
    }
    case 'nick': {
      const nick = checkNick(m.nick);
      return nick === null ? null : { t: 'nick', nick };
    }
    case 'options': {
      const { players, level } = (m.options ?? {}) as Record<string, unknown>;
      if (!whole(players, CAMPAIGN.minPlayers, CAMPAIGN.maxPlayers) || !whole(level, 0, 2)) return null;
      const { bots, rounds, excluded, arcade, shops, soup, strange, bets, shopping, orders } = { ...DEFAULTS, bots: false, ...m.options as object };
      if (!ROUND_COUNTS.includes(rounds) || !TIMES.includes(shopping) || !ORDER_TIMES.includes(orders)) return null;
      if ([arcade, shops, soup, strange, bets, bots].some((flag) => typeof flag !== 'boolean')) return null;
      if (!Array.isArray(excluded) || excluded.length > MINIGAMES.length - rounds ||
          new Set(excluded).size !== excluded.length || !excluded.every((id) => whole(id, 0, MINIGAMES.length - 1))) return null;
      return { t: 'options', options: { bots, players, level, rounds, excluded, arcade, shops, soup, strange, bets, shopping, orders } };
    }
    case 'orders':
    case 'plan': {
      const orders = checkOrders(m.orders);
      return orders && { t: m.t, orders };
    }
    case 'buy': {
      const buy = checkBuy(m.buy);
      return buy || m.buy === null ? { t: 'buy', buy } : null;
    }
    case 'bet':
      return whole(m.on, -1, CAMPAIGN.maxPlayers - 1) ? { t: 'bet', on: m.on } : null;
    case 'ping':
      return typeof m.at === 'number' && Number.isFinite(m.at) ? { t: 'ping', at: m.at } : null;
    case 'start':
    case 'shopping':
    case 'present':
    case 'ready':
    case 'sync':
    case 'lobby':
      return { t: m.t };
    default:
      return null;
  }
}

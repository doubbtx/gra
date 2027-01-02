import type { MinigameResult, Tally } from '../campaign/sim/types.ts';
import type { Difficulty } from '../data/bots.ts';

/** Tyle o stanie partii musi wiedzieć sieć. Cały stan to zwykłe dane, które można skopiować i wysłać. */
export type State = { tick: number; phase: string; phaseEndsAt: number; events: readonly { type: string }[] };
export type EventOf<S extends State> = S['events'][number];

/**
 * Jak wysłać jedno pole rozkazu. Liczby idą jako całkowite, pomnożone przez `scale` i ograniczone do `limit`.
 * `press` to jedno naciśnięcie, które nie może się zgubić ani powtórzyć, a `held` trwa tak długo, jak klawisz.
 * `with` to nazwa naciśnięcia, dla którego ta liczba jest celem. Gdy naciśnięcie się spóźni, liczba idzie razem z nim.
 */
export type Field = { scale: number; limit: number; with?: string } | 'press' | 'held';

/** Minigra widziana przez sieć. Każda daje taki opis w `sim/online.ts`. */
export type Rules<S extends State, I extends Record<string, number | boolean>, M = unknown> = {
  idle: I;
  fields: { readonly [K in keyof I]: Field };
  create(players: number, seed: number): S;
  /** Czego ta partia używa: numery słów, pytań albo aren. Tyle ostatnich pamięta pokój i przeglądarka, żeby się nie powtarzały. */
  fresh?: { key: string; memory: number; topics(state: S): number[] };
  step(state: S, inputs: readonly I[]): void;
  /** Wkłada graczowi rzecz kupioną w sklepie do tej minigry. Wołane raz, zaraz po `create`. */
  outfit(state: S, player: number): void;
  /** Zepsuta grochówka tam, gdzie trzy sekundy stania nic nie znaczą. Wołane raz, zaraz po `create`. */
  sicken?(state: S, player: number, soups: number): void;
  /** Tick, w którym wolno się ruszyć. Potrzebny tylko wtedy, gdy przed odliczaniem jest jeszcze coś. */
  startedAt?(state: S): number;
  /** Ile ticków gracz jeszcze stoi, bo zjadł zepsutą grochówkę. Dokłada to `equip`. */
  stuck?(state: S, player: number): number;
  /** Ile razy szybciej idzie zegar tej partii. Bez tego zwykłe 60 ticków na sekundę. */
  tempo?: number;
  /** Własna kopia stanu, gdy zwykła byłaby za droga. Bez niej kopiuje się wszystko. */
  copy?(state: S): S;
  places(state: S): number[];
  /** Trafienia i upadki kolejnych graczy, na medale. */
  tally(state: S): Tally[];
  createBot(difficulty: Difficulty, seed: number): M;
  think(mind: M, state: S, player: number): I;
  /** Skutki własnych klawiszy, które gracz ma zobaczyć i usłyszeć od razu, zanim potwierdzi je serwer. */
  mine(event: EventOf<S>, state: S, player: number): boolean;
  /**
   * Obraz do pokazania: ruch ze stanu przewidzianego, a to, co ważne (trafienia, punkty), z potwierdzonego.
   * To, co oddaje `movers`, musi być tu świeżą kopią.
   */
  view(ahead: S, sure: S): S;
  /** Wszystko, co się rusza i czego poprawki trzeba wygładzić. Zawsze w tej samej kolejności. */
  movers(state: S): { x: number; y: number }[];
};

/** Rejestr trzyma obok siebie minigry o różnych stanach. */
export type AnyRules = Rules<any, any, any>;

/** Kopia zwykłych danych. Szybsza niż structuredClone, a robimy ją kilkadziesiąt razy na sekundę. */
export function copy<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.map(copy) as T;
  const result: Record<string, unknown> = {};
  for (const key in value) result[key] = copy(value[key]);
  return result as T;
}

type Input = Record<string, number | boolean>;
type Fields = Readonly<Record<string, Field>>;

/** Rozkaz jako krótka lista liczb całkowitych, w kolejności pól. */
export function pack(fields: Fields, input: Input): number[] {
  return Object.entries(fields).map(([name, field]) => {
    const value = input[name]!;
    if (typeof field === 'string') return value ? 1 : 0;
    const scaled = Math.round(Number(value) * field.scale);
    // `|| 0` zamienia też NaN i -0, których JSON nie przenosi.
    return Math.max(-field.limit, Math.min(field.limit, scaled)) || 0;
  });
}

/** Rozkaz z listy liczb. Null, gdy lista nie pasuje do pól, więc nadaje się też do sprawdzania cudzych wiadomości. */
export function unpack<I extends Input>(fields: { readonly [K in keyof I]: Field }, numbers: unknown): I | null {
  const names = Object.keys(fields);
  if (!Array.isArray(numbers) || numbers.length !== names.length) return null;
  const input: Input = {};
  for (const [i, name] of names.entries()) {
    const value: unknown = numbers[i];
    const field = fields[name]!;
    if (typeof value !== 'number' || !Number.isInteger(value)) return null;
    if (typeof field === 'string') {
      if (value !== 0 && value !== 1) return null;
      input[name] = value === 1;
    } else {
      if (value < -field.limit || value > field.limit) return null;
      input[name] = value / field.scale;
    }
  }
  return input as I;
}

/** Ten sam rozkaz bez pojedynczych naciśnięć. Tym zastępujemy rozkaz, który nie doszedł na czas. */
export function hold<I extends Input>(fields: { readonly [K in keyof I]: Field }, input: I): I {
  const result: Input = { ...input };
  for (const name in fields) if (fields[name] === 'press') result[name] = false;
  return result as I;
}

/** Dokłada naciśnięcia ze spóźnionego rozkazu, razem z ich celem, żeby strzał nie przepadł przez jedno czknięcie sieci. */
export function addPresses<I extends Input>(fields: { readonly [K in keyof I]: Field }, input: I, late: I): I {
  const result: Input = { ...input };
  for (const name in fields) {
    const field: Field = fields[name];
    if (field === 'press') result[name] ||= late[name]!;
    else if (field !== 'held' && field.with && late[field.with] && !input[field.with]) result[name] = late[name]!;
  }
  return result as I;
}

/** Krótki skrót stanu. Gdy u gracza wyjdzie inny niż na serwerze, trzeba mu przysłać cały stan. */
export function fingerprint(state: State): number {
  const text = JSON.stringify(state);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** Wszystko, co mapa chce wiedzieć o skończonej partii. */
export const resultOf = <S extends State>(rules: { places(state: S): number[]; tally(state: S): Tally[] }, state: S): MinigameResult => ({ places: rules.places(state), tally: rules.tally(state) });

import { TICKS_PER_SECOND } from '../../data/rules.ts';

const S = TICKS_PER_SECOND;

/** Czym zatyka się dziury i na ile sekund to starcza. */
export const ITEMS = [
  { key: 'slipper', holds: 15 },
  { key: 'bread', holds: 11 },
  { key: 'medal', holds: 19 },
  { key: 'sock', holds: 13 },
  { key: 'sausage', holds: 12 },
  { key: 'photo', holds: 16 },
] as const;
export type ItemKey = (typeof ITEMS)[number]['key'];

/** Okręt podwodny: liczby. Długości w metrach, czas w tickach, a woda od 0 (sucho) do 1 (po sufit). */
export const RULES = {
  maxPlayers: 16,
  rounds: 2,
  seats: 4 * S,
  flood: 80 * S,
  sunk: 6 * S,

  /** Przedział: jak jest długi, gdzie stoją pompy i zawór, a gdzie mogą się zrobić dziury. */
  room: 6,
  pumps: [0.5, 5.5],
  valve: 3,
  spots: [1.15, 1.75, 2.35, 3.65, 4.25, 4.85],
  /** Z jak daleka sięga się do rzeczy. Dalej stać nie można niż `wall` od ściany. */
  reach: 0.48,
  wall: 0.45,
  /** Bieg, ile zabiera mu woda po sufit i jak szybko łapie się tempo. */
  run: 4.6 / S,
  wade: 0.42,
  grip: 0.3,

  /** Dziura: ile wody na tick i o ile więcej na końcu rundy, bo okręt jest coraz głębiej. */
  leak: { flow: 0.0125 / S, deeper: 1.2 },
  /** W tych sekundach każdemu puszcza kadłub. Wszystkim naraz, więc nikt nie ma pecha. */
  cracks: [1, 7, 14, 21, 28, 34, 40, 46, 51, 56, 61, 65, 69, 73, 76],
  /** Ile trzeba trzymać, żeby zatkać dziurę albo docisnąć łatę, na ile starcza dociśnięcie i kiedy łata zaczyna się trząść. */
  patch: { ticks: 46, press: 16, more: 9 * S, loose: 3.5 * S },

  /**
   * Pompa. `beat` to odstęp ruchów, który skraca się o `faster` z każdym celnym. Trafienie w rytm to `good`, prawie to `near`, a po `lost` rytm przepada.
   * `water` to jeden ruch, `more` tyle dokłada każdy celny pod rząd, a `weak` zostaje z ruchu nie w rytm.
   */
  pump: { beat: 40, faster: 3.5, good: 4, near: 10, lost: 70, water: 0.014, more: 0.7, combo: 5, weak: 0.15, late: 9 },
  /** Grzanie: ile daje ruch celny i zły, ile stygnie na tick, po ilu tickach postoju i na ile pompa się zaciera. */
  heat: { good: 0.07, bad: 0.13, cool: 0.13 / S, rest: 50, jam: 4.5 * S },
  /** Zawór: ile trzyma, po ilu wraca, ile razy tyle wody oddaje i na ile ogłusza. */
  shut: { ticks: 100, again: 18 * S, back: 3, stun: 75, heat: 0.3 },

  /** Bomba głębinowa: kiedy spada, na ile wcześniej ją słychać, ile robi dziur i na ile ogłusza. */
  charge: { at: [20, 40, 60], warn: 4 * S, holes: 2, stun: 45 },

  /** Utopiony: jak szybko pływa, ile wierci, ile odpoczywa i na ile ogłusza go uderzenie od spodu. */
  diver: { swim: 6 / S, ticks: 100, again: 11 * S, stun: 150 },

  /** Punkt za każdego, kto utonął w Twojej wodzie. Twoja musi być co najmniej `least` przedziału, a z czasem się liczy coraz mniej. */
  kill: { points: 1, least: 0.1, fade: 0.9988 },

  /** Olej do pompy ze sklepu: wolniej się grzeje i ciągnie trochę więcej, ale podłoga jest śliska i dłużej się hamuje. */
  oil: { heat: 0.6, more: 1.12, grip: 0.15 },
  /** Zepsuta grochówka: tyle wody więcej na początku. */
  sick: 0.06,
} as const;

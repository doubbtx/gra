import { TICKS_PER_SECOND } from '../../data/rules.ts';

const S = TICKS_PER_SECOND;

/** Co stoi na mapie i na horyzoncie. Po tym poznaje się okolicę. */
export const MARKS = ['church', 'mill', 'house', 'pond', 'trees', 'trees', 'trees'] as const;
export type MarkKind = (typeof MARKS)[number];

/** Artyleria na ślepo: liczby. Długości w kratkach mapy, czas w tickach. Huk leci dokładnie kratkę na sekundę. */
export const RULES = {
  maxPlayers: 16,
  ready: 7 * S,
  fight: 115 * S,
  /** Cisza po walce. W tym czasie spadają ostatnie pociski. */
  calm: 5 * S,
  /** Odtajnienie akt: powtórka całej walki i jej podsumowanie. */
  replay: 15 * S,
  verdict: 6 * S,

  /** Korby. Lufa obraca się w ticku o kąt podany jako sinus (niecałe 3 stopnie), a cel odsuwa się o `reach`. */
  crank: { sin: 0.05, reach: 0.09, least: 1 },
  /** Strzał: ładowanie, podczas którego nie da się też ruszyć działa, lot (`fly` + `cell` za każdą kratkę) i na ile przed upadkiem słychać gwizd. */
  shell: { load: 5.2 * S, fly: 50, cell: 8, whistle: 60 },
  /** Wybuch: w tym promieniu działo jest do kasacji, a w tym słychać gwizd. */
  blast: { kill: 0.42, hear: 1.1 },
  /** Błysk widać trochę obok działa (`blur`), a pamięta się go tak długo, aż huk dojdzie na drugi koniec mapy. */
  flash: { blur: 0.25, keep: 17 * S },
  /** Pchanie na sąsiednie stanowisko, w kratkach na tick: zwykłe, ciche, ciche z filcem ze sklepu i mnożnik po grochówce. `far` to najdalsze sąsiednie stanowisko. */
  push: { fast: 0.55 / S, soft: 0.33 / S, felt: 0.48 / S, sick: 0.75, far: 1.75 },
  /** Skrzypienie: co ile kratek drogi i z jak daleka je słychać. */
  squeak: { every: 0.22, hear: 3 },
  /** Petarda błyska jak działo na stanowisku obok celownika. `trick`: tak długo można się na nią nabrać. Płacą za nią najwyżej trzy osoby (`worth`), bo w szesnaście jedna petarda dawała więcej niż trzy trafienia. */
  cracker: { start: 1, most: 2, every: 25 * S, reach: 5, fly: 50, trick: 11 * S, near: 0.75, worth: 3 },
  /** Kto tyle nie strzela, temu szeregowy kicha i wszyscy wiedzą, gdzie stoi. */
  sneeze: { after: 15 * S, again: 8 * S, warn: 4 * S },
  /** Nowe działo po rozwaleniu. */
  back: 5 * S,

  points: { kill: 3, fooled: 1, lost: -2 },
} as const;

/** Mapa w kratkach i liczba stanowisk. Rosną z liczbą osób, żeby strzał w ciemno rzadko trafiał. */
export const sizeOf = (players: number): { w: number; h: number; spots: number } => {
  const w = Math.round(5.6 + players * 0.53);
  return { w, h: Math.round(w * 0.58), spots: 4 + players * 5 };
};

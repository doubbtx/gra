import { TICKS_PER_SECOND } from '../../data/rules.ts';

const S = TICKS_PER_SECOND;

/** Co leży w skrzyni ze spadochronu: trzy pociski naraz, jeden wielki albo smar, po którym działo nie skrzypi. */
export const LOOT = ['salvo', 'big', 'oil'] as const;
export type Loot = (typeof LOOT)[number];
/** Co wystaje z mgły i zasłania drogę. */
export const BLOCKS = ['trees', 'house', 'pond', 'hay', 'church'] as const;
export type BlockKind = (typeof BLOCKS)[number];

/** Artyleria na ślepo: liczby. Długości w metrach, prędkość w metrach na sekundę, czas w tickach. */
export const RULES = {
  maxPlayers: 16,
  rounds: 3,
  ready: 4 * S,
  /** Cała walka i ile z niej jest już bez mgły. Gdy zostanie jeden, runda kończy się po `calm`. */
  fight: 66 * S,
  clear: 16 * S,
  /** Gdy zostaje dwóch, mgła opada po tylu tickach. */
  duel: 2 * S,
  calm: 1.6 * S,
  rest: 5.5 * S,

  /** Działo: promień, prędkość zwykła, po cichu, po cichu z filcem ze sklepu i ze zgubionym kołem (mnożnik), rozpęd i jak daleko widać przez mgłę. */
  gun: { r: 1.1, fast: 3.7, soft: 2.1, felt: 2.9, broken: 0.72, grip: 0.14, sight: 5.5, hp: 4 },
  /** Strzał: przeładowanie, lot (`fly` + `meter` za każdy metr), najbliższy cel i odrzut. Przez ostatnie `seen` ticków pocisk widzą wszyscy. */
  shell: { load: 3.5 * S, fly: 58, meter: 1.55, least: 4, kick: 0.045, seen: 52 },
  /** Wybuch: `kill` zabiera `direct` sił, a `graze` jedną, i jak dużą dziurę robi we mgle na jak długo. Wielki pocisk ma wszystko `big` razy większe. */
  blast: { direct: 3, kill: 1.6, graze: 3.1, hole: 4.5, light: 1.9 * S, big: 1.65, push: 0.09 },
  /** Petarda: jak daleko doleci, po ilu tickach błyśnie, ile ich jest na start i najwięcej. Kto przez `trick` ticków strzeli bliżej niż `near` od niej, ten dał się nabrać. */
  cracker: { reach: 16, fly: 50, start: 2, most: 3, again: 0.6 * S, trick: 4 * S, near: 4 },
  /** Skrzypienie: co ile metrów drogi, jak daleko je słychać i o ile się myli ucho. */
  squeak: { every: 1.5, hear: 20, blur: 1 },
  /** Kto tyle nie strzela, ten kicha i wszyscy wiedzą, gdzie stoi. Potem co `again`. */
  sneeze: { after: 11 * S, again: 6 * S, warn: 3 * S },
  /** Skrzynia: pierwsza, co ile następna, jak długo spada i leży, skąd się ją bierze i na ile starcza smaru. */
  crate: { first: 7 * S, every: 13 * S, fall: 3 * S, stay: 18 * S, reach: 1.9, oil: 22 * S, gap: 2.7 },
  /** Balon po rozwaleniu działa: prędkość, ile widzi pod sobą, lot racy i worka, przerwa, raca i worek z piaskiem. */
  balloon: { speed: 6.5, sight: 5, fall: 40, again: 5 * S, flare: 5.5, light: 3.5 * S, sack: 1.8, stun: 1.3 * S, rise: 1.4 * S },
  cow: { speed: 0.9, r: 0.9, many: (players: number): number => 3 + Math.round(players / 4) },

  points: { kill: 3, graze: 1, alive: 2, flare: 1 },
} as const;

/** Pole rośnie z liczbą osób, żeby trafienie nigdy nie było samym szczęściem ani samym szukaniem. */
export const sizeOf = (players: number): { w: number; h: number } => {
  const w = Math.min(68, 32 + players * 2.5);
  return { w, h: w * 0.56 };
};

export type EndKey = 'gut' | 'upper' | 'clap' | 'slam' | 'lift' | 'whiskers' | 'knee' | 'stomp' | 'wall' | 'pile' | 'twins' | 'rubber' | 'crush' | 'heart';

/**
 * Wykończenia, czyli jak z bliska skończyć kogoś, kto ledwo się trzyma. W zasadach to tylko numer i czas, a co
 * wtedy widać, mówi `ui/ends.ts`. `rise` to ruch bijącego w pionie, w metrach na tick.
 */
export const ENDS: readonly { key: EndKey; ticks: number; rise: number }[] = [
  /** Naładowany mocny cios: pięść wychodzi plecami. */
  { key: 'gut', ticks: 42, rise: 0 },
  /** Trzeci zwykły z serii: podbródkowy. */
  { key: 'upper', ticks: 20, rise: 0 },
  /** Klaśnięcie z bliska, z głową między dłońmi. */
  { key: 'clap', ticks: 22, rise: 0 },
  /** Chwyt z przodu, po jednym na gatunek: Osiłek, Śmigacz i Kombinator. */
  { key: 'slam', ticks: 40, rise: -1.15 },
  { key: 'lift', ticks: 42, rise: 0.5 },
  { key: 'whiskers', ticks: 38, rise: 0 },
  /** Chwyt od tyłu: złamanie na kolanie. */
  { key: 'knee', ticks: 34, rise: 0 },
  /** Zryw w leżącego. */
  { key: 'stomp', ticks: 14, rise: 0 },
  /** Mocny cios w kogoś, kto ma ścianę za plecami. */
  { key: 'wall', ticks: 30, rise: 0 },
  /** Moce: Wielka pięść, Rozdwojenie, Gumowe ręce, Kolos i Złodziej. */
  { key: 'pile', ticks: 42, rise: -1.3 },
  { key: 'twins', ticks: 40, rise: 0 },
  { key: 'rubber', ticks: 42, rise: 0 },
  { key: 'crush', ticks: 34, rise: 0 },
  { key: 'heart', ticks: 42, rise: 0 },
];
const indexOf = (key: EndKey): number => ENDS.findIndex((end) => end.key === key);
export const END = Object.fromEntries(ENDS.map(({ key }) => [key, indexOf(key)])) as Record<EndKey, number>;

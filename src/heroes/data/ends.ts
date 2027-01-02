export type EndKey = 'gut' | 'upper' | 'clap' | 'slam' | 'lift' | 'whiskers' | 'knee' | 'stomp' | 'wall' | 'pile' | 'twins' | 'rubber' | 'crush' | 'heart'
  | 'eyes' | 'hammer' | 'carpet' | 'slices' | 'inside' | 'metal' | 'neck' | 'again' | 'arm';

/**
 * Wykończenia, czyli jak z bliska skończyć kogoś, kto ledwo się trzyma. W zasadach to tylko numer i czas, a co
 * wtedy widać, mówi `ui/ends.ts`. Najwyżej sekunda, bo bijący stoi wtedy w miejscu. Przy 0,3–0,7 s autor pisał, że są „bardzo niewidoczne”.
 * `rise` to ruch bijącego w pionie, w metrach na tick.
 */
export const ENDS: readonly { key: EndKey; ticks: number; rise: number }[] = [
  /** Naładowany mocny cios: pięść wychodzi plecami. */
  { key: 'gut', ticks: 58, rise: 0 },
  /** Trzeci zwykły z serii: podbródkowy. */
  { key: 'upper', ticks: 36, rise: 0 },
  /** Klaśnięcie z bliska, z głową między dłońmi. */
  { key: 'clap', ticks: 42, rise: 0 },
  /** Chwyt z przodu, po jednym na gatunek: Osiłek, Śmigacz i Kombinator. */
  { key: 'slam', ticks: 52, rise: -1.0 },
  { key: 'lift', ticks: 56, rise: 0.4 },
  { key: 'whiskers', ticks: 56, rise: 0 },
  /** Chwyt od tyłu: złamanie na kolanie. */
  { key: 'knee', ticks: 52, rise: 0 },
  /** Zryw w leżącego. */
  { key: 'stomp', ticks: 30, rise: 0 },
  /** Mocny cios w kogoś, kto ma ścianę za plecami. */
  { key: 'wall', ticks: 46, rise: 0 },
  /** Moce: Wielka pięść, Rozdwojenie, Gumowe ręce, Kolos i Złodziej. */
  { key: 'pile', ticks: 56, rise: -1.05 },
  { key: 'twins', ticks: 56, rise: 0 },
  { key: 'rubber', ticks: 56, rise: 0 },
  { key: 'crush', ticks: 54, rise: 0 },
  { key: 'heart', ticks: 60, rise: 0 },
  /** Laser z oczu, Rzut czym popadnie, Żywa kula, Prędkość, Skok w miejscu, Magnes, Niewidzialność, Cofnięcie i Odrastanie. */
  { key: 'eyes', ticks: 56, rise: 0 },
  { key: 'hammer', ticks: 58, rise: 0 },
  { key: 'carpet', ticks: 50, rise: 0 },
  { key: 'slices', ticks: 56, rise: 0 },
  { key: 'inside', ticks: 50, rise: 0 },
  { key: 'metal', ticks: 58, rise: 0 },
  { key: 'neck', ticks: 56, rise: 0 },
  { key: 'again', ticks: 60, rise: 0 },
  { key: 'arm', ticks: 56, rise: 0 },
];
const indexOf = (key: EndKey): number => ENDS.findIndex((end) => end.key === key);
export const END = Object.fromEntries(ENDS.map(({ key }) => [key, indexOf(key)])) as Record<EndKey, number>;

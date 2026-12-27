export type GunKey = 'choice' | 'veteran' | 'air' | 'tank' | 'tender';

/** Broń na strzelnicy. Czas w tickach (60 na sekundę), odległości w metrach, a kąty w tysięcznych odległości. */
export type Gun = {
  key: GunKey;
  name: string;
  /** Jedno zdanie na wydaniu broni. Mówi, czego się spodziewać, ale nie podaje liczb, bo resztę trzeba wyczuć. */
  how: string;
  speed: number;
  /** Część prędkości, którą pocisk traci na każdym metrze. Im więcej, tym mocniej opada i skręca daleko. */
  drag: number;
  /** Ile razy mocniej niż w życiu znosi go wiatr. */
  wind: number;
  reload: number;
  /** Ile razy mocniej buja się luneta. */
  sway: number;
  /** O ile tysięcznych podrywa lunetę po strzale. */
  kick: number;
  /** Krzywa lufa: o tyle tysięcznych znosi w bok, od i do. Ile dokładnie i w którą stronę, co partię się losuje. */
  bend: readonly [least: number, most: number];
};

/** Wszyscy strzelają zawsze z tej samej broni, więc jest po równo. Na 100 metrów każda oprócz krzywej trafia prosto w krzyż. */
export const GUNS: readonly Gun[] = [
  { key: 'choice', name: 'Wyborowa', how: 'Szybki pocisk i spokojna luneta. Ktoś podpisał, że oddasz.', speed: 880, drag: 0.0014, wind: 1.6, reload: 100, sway: 0.85, kick: 2, bend: [0, 0] },
  { key: 'veteran', name: 'Dziadek z 1891', how: 'Pocisk leci wolno i mocno opada, a kolba kopie w ramię.', speed: 640, drag: 0.0014, wind: 1.7, reload: 112, sway: 1.1, kick: 9, bend: [0, 0] },
  { key: 'air', name: 'Wiatrówka z festynu', how: 'Śrut znosi byle podmuch, ale przeładowuje się raz-dwa.', speed: 720, drag: 0.0012, wind: 4.6, reload: 52, sway: 1, kick: 0, bend: [0, 0] },
  { key: 'tank', name: 'Przeciwpancerna', how: 'Leci prawie prosto, ale następny nabój wejdzie za trzy sekundy.', speed: 1200, drag: 0.0008, wind: 1.2, reload: 180, sway: 1.35, kick: 12, bend: [0, 0] },
  { key: 'tender', name: 'Z przetargu', how: 'Wygrała ceną. Lufa jest krzywa i zawsze znosi w tę samą stronę.', speed: 800, drag: 0.0015, wind: 1.6, reload: 96, sway: 1, kick: 3, bend: [5, 9] },
];

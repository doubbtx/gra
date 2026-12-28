export type PowerKey = 'laser' | 'fist' | 'clap' | 'speed' | 'blink' | 'magnet' | 'ghost' | 'rewind' | 'thief';

/** Moce. Przed połową losuje się po jednej z każdej grupy, więc nikt nie dostaje trzech słabych. */
export const GROUPS = ['Siła', 'Ruch', 'Podstęp'] as const;

export type Power = {
  key: PowerKey;
  group: 0 | 1 | 2;
  name: string;
  /** Jedno zdanie na okładkę. */
  how: string;
  /** Haczyk: czym się za tę moc płaci. */
  but: string;
  /** Kolor okładki. */
  paint: string;
  /** Po ilu tickach można użyć jej znowu. */
  wait: number;
};

export const POWERS: readonly Power[] = [
  { key: 'laser', group: 0, name: 'Laser z oczu', how: 'Trzymaj i pal wszystko, na co patrzysz.', but: 'Sam prawie nic wtedy nie widzisz.', paint: '#e2412f', wait: 0 },
  { key: 'fist', group: 0, name: 'Wielka pięść', how: 'Jeden cios przez pół miasta.', but: 'Zamach widać z daleka.', paint: '#f0a31c', wait: 540 },
  { key: 'clap', group: 0, name: 'Klaśnięcie', how: 'Fala zrywa dachy i rozrzuca wszystkich przed Tobą.', but: 'Bardziej rozrzuca, niż boli.', paint: '#3f7fd0', wait: 430 },
  { key: 'speed', group: 1, name: 'Prędkość', how: 'Dziesięć ciosów każdemu, kto stoi na drodze.', but: 'Prawie nie skręcasz, a ściana boli.', paint: '#e8c51d', wait: 430 },
  { key: 'blink', group: 1, name: 'Skok w miejscu', how: 'Lądujesz za plecami tego, na kogo patrzysz. Następny cios jest mocniejszy.', but: 'Masz na niego niecałą sekundę.', paint: '#7c4fc4', wait: 330 },
  { key: 'magnet', group: 1, name: 'Magnes', how: 'Przyciąga rywala przez wszystkie ściany po drodze. Z klawiszem S odpycha.', but: 'Przyciągnięty jest bardzo blisko Ciebie.', paint: '#c23a5c', wait: 400 },
  { key: 'ghost', group: 2, name: 'Niewidzialność', how: 'Znikasz na cztery sekundy, a pierwszy cios boli bardziej.', but: 'Peleryny to niestety nie obejmuje.', paint: '#3a9a8c', wait: 460 },
  { key: 'rewind', group: 2, name: 'Cofnięcie', how: 'Wracasz tam, gdzie byłeś trzy sekundy temu, z tamtymi siłami i mocniejszym ciosem. Działa też w locie.', but: 'Rywale zostają tam, gdzie są.', paint: '#4a5cc0', wait: 420 },
  { key: 'thief', group: 2, name: 'Złodziej', how: 'Trafiony oddaje Ci swoją moc na dziesięć sekund.', but: 'Dopóki nikogo nie okradniesz, nie masz nic.', paint: '#4d4456', wait: 360 },
];

export const indexOf = (key: PowerKey): number => POWERS.findIndex((p) => p.key === key);
export const LASER = indexOf('laser');
export const FIST = indexOf('fist');
export const CLAP = indexOf('clap');
export const SPEED = indexOf('speed');
export const BLINK = indexOf('blink');
export const MAGNET = indexOf('magnet');
export const GHOST = indexOf('ghost');
export const REWIND = indexOf('rewind');
export const THIEF = indexOf('thief');

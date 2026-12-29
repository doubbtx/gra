export type PowerKey = 'laser' | 'fist' | 'clap' | 'speed' | 'blink' | 'magnet' | 'ghost' | 'rewind' | 'thief' | 'toss' | 'ball' | 'arms' | 'giant' | 'twins' | 'regrow';

/**
 * Gatunki bohaterów. Przed połową losuje się po jednej mocy z każdego, więc nikt nie dostaje trzech słabych, a razem
 * z mocą wybiera się strój, styl bicia i trochę inne liczby (`RULES.kinds`).
 */
export const KINDS = [
  { name: 'Osiłek', gift: 'Bije mocniej, lata wolniej' },
  { name: 'Śmigacz', gift: 'Lata szybciej, częściej robi zryw' },
  { name: 'Kombinator', gift: 'Najmocniej bije w plecy' },
] as const;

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
  { key: 'magnet', group: 1, name: 'Magnes', how: 'Przyciąga rywala przez wszystkie ściany po drodze. Z klawiszem S odpycha.', but: 'Przyciągnięty jest bardzo blisko Ciebie.', paint: '#c23a5c', wait: 430 },
  { key: 'ghost', group: 2, name: 'Niewidzialność', how: 'Znikasz na cztery sekundy, a pierwszy cios boli bardziej.', but: 'Peleryny to niestety nie obejmuje.', paint: '#3a9a8c', wait: 460 },
  { key: 'rewind', group: 2, name: 'Cofnięcie', how: 'Wracasz tam, gdzie byłeś trzy sekundy temu, z tamtymi siłami i mocniejszym ciosem. Działa też w locie.', but: 'Rywale zostają tam, gdzie są.', paint: '#4a5cc0', wait: 380 },
  { key: 'thief', group: 2, name: 'Złodziej', how: 'Trafiony oddaje Ci swoją moc na dziesięć sekund.', but: 'Dopóki nikogo nie okradniesz, nie masz nic.', paint: '#4d4456', wait: 360 },
  { key: 'toss', group: 0, name: 'Rzut czym popadnie', how: 'Wyrywasz kawał domu, a jak nie ma domu, to łapiesz auto, i rzucasz tam, gdzie patrzysz.', but: 'Leci łukiem, więc na daleko celuj wyżej.', paint: '#b5642c', wait: 360 },
  { key: 'ball', group: 0, name: 'Żywa kula', how: 'Lecisz jak z armaty, na wylot przez domy i przez ludzi.', but: 'Każda ściana boli też Ciebie, a na końcu kręci Ci się w głowie.', paint: '#59606e', wait: 460 },
  { key: 'arms', group: 1, name: 'Gumowe ręce', how: 'Łapiesz rywala z daleka, wymachujesz nim i puszczasz tam, gdzie patrzysz.', but: 'Ręce masz wtedy zajęte i każdy może Ci przyłożyć.', paint: '#e07a9c', wait: 430 },
  { key: 'giant', group: 1, name: 'Kolos', how: 'Rośniesz dwa razy. Ściany pękają od samego przechodzenia, a ciosy bolą bardziej.', but: 'Latasz powoli i trudno w Ciebie nie trafić.', paint: '#5c9a3c', wait: 480 },
  { key: 'twins', group: 2, name: 'Rozdwojenie', how: 'Obok lecą dwie Twoje kopie i biją razem z Tobą. Nikt nie wie, która to Ty.', but: 'Kopia znika od jednego ciosu.', paint: '#2f8fb5', wait: 460 },
  { key: 'regrow', group: 2, name: 'Odrastanie', how: 'Urywasz sobie rękę i bijesz nią jak pałką. Zanim odrośnie, wracają Ci siły.', but: 'Jedną ręką nie naładujesz mocnego ciosu.', paint: '#9c2f4a', wait: 480 },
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
export const TOSS = indexOf('toss');
export const BALL = indexOf('ball');
export const ARMS = indexOf('arms');
export const GIANT = indexOf('giant');
export const TWINS = indexOf('twins');
export const REGROW = indexOf('regrow');

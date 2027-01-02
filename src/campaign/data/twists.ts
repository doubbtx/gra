import type { MinigameKey } from './minigames.ts';

/** Dziwna runda: co trzecia minigra ma jedno utrudnienie, takie samo dla wszystkich. Co robi z rozkazami, liczy src/net/twists.ts. */
export const TWISTS = ['double', 'fast', 'drunk', 'mirror', 'wet', 'dark', 'heads'] as const;
export type Twist = (typeof TWISTS)[number];

/** Co ile rund wypada dziwna. */
export const STRANGE_EVERY = 3;

/** Nazwa na pieczątkę, jedno zdanie na kartę i krótkie przypomnienie już w grze. */
export const TWIST: Readonly<Record<Twist, { name: string; how: string; note: string }>> = {
  double: { name: 'Podwójna stawka', how: 'Kwatermistrz pomylił listy. Za miejsca w tej minigrze dostaniecie dwa razy tyle.', note: 'Podwójna stawka: miejsca liczą się podwójnie' },
  fast: { name: 'Kurs przyspieszony', how: 'Inspekcja przyjeżdża za chwilę. Wszystko dzieje się o jedną czwartą szybciej.', note: 'Kurs przyspieszony: wszystko idzie szybciej' },
  drunk: { name: 'Po imieninach pułkownika', how: 'Nikt tu nie idzie prosto. Znosi Cię raz w lewo, raz w prawo.', note: 'Po imieninach pułkownika: znosi Cię na boki' },
  mirror: { name: 'Nowy regulamin', how: 'Od dziś lewo to prawo, a prawo to lewo. Dotyczy nóg i kierownicy, a nie myszy.', note: 'Nowy regulamin: lewo to prawo' },
  wet: { name: 'Świeżo po myciu', how: 'Pani Jadzia właśnie umyła podłogę. Wolno się rozpędzasz, a zatrzymać się nie ma jak.', note: 'Świeżo po myciu: ślisko' },
  dark: { name: 'Niezapłacony prąd', how: 'Widać tylko to, co masz przed nosem. Co kilkanaście sekund światło na chwilę wraca.', note: 'Niezapłacony prąd: światło wraca co kilkanaście sekund' },
  heads: { name: 'Sodówka uderzyła do głowy', how: 'Wszystkim urosły głowy. Poza godnością niczego to nie zmienia.', note: 'Sodówka uderzyła do głowy' },
};

/** Co pasuje do minigry. Podwójna stawka pasuje zawsze. */
export const FITS: Readonly<Record<MinigameKey, readonly Exclude<Twist, 'double'>[]>> = {
  'one-bullet': ['fast', 'drunk', 'mirror', 'wet', 'dark'],
  swap: ['fast', 'drunk', 'mirror', 'wet', 'heads'],
  loop: ['fast', 'drunk', 'mirror', 'wet', 'heads'],
  parade: [],
  rally: ['fast', 'drunk', 'mirror', 'dark'],
  snipers: [],
  portrait: [],
  dictation: [],
  exam: [],
  crew: ['fast', 'mirror', 'dark'],
  smuggle: [],
  enigma: [],
  assembly: ['fast'],
  vip: ['fast'],
  workshop: ['fast', 'drunk', 'mirror', 'wet', 'dark'],
  airdrop: ['fast', 'drunk', 'mirror'],
  auction: [],
  corporal: ['fast', 'drunk', 'mirror', 'wet', 'heads'],
  liar: [],
  bomb: ['fast'],
  planes: ['fast', 'dark'],
  heroes: ['fast', 'dark', 'heads'],
  nail: ['heads'],
  submarine: ['mirror', 'heads'],
  palant: ['fast', 'heads'],
  szlaban: ['fast', 'heads'],
  poczta: ['fast', 'heads'],
  lopata: ['fast', 'heads'],
  handcar: ['mirror', 'dark', 'heads'],
  fog: ['fast', 'drunk', 'mirror', 'heads'],
  scrap: ['fast', 'drunk', 'mirror', 'dark'],
  junk: ['fast', 'drunk', 'mirror', 'wet', 'dark'],
};

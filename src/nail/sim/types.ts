import type { Kind } from '../data/rules.ts';

export type Input = {
  /** Uderzenie, w który gwóźdź (0 lewy, 1 prawy) i ile milisekund po sygnale, według ekranu gracza. */
  hit: boolean;
  side: number;
  ms: number;
  fist: boolean;
  /** Kłopot dla tej osoby. */
  pick: boolean;
  whom: number;
};

export type Nail = {
  kind: Kind;
  /** Ile ticków trzeba czekać. */
  wait: number;
  /** Który z dwóch gwoździ puszcza szeregowy. */
  side: number;
  /** Fałszywe ruchy: tick od początku czekania i rodzaj (0 drgnięcie, 1 rozchylone palce, 2 gęś). */
  fakes: [at: number, what: number][];
  /** Kiedy ręka leży na długim gwoździu, w milisekundach od sygnału. */
  backs: [from: number, to: number][];
  /** Odstęp między puknięciami w milisekundach. */
  beat: number;
  /** Kłopot, który może zrobić najszybszy. */
  gift: number;
};

export type Player = {
  points: number;
  /** Pierwsze miejsca i uderzenia po palcach. */
  firsts: number;
  falls: number;
  /** Najszybsza reakcja w partii, w milisekundach. Zero to jeszcze żadna. */
  best: number;
  /** Wynik tego gwoździa w milisekundach albo -1. Przy pukaniu to, o ile się pomylono, a `off` mówi, w którą stronę. */
  ms: number;
  off: number;
  /** Uderzenia w ten gwóźdź i czas pierwszego oraz ostatniego. */
  hits: number;
  first: number;
  last: number;
  /** Koniec z tym gwoździem: 0 gra, 1 wbity, 2 palce, 3 śruba, 4 nie wbity, 5 nie ruszona śruba. */
  done: number;
  /** Do tej milisekundy gwoździa albo do tego ticku młotek jest zajęty. */
  lock: number;
  numb: number;
  place: number;
  gain: number;
  /** Kłopot przy tym gwoździu i przy następnym: 0 nic, potem numer z `TROUBLES` plus jeden. `from` to od kogo. */
  trouble: number;
  next: number;
  from: number;
  /** Może wybrać, komu zrobi kłopot. */
  picks: boolean;
  fists: number;
  /** Naparstek ze sklepu i to, czy uratował już palce przy tym gwoździu. */
  thimble: boolean;
  saved: boolean;
  /** Ile gwoździ jeszcze przesiedzi po zepsutej grochówce. */
  sick: number;
};

export type GameEvent =
  | { type: 'show'; nail: number; kind: Kind }
  | { type: 'fake'; what: number }
  | { type: 'go' | 'score' | 'over' }
  | { type: 'knock'; n: number }
  | { type: 'back' }
  | { type: 'strike'; player: number; side: number; good: boolean }
  | { type: 'fingers'; player: number; side: number; saved: boolean }
  | { type: 'screw' | 'bounce' | 'in'; player: number }
  | { type: 'fist'; player: number }
  | { type: 'pick'; player: number; on: number; what: number };

export type NailState = {
  tick: number;
  phase: 'show' | 'wait' | 'go' | 'score' | 'over';
  phaseAt: number;
  phaseEndsAt: number;
  /** Numer gwoździa. */
  nail: number;
  plan: Nail[];
  players: Player[];
  /** Ostatnie walnięcie pięścią. */
  slam: { by: number; at: number };
  events: GameEvent[];
};

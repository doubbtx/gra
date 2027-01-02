export const TICKS_PER_SECOND = 60;
const S = TICKS_PER_SECOND;

/** Wszystkie liczby Chowanego w graty. Długości w metrach, prędkości w metrach na sekundę, czas w tickach po 1/60 sekundy. */
export const RULES = {
  maxPlayers: 16,
  /** Runda: chowanie, szukanie i chwila, w której wszyscy się pokazują. Kto szuka sam, ma więcej czasu. */
  hideTicks: 10 * S,
  huntTicks: (seekers: number) => (seekers > 1 ? 56 : 70) * S,
  showTicks: 4 * S,
  /** Szuka po tyle osób naraz. Przy większej grupie więcej, żeby rund było najwyżej cztery. */
  seekers: (players: number) => Math.max(2, Math.ceil(players / 4)),
  /** Tyle miejsca przy drzwiach zawsze jest puste. */
  lobby: { x: 2.8, y: 1.8 },
  /** Jak blisko okna trzeba podejść, żeby wyrzucić przez nie łup. */
  exit: { reach: 1.35 },
  /** Jak daleko od drzwi stoją schowani na początku rundy. */
  start: { near: 1.6, far: 6.5 },
  /** Kwatermistrz: skąd patrzy, jak szybko chodzi i strzela, ile wypisuje kwit znalezionemu i na ile zacina mu się broń po strzale w prawdziwy grat. */
  seeker: { speed: 4.4, eye: 1.62, radius: 0.36, again: 42, caught: 110, range: 20, slack: 0.07, fine: 3 * S, pellet: 60 },
  /** Schowany: szybko, dopóki się chowa, a potem już tylko drepcze, a z łupem jeszcze wolniej. */
  hider: { rush: 5, creep: 2.7, reach: 4, narrow: 0.82, change: 30, changeAgain: 120 },
  /** Łup: ile rzeczy leży w sali ponad liczbę schowanych, ile się uniesie, o ile każda zwalnia i co ile brzęczy w ruchu. */
  loot: { spare: 3, most: 3, slow: 0.1, touch: 0.42, again: 4 * S, apart: 2, fromExit: 5, clink: 66, prize: 0.12 },
  /** Znaleziony: chwilę stoi z rękami w górze, a potem wraca przez okno jako inny grat. */
  found: { radius: 0.36, dazed: 65, back: 6 * S },
  /** Kopniak w kolegę: gubi jedną rzecz i robi hałas. */
  kick: { reach: 0.8, again: 150 },
  /** Kto za długo stoi w jednym miejscu, ten nie wytrzyma. `far` to ile trzeba przejść, żeby zacząć liczyć od nowa. */
  noise: { still: 9 * S, next: 5 * S, far: 1.5, again: 7 * S, near: 4, count: 6 },
  /** Skarpety na butelki ze sklepu: łup brzęczy dwa razy rzadziej, ale mieszczą się tylko dwie rzeczy. */
  socks: { clink: 2.2, most: 2 },
  points: { found: 2, cheek: 1 },
  /** Widać na tyle po ciemku. Dotyczy botów, bo ludzie widzą to sami. */
  dark: 6,
  /** O ile zwalnia i przyspiesza się w sekundę. */
  gain: 30,
} as const;

/** Od tylu osób gra się w większej sali. */
export const CROWD = 9;
/** Sala: pół boku i okna, przez które wynosi się łup. Drzwi są po lewej, na środku. Druga jest dla dużej grupy. */
export const HALLS = [
  { w: 12, h: 8, exits: [{ x: 12, y: -4.6 }, { x: 12, y: 4.6 }, { x: -2.7, y: -8 }] },
  { w: 15.6, h: 10.4, exits: [{ x: 15.6, y: -6 }, { x: 15.6, y: 6 }, { x: -3.5, y: -10.4 }, { x: 3.5, y: 10.4 }] },
] as const;

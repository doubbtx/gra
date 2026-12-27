import { RULES } from './rules.ts';

const bottles = (n: number): string => (n === 1 ? 'jedną butelkę' : n === 2 ? 'dwie butelki' : 'trzy butelki');

/** Wszystkie teksty Przemytu. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Przemyt',
  lead: `Schowaj bimber w walizce tak, żeby nikt nie poznał go na prześwietleniu. Butelka, która przejedzie, to ${RULES.bottle[0]} zł.`,
  scoring: `Kto pierwszy skontroluje cudzą walizkę i znajdzie bimber, bierze ${RULES.find[0]} zł, a butelki przepadają. Za pustą kontrolę płacisz właścicielowi ${RULES.fine[0]} zł. Trzecia runda płaci podwójnie.`,
  controls: [
    { keys: ['Mysz'], text: 'układasz rzeczy w walizce' },
    { keys: ['Kółko', 'Q', 'E'], text: 'obracasz' },
    { keys: ['Spacja'], text: 'kontrola, a przy swojej walizce kopniak w maszynę' },
  ],
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Celnicy',
  difficulty: { easy: 'Zaspani', normal: 'Służbiści', hard: 'Starzy wyjadacze' },
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  next: 'Dalej',
  giveUp: 'Poddaję się',
  paused: 'Pauza',
  resume: 'Graj dalej',
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',
  money: (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n)} zł`,
  gain: (n: number) => `${n < 0 ? '−' : n ? '+' : ''}${Math.abs(n)} zł`,

  round: (n: number, all: number) => `Runda ${n} z ${all}`,
  stakes: (bottle: number) => `Butelka to ${bottle} zł`,
  preview: 'Tyle zobaczą inni',
  count: (n: number, all: number) => `W walizce ${n} z ${all}`,
  loot: (n: number, pay: number) => (n ? `Wieziesz ${bottles(n)} za ${n * pay} zł` : 'Bez bimbru. Zapłaci Ci tylko ten, kto da się nabrać'),
  full: 'Walizka pełna. Najpierw coś wyjmij',
  ready: 'Gotowe',
  waiting: 'Czekamy na resztę',
  sick: 'Grochówka. Pakujesz się za chwilę, a na kontrole nie masz dziś siły',

  whose: (n: number, all: number) => `Walizka ${n} z ${all}`,
  mine: 'Twoja walizka',
  check: 'Kontrola',
  noChecks: 'Nie masz już kontroli',
  kick: 'Kopnij w maszynę',
  kicked: 'Kopnięta. Śnieży',
  fake: 'Udawaj, że nic tam nie ma',
  passed: (n: number) => (n ? `Przewozi ${bottles(n)}` : 'Czysto. Nic nie było'),
  caught: (name: string, n: number) => `${name} znajduje ${bottles(n)}`,
  empty: (name: string) => `${name} trafia na pustą`,
  kept: 'Jedna została w podwójnym dnie',

  yourPlace: (place: number, money: number) => `Twoje miejsce: ${place}. Zarobek: ${TEXTS.money(money)}.`,
  someoneWins: (name: string) => `Wygrywa ${name}`,
  youWin: 'Wygrywasz',
  draw: 'Remis',
  columns: { bottles: 'Butelki', found: 'Złapane', fooled: 'Puste', money: 'Kasa' },
};

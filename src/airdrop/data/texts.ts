import type { Gauge } from './rules.ts';

/** Wszystkie teksty Desantu. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Desant',
  lead: 'Skaczesz ze skrzydła. Kto otworzy spadochron najniżej i przeżyje, dostaje najwięcej punktów.',
  scoring: 'Po drodze zbieraj puszki. Lądowanie w kole podwaja cały skok, a dziura w ziemi go zeruje. Można kopać innych i szarpać ich za linkę, żeby otworzyli za wcześnie. Omijaj gęsi: uczepiona pleców spowalnia, zjada punkty i opóźnia spadochron.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'lot w bok' },
    { keys: ['Shift'], text: 'głową w dół, czyli szybciej' },
    { keys: ['Spacja'], text: 'spadochron' },
    { keys: ['Lewy'], text: 'kopniak w najbliższego' },
    { keys: ['Prawy'], text: 'trzymaj, żeby otworzyć mu spadochron' },
  ],
  jump: (jump: number, all: number) => `Skok ${jump} z ${all}`,
  go: 'Skok!',
  /** Co jest nie tak z wysokościomierzem. */
  gauges: {
    fine: 'Wysokościomierz działa. Pierwszy i ostatni raz.',
    feet: 'Wysokościomierz jest z demobilu i liczy w stopach. Trzy stopy to mniej niż metr.',
    sea: (sea: number) => `Wysokościomierz liczy od poziomu morza, a poligon leży na ${sea} metrach.`,
    stuck: 'Wysokościomierz się zacina i rusza dopiero po chwili.',
    gone: 'Wysokościomierz przegrano w karty. Patrz na ziemię.',
  } satisfies Record<Exclude<Gauge, 'sea'>, string> & { sea: (sea: number) => string },
  geese: 'Uwaga na klucze gęsi.',
  windy: (speed: number) => `Do tego wieje ${speed} metrów na sekundę. Dym pokazuje dokąd.`,
  /** Przy strzałce wiatru. */
  wind: 'wiatr',
  clouds: 'Do tego są niskie chmury. Ziemię widać dopiero pod nimi.',
  unit: (gauge: Gauge, n: number): string => {
    if (gauge !== 'feet') return { fine: 'm', sea: 'm n.p.m.', stuck: 'm', gone: '' }[gauge];
    return n === 1 ? 'stopa' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'stopy' : 'stóp';
  },
  noGauge: 'brak',
  field: (sea: number) => `poligon: ${sea}`,
  pot: 'Ten skok',
  falling: (count: number) => (count === 1 ? 'Oprócz Ciebie spada 1' : `Oprócz Ciebie spada ${count}`),
  alone: 'Zostajesz ostatni! Otwieraj!',
  hintSteer: 'Leć po puszki, a potem nad koło. Dym pokazuje, gdzie jest.',
  hintOpen: 'Spacja otwiera spadochron. Potrzebuje około 40 metrów, a głową w dół 60.',
  hintChute: 'Celuj w koło. Z wciśniętym Shiftem opadasz szybciej, ale puść go przed ziemią.',
  held: (who: string) => `${who} ciągnie Cię za linkę! Lewy przycisk: kop`,
  prey: 'Lewy: kopniak. Prawy: szarpnij za linkę',
  goose: 'Gęś na plecach! Shift: strząśnij. Kopniak: oddaj ją komuś',
  gooseLow: 'Gęś na plecach! Spadochron otworzy się później',
  passed: (who: string) => `${who} oddaje Ci gęś`,
  pecked: '−1',
  kicked: (who: string) => `Kopie Cię ${who}!`,
  forced: (who: string) => `${who} otwiera Ci spadochron`,
  cord: (who: string) => `${who} już wisi. +2`,
  circle: 'KOŁO',
  crashed: 'Dziura',
  hanging: 'jeszcze wisi',
  meters: (far: number) => `${Math.round(far)} m`,
  columns: { lowest: 'Najniżej', cords: 'Zaczepki', crashes: 'Dziury' },
  table: { opened: 'Otwarcie', bravery: 'Za wysokość', loot: 'Zebrane', circle: 'Koło', gained: 'Skok' },
  /** Napis na samolocie. */
  plane: 'OPRYSKI I DESANTY',
} as const;

import { RULES } from './rules.ts';

const { points } = RULES;
const LETTERS = 'ABCDEFGHIJKLMNOP';
/** Pole na mapie, na przykład „C4”. */
export const fieldOf = ({ x, y }: { x: number; y: number }): string => `${LETTERS[Math.max(0, Math.floor(x))] ?? '?'}${Math.max(0, Math.floor(y)) + 1}`;
/** Kratki albo sekundy z jednym miejscem po przecinku. */
export const cells = (n: number): string => n.toFixed(1).replace('.', ',');
const times = (n: number) => (n > 1 ? ` ×${n}` : '');

/** Wszystkie napisy Artylerii na ślepo. */
export const TEXTS = {
  title: 'Artyleria na ślepo',
  lead: 'Noc, mapa i działo. Gdy ktoś strzela, widać błysk, a huk przychodzi później: jedna sekunda to jedna kratka. Policz, wyceluj i strzelaj. Czy trafiasz, dowiesz się dopiero na końcu, z odtajnionych akt.',
  scoring: `Rozwalone działo to ${points.kill} punkty, a stracone ${points.lost}. Gdy ktoś strzeli w Twoją petardę, dostajesz punkt. Kto siedzi cicho, temu szeregowy kichnie.`,
  controls: [
    { keys: ['Mysz'], text: 'korby: w bok kierunek, w górę i w dół odległość' },
    { keys: ['Lewy przycisk'], text: 'strzał. Potem długo ładujesz i nie ruszysz działa' },
    { keys: ['W', 'A', 'S', 'D'], text: 'pchasz działo na sąsiednie stanowisko. Z Shiftem po cichu' },
    { keys: ['Prawy przycisk'], text: 'petarda: błyska i huczy jak działo' },
  ],
  columns: { kills: 'Rozwalone', downs: 'Stracone', fooled: 'Nabrani' },
  go: 'Ognia!',
  calm: 'Cisza w eterze',
  here: (field: string) => `Stoisz na polu ${field}`,
  map: 'Kratka to sekunda huku',
  ready: 'Strzelaj',
  load: 'Ładowanie',
  push: 'Pchaj działo',
  pushing: 'Pchasz',
  cracker: 'Petarda',
  noCracker: 'Brak petard',
  cellsShort: 'kratki',
  sneeze: (s: number) => `Szeregowy zaraz kichnie: ${s}. Strzel!`,
  sneezed: 'Apsik! Wszyscy wiedzą, gdzie stoisz',
  apsik: 'Apsik!',
  shell: 'Leci na Ciebie! Pchaj działo',
  shellLoad: 'Leci na Ciebie!',
  down: (s: number) => `Trafili Cię. Nowe działo za ${s} s`,
  back: (field: string) => `Nowe działo, pole ${field}`,
  silent: 'Nie odbiera',
  hints: {
    crank: 'Mysz kręci korbami. Ustaw działo i strzel, gdziekolwiek. Ktoś zawsze odpowie.',
    count: 'Błysk! Licznik leci do huku i pokazuje, ile to kratek. Ustaw tyle na celowniku.',
    scoot: 'Twój błysk też widzieli. Gdy załadujesz, uciekaj klawiszami W, A, S, D.',
    trick: 'Prawy przycisk rzuca petardę. Niech strzelają w puste worki.',
  },
  files: {
    title: 'Akta odtajnione',
    clock: (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
    hit: (who: string) => `Rozwalasz działo: ${who}`,
    hitMe: (who: string) => `Rozwala Cię ${who}`,
    self: 'Trafiasz sam w siebie',
    fooled: (who: string) => `${who} strzela w Twoją petardę`,
    fell: (who: string) => `Nabiera Cię petarda: ${who}`,
    got: 'Trafiasz',
    gotBy: 'Ciebie trafiają',
    nobody: 'nikogo',
    nobodyBy: 'nikt',
    shots: (n: number) => `Strzały w pustą trawę: ${n}`,
    best: (who: string) => `Najwięcej trafia ${who}`,
    list: (rows: readonly (readonly [name: string, n: number])[]) => rows.map(([name, n]) => `${name}${times(n)}`).join(', '),
  },
} as const;

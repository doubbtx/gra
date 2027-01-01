import { RULES as R } from './rules.ts';

const metres = (n: number) => `${Math.round(Math.abs(n))} m`;
export const TEXTS = {
  title: 'Golf armatni',
  lead: 'Wystrzel się do dołka. Gdzie spadniesz, tam czeka następna armata.',
  scoring: `Kto pierwszy w dołku, ten bierze najwięcej. Za trafienie pierwszym strzałem +${R.ace}, a ostatni z czterech dołków liczy się podwójnie. Spadnij na cudzą armatę, a ją odwrócisz.`,
  controls: [
    { keys: ['Mysz'], text: 'kierunek i wysokość lufy' },
    { keys: ['Lewy przycisk'], text: 'trzymaj, a obręcz pokaże, gdzie spadniesz bez wiatru. Puść, żeby strzelić' },
    { keys: ['Klik w locie'], text: 'parasol, który hamuje' },
    { keys: ['R', 'Q'], text: 'celuj we flagę, zobacz całe pole' },
    { keys: ['Po trafieniu'], text: 'klik to ostrzał lecących, a R przesuwa flagę' },
  ],
  hole: (n: number, all: number) => `Dołek ${n} z ${all}`,
  double: 'Ostatni dołek. Punkty liczą się podwójnie',
  aim: 'Trzymaj lewy przycisk. Strzel, gdy obręcz będzie przy fladze, z poprawką na wiatr',
  umbrella: 'Klik otwiera parasol. Spadniesz w białą obręcz',
  hurry: `Połowa jest w dołku. Zostało ${R.closing} sekund!`,
  cup: (gain: number, ace: boolean) => (ace ? `Za pierwszym! +${gain}` : `W dołku! +${gain}`),
  shell: 'Ostrzał! Otwórz parasol',
  downed: 'Zestrzelili Cię',
  hit: 'Trafienie!',
  missed: 'Pudło',
  shift: 'Flaga zmienia miejsce',
  flipped: 'Ktoś odwrócił Ci armatę',
  flip: (gain: number) => (gain ? `Odwracasz cudzą armatę! +${gain}` : 'Odwracasz cudzą armatę'),
  out: 'Poza polem. Wracasz do armaty',
  bounce: {
    gate: 'Brama była zamknięta',
    sail: 'Prosto w łopatę',
    train: 'Pociąg miał pierwszeństwo',
    wall: 'Mur stał tu pierwszy',
    roof: 'Zjeżdżasz z dachu',
    mine: 'Mina!',
    cow: 'Krowa oddała',
    hay: 'Siano niesie',
    mud: 'Armata grzęźnie w błocie',
    ice: '',
  },
  wind: ['Słaby wiatr', 'Średni wiatr', 'Mocny wiatr'],
  to: (d: number) => `Do flagi ${metres(d)}`,
  /** Ostatni strzał: wzdłuż toru, w bok i ile dołożył wiatr. */
  miss(along: number, side: number, wind: number): [string, string] {
    const parts = [];
    if (Math.abs(along) >= 1) parts.push(`${along < 0 ? 'za krótko' : 'za daleko'} o ${metres(along)}`);
    if (Math.abs(side) >= 1) parts.push(`${metres(side)} w ${side < 0 ? 'lewo' : 'prawo'}`);
    const text = parts.join(', ') || 'o włos';
    return [text[0]!.toUpperCase() + text.slice(1), Math.abs(wind) >= 1 ? `Wiatr zniósł Cię o ${metres(wind)} w ${wind < 0 ? 'lewo' : 'prawo'}` : ''];
  },
  guard: { place: (n: number) => `${n}. w dołku`, safe: 'Koniec ostrzału', aim: 'Celuj przed lecących', load: (t: string) => `Ładowanie ${t} s`, shoot: 'Klik: ostrzał', flag: 'R: przesuń flagę' },
};

/** Kolory placu i tłumu. */
export const LOOK = {
  asphalt: '#8b8892', paving: '#d9cdb4', kerb: '#f1ead9', line: '#f7f2e6', grass: '#7fae54', hedge: '#4f8a45',
  red: '#cf2f3b', white: '#fbf6ec', gold: '#f0b429', steel: '#c4cad2', dark: '#2a2733', wood: '#8a5c3c',
  skin: '#f1bd96', blush: '#e28a72', cream: '#fff8ea', sponge: '#c98a4b', cherry: '#d5263a',
  suit: '#262a3a', ministerSuit: '#2f4a86', tie: '#b52835',
} as const;

const COATS = ['#c8553d', '#3f6fa8', '#4c8a63', '#d9a441', '#7a5aa0', '#b8b2a6', '#57606e', '#c77d9b', '#3f8f94', '#a0633c', '#e3d6bd', '#6d7f3c'];
const TROUSERS = ['#3e4a63', '#5a4a3c', '#6f7480', '#38383f', '#7d6a50', '#4a5a4a'];
const HAIR = ['#3a2a22', '#7a5230', '#b9893f', '#c9c4ba', '#22202a', '#94452a'];
const HATS = ['#b7455f', '#5c7fb0', '#7c9a57', '#8d6cab', '#d98b3a', '#6b6f7a'];

/** Co ktoś ma na głowie: krótkie włosy, długie włosy, moherowy beret, kaszkiet, czapka z pomponem albo łysina. */
export const HEADS = ['short', 'long', 'beret', 'cap', 'bobble', 'bald'] as const;
export type Head = (typeof HEADS)[number];
export const PROPS = ['none', 'flag', 'flowers', 'bag'] as const;
export type Prop = (typeof PROPS)[number];

export type Style = { coat: string; trousers: string; head: Head; top: string; prop: Prop; tall: number; wide: number };

const styles = new Map<number, Style>();
/** Wygląd z numeru. Ten sam numer to zawsze ta sama osoba, a zamachowcy mają takie same numery co tłum. */
export function styleOf(look: number): Style {
  let style = styles.get(look);
  if (style) return style;
  let h = Math.imul(look + 1, 0x9e3779b1);
  const roll = (n: number) => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h ^= h >>> 12;
    return (h >>> 0) % n;
  };
  const head = HEADS[[0, 0, 1, 1, 2, 2, 3, 3, 4, 5][roll(10)]!]!;
  style = {
    coat: COATS[roll(COATS.length)]!,
    trousers: TROUSERS[roll(TROUSERS.length)]!,
    head,
    top: (head === 'short' || head === 'long' || head === 'bald' ? HAIR : HATS)[roll(6)]!,
    prop: PROPS[[0, 0, 0, 1, 1, 1, 2, 3, 3][roll(9)]!]!,
    tall: 0.93 + roll(14) / 100,
    wide: 0.9 + roll(28) / 100,
  };
  styles.set(look, style);
  return style;
}

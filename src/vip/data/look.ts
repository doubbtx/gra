/** Kolory placu i tłumu. */
export const LOOK = {
  asphalt: '#8b8892', paving: '#d9cdb4', kerb: '#f1ead9', line: '#f7f2e6', grass: '#7fae54', hedge: '#4f8a45',
  red: '#cf2f3b', white: '#fbf6ec', gold: '#f0b429', steel: '#c4cad2', dark: '#2a2733', wood: '#8a5c3c',
  skin: '#f1bd96', blush: '#e28a72', cream: '#fff8ea', sponge: '#c98a4b', cherry: '#d5263a',
  suit: '#262a3a', ministerSuit: '#2f4a86', tie: '#b52835',
} as const;

/** Płaszcze: kilka kolorów, których nie da się pomylić nawet z drugiego końca placu. */
export const COATS = ['#d9362e', '#2c6bd1', '#2f9d4c', '#f2b91c', '#f6f1e7', '#8b4cc4'] as const;
const TROUSERS = ['#3e4a63', '#5a4a3c', '#6f7480', '#38383f', '#7d6a50', '#4a5a4a'];
const HAIR = ['#3a2a22', '#7a5230', '#b9893f', '#c9c4ba', '#22202a', '#94452a'];

/** Co ktoś ma na głowie: moherowy beret, kaszkiet, czapkę z pomponem, melonik, słomkowy kapelusz albo same włosy. */
export const HEADS = ['beret', 'cap', 'bobble', 'bowler', 'straw', 'bare'] as const;
export type Head = (typeof HEADS)[number];
/** Każde nakrycie głowy ma zawsze ten sam kolor, więc z daleka widać je tak samo dobrze jak kształt. Włosy mają różne. */
export const HAT_COLORS: Record<Exclude<Head, 'bare'>, string> = { beret: '#d6407f', cap: '#8a6a4a', bobble: '#3f8fd0', bowler: '#2b2830', straw: '#e8cd84' };
/** Twarz: gładka, z wąsami, w ciemnych okularach albo z brodą. */
export const FACES = ['plain', 'moustache', 'shades', 'beard'] as const;
export type Face = (typeof FACES)[number];
export const PROPS = ['none', 'flag', 'flowers', 'bag'] as const;
export type Prop = (typeof PROPS)[number];

export type Style = { coat: string; trousers: string; head: Head; top: string; face: Face; hair: string; prop: Prop; tall: number; wide: number };

/** Numer wyglądu to trzy cechy z listu gończego, w tej kolejności, a na końcu drobiazgi: spodnie, włosy, wzrost i to, co ktoś niesie. */
const EXTRAS = 28;
const CLOTHES = COATS.length * HEADS.length;
export const LOOKS = CLOTHES * FACES.length * EXTRAS;
/** Ile cech umie zapisać sztab. */
export const TRAITS = 3;
export const traitsOf = (look: number): [coat: number, head: number, face: number] => [look % COATS.length, Math.floor(look / COATS.length) % HEADS.length, Math.floor(look / CLOTHES) % FACES.length];
/** Czy ktoś o tym wyglądzie pasuje do pierwszych `known` cech z listu. */
export const fits = (look: number, seen: number, known: number): boolean => {
  const [mine, wanted] = [traitsOf(look), traitsOf(seen)];
  return wanted.every((trait, i) => i >= known || trait === mine[i]);
};
/** Ten sam człowiek w cudzym płaszczu i cudzej czapce. Twarz i spodnie zostają. */
export const inClothesOf = (look: number, other: number): number => look - (look % CLOTHES) + (other % CLOTHES);

const styles = new Map<number, Style>();
/** Wygląd z numeru. Ten sam numer to zawsze ta sama osoba, a zamachowcy mają takie same numery co tłum. */
export function styleOf(look: number): Style {
  let style = styles.get(look);
  if (style) return style;
  let h = Math.imul(Math.floor(look / CLOTHES) + 1, 0x9e3779b1);
  const roll = (n: number) => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h ^= h >>> 12;
    return (h >>> 0) % n;
  };
  const [coat, top, face] = traitsOf(look);
  const head = HEADS[top]!;
  const hair = HAIR[roll(HAIR.length)]!;
  style = {
    coat: COATS[coat]!,
    trousers: TROUSERS[roll(TROUSERS.length)]!,
    head,
    top: head === 'bare' ? hair : HAT_COLORS[head],
    face: FACES[face]!,
    hair,
    prop: PROPS[[0, 0, 0, 1, 1, 1, 2, 3, 3][roll(9)]!]!,
    tall: 0.93 + roll(14) / 100,
    wide: 0.9 + roll(28) / 100,
  };
  styles.set(look, style);
  return style;
}

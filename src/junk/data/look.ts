/** Kolory magazynu i gratów. Ściany są chłodne, a graty ciepłe, żeby odcinały się od tła. */
export const LOOK = {
  floor: ['#9aa39f', '#939c98', '#a1aaa6'], seam: '#7c8581', line: '#f0b429', oil: '#6a716e',
  wall: '#9db3ad', dado: '#557b74', white: '#fbf6ec', beam: '#6d7680', roof: '#7f8d92', window: '#f3f8ff', sky: '#bfe3f2',
  wood: '#b98347', woodDark: '#84562f', plank: ['#c08a4d', '#b57f43', '#c99556'],
  steel: '#c9ced6', iron: '#5d646f', dark: '#2b2833', rubber: '#393642', rust: '#a8592f', brass: '#dda23c',
  barrel: '#4d8a4b', barrelDark: '#3a6c3a', hoop: '#d9d2bf',
  sack: '#d1b27a', sackDark: '#b3935c', potato: '#c78f55', twine: '#8a4b2c',
  churn: '#d5dade', churnDark: '#a3abb3',
  chair: '#c4483a', chairDark: '#8f2f27',
  pot: '#6b7078', potDark: '#4b5058', soup: '#a9b23f',
  toilet: '#f8f7f1', toiletDark: '#dcdad0', lid: '#7d5233',
  bust: '#e8dfc8', bustDark: '#c9bd9f', plinth: '#8f8573',
  boot: '#33271f', sole: '#17131c', red: '#cf2f3b', gold: '#ffbf3a', paper: '#f7eedf', ink: '#241f2b', green: '#58c04a', smoke: '#e9e2d2',
  leaf: ['#4f9a4a', '#3f8442', '#66b257'], clay: '#b5613a', clayDark: '#8e472a', wire: '#8b9099', wireDark: '#646a73', waste: ['#f3efe2', '#e6dfcb', '#dfe9ee'],
  sea: '#5aa7c9', land: '#d9b45c', safe: '#5b6b63', safeDark: '#434f49', wicker: '#c08f4f', wickerDark: '#96692f', bread: '#d99a4b', crust: '#b87430', cloth: '#fbf3e2', fridge: '#eef1ea', fridgeDark: '#cfd5cd',
  glass: '#8fd0c0', label: '#fbf6ec', tin: '#cdd2d8', meat: '#a8452f', meatDark: '#7f2f20', rope: '#d8b06a',
  box: ['#c99f66', '#b98d55', '#d1ab74'], file: ['#3d78c9', '#cf2f3b', '#dda23c', '#557b74'],
} as const;
/** Jak wygląda każde miejsce, w kolejności z `PLACES`: podłoga, ściany, światło i co stoi na półkach. */
export type Theme = {
  floor: readonly string[]; seam: string; tile: readonly [wide: number, deep: number]; wall: string; dado: string; trim: string; beam: string; roof: string; lamp: string; window: string;
  /** Co widać za otwartym oknem, przez które wynosi się łup. */
  out: string; shelves: 'boxes' | 'pots' | 'books';
  sun: string; sunlight: number; sky: string; ground: string; fill: number; back: string;
};
const STORE: Theme = {
  floor: LOOK.floor, seam: LOOK.seam, tile: [3, 2], wall: LOOK.wall, dado: LOOK.dado, trim: LOOK.white, beam: LOOK.beam, roof: LOOK.roof, lamp: '#fff2c4', window: LOOK.window, out: LOOK.sky, shelves: 'boxes',
  sun: '#fff0d2', sunlight: 2.5, sky: '#eaf4ff', ground: '#a99a82', fill: 1.9, back: LOOK.dark,
};
export const THEMES: readonly Theme[] = [
  STORE,
  {
    floor: ['#efe6d2', '#c9735a'], seam: '#9c8f78', tile: [1, 1], wall: '#f2ead6', dado: '#7fb3ad', trim: '#c9543f', beam: '#d9cdb2', roof: '#e0d5bd', lamp: '#fff4cf', window: LOOK.window, out: LOOK.sky, shelves: 'pots',
    sun: '#fff3da', sunlight: 2.3, sky: '#fffaf0', ground: '#c2a98a', fill: 1.9, back: LOOK.dark,
  },
  {
    floor: ['#a8703f', '#9c6537', '#b37a47', '#a26c3b'], seam: '#6d4526', tile: [2, 0.5], wall: '#6f8f6c', dado: '#6b3f27', trim: '#dda23c', beam: '#56321f', roof: '#d8cdb4', lamp: '#ffe6ad', window: '#fff3d8', out: LOOK.sky, shelves: 'books',
    sun: '#ffe3b0', sunlight: 2.4, sky: '#fff4e0', ground: '#9a7a5c', fill: 1.8, back: LOOK.dark,
  },
  { ...STORE, lamp: '#4a4f63', window: '#2f4274', out: '#3c5590', sun: '#9db6ff', sunlight: 0.5, sky: '#7f97d8', ground: '#2b2f4a', fill: 0.62, back: '#0c0f1c' },
];
/** Kolor drzazg, na które rozpada się dany grat. */
export const BITS: readonly string[] = [LOOK.barrel, LOOK.wood, LOOK.potato, LOOK.rubber, LOOK.churn, LOOK.chair, LOOK.pot, LOOK.toilet, LOOK.bust, LOOK.leaf[0], LOOK.waste[0], LOOK.sea, LOOK.safe, LOOK.bread, LOOK.fridge];

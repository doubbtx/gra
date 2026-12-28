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
  box: ['#c99f66', '#b98d55', '#d1ab74'], file: ['#3d78c9', '#cf2f3b', '#dda23c', '#557b74'],
} as const;
/** Kolor drzazg, na które rozpada się dany grat. */
export const BITS: readonly string[] = [LOOK.barrel, LOOK.wood, LOOK.potato, LOOK.rubber, LOOK.churn, LOOK.chair, LOOK.pot, LOOK.toilet, LOOK.bust];

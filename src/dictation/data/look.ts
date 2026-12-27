/** Kolory kancelarii: papier, bejce i farba olejna, której nikt nie malował od wojny. */
export const LOOK = {
  wall: '#cfd0b4',
  oil: '#7d9a83',
  oilLine: '#4f6b58',
  skirting: '#5a4334',
  floor: ['#a7674a', '#9a5d43', '#b0714f'],
  desk: ['#8a5f3d', '#946745', '#7f5636'],
  deskDark: '#5f412b',
  machine: '#2f3b3a',
  machineLight: '#44534f',
  key: '#efe8d8',
  roller: '#1e1d22',
  steel: '#a9b0b5',
  paper: '#f7f1e3',
  ink: '#1d1a4a',
  cabinet: '#6d7c74',
  cabinetDark: '#55625b',
  gold: '#dba236',
  red: '#c8323c',
  leaf: ['#4f7d45', '#3f6b3b', '#62904f'],
  horn: '#8b9488',
} as const;

/** Rząd rywali: odstęp między biurkami i jak bardzo rząd się wygina. */
export const ROW = { gap: 1.82, bend: 0.055 } as const;
/** Blat biurka i to, gdzie na nim stoi maszyna, w metrach. */
export const DESK = { top: 0.82, width: 1.6, deep: 0.8, at: 0.78 } as const;

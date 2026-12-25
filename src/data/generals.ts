export type HatShape =
  | 'bicorne'
  | 'shako'
  | 'bearskin'
  | 'kepi'
  | 'peaked'
  | 'crested'
  | 'tricorne'
  | 'fourCornered';

export type Moustache = 'handlebar' | 'walrus' | 'pencil' | 'sideburns';

export type General = {
  /** Nazwisko w mianowniku i bierniku, bo dziennik pisze „Klopsik trafił Pompę”. */
  name: string;
  nameAcc: string;
  country: string;
  uniform: string;
  trim: string;
  hat: HatShape;
  moustache: Moustache;
};

export const GENERALS: readonly General[] = [
  { name: 'Klopsik', nameAcc: 'Klopsika', country: 'Księstwo Klopsji', uniform: '#d3222f', trim: '#ffffff', hat: 'bicorne', moustache: 'handlebar' },
  { name: 'Pompa', nameAcc: 'Pompę', country: 'Cesarstwo Pompadii', uniform: '#2450c4', trim: '#ffd23e', hat: 'shako', moustache: 'walrus' },
  { name: 'Kartofel', nameAcc: 'Kartofla', country: 'Kartoflandia', uniform: '#8a5a2b', trim: '#ffe7a8', hat: 'peaked', moustache: 'sideburns' },
  { name: 'Ogórek', nameAcc: 'Ogórka', country: 'Wolne Miasto Ogórkowo', uniform: '#16814a', trim: '#e9ffb0', hat: 'kepi', moustache: 'pencil' },
  { name: 'Wąsalski', nameAcc: 'Wąsalskiego', country: 'Zjednoczona Wąsacja', uniform: '#7a35b8', trim: '#ffc7ef', hat: 'bearskin', moustache: 'handlebar' },
  { name: 'Guzik', nameAcc: 'Guzika', country: 'Republika Guzików', uniform: '#f08500', trim: '#3a2050', hat: 'crested', moustache: 'pencil' },
  { name: 'Trąba', nameAcc: 'Trąbę', country: 'Wielka Trąbia', uniform: '#0a9aa5', trim: '#ffffff', hat: 'tricorne', moustache: 'walrus' },
  { name: 'Kapeć', nameAcc: 'Kapcia', country: 'Hrabstwo Kapci', uniform: '#3b3a4c', trim: '#ff9db0', hat: 'fourCornered', moustache: 'sideburns' },
];

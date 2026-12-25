export type HatShape =
  | 'bicorne'
  | 'shako'
  | 'chef'
  | 'beret'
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
  /** Wojskowy stereotyp, z którego generał jest zrobiony. Jego kwestie są w voices.ts. */
  role: string;
  uniform: string;
  trim: string;
  hat: HatShape;
  moustache: Moustache;
  /** Skrzydła husarskie. */
  wings?: boolean;
};

export const GENERALS: readonly General[] = [
  { name: 'Klopsik', nameAcc: 'Klopsika', country: 'Księstwo Klopsji', role: 'Kwatermistrz. Sprzedał magazyn i zgłosił włamanie.', uniform: '#d3222f', trim: '#ffffff', hat: 'bicorne', moustache: 'handlebar' },
  { name: 'Pompa', nameAcc: 'Pompę', country: 'Cesarstwo Pompadii', role: 'Od defilad. Wojny nie widział, ale ma na nią mundur.', uniform: '#2450c4', trim: '#ffd23e', hat: 'shako', moustache: 'walrus', wings: true },
  { name: 'Kartofel', nameAcc: 'Kartofla', country: 'Kartoflandia', role: 'Kuchnia polowa. Położył więcej swoich niż wróg.', uniform: '#8a5a2b', trim: '#ffe7a8', hat: 'chef', moustache: 'sideburns' },
  { name: 'Ogórek', nameAcc: 'Ogórka', country: 'Wolne Miasto Ogórkowo', role: 'Trzeźwy był raz, na przysiędze. Nie pamięta.', uniform: '#16814a', trim: '#e9ffb0', hat: 'beret', moustache: 'pencil' },
  { name: 'Wąsalski', nameAcc: 'Wąsalskiego', country: 'Zjednoczona Wąsacja', role: 'Pamięta Układ Warszawski. Tęskni.', uniform: '#7a35b8', trim: '#e8334a', hat: 'peaked', moustache: 'handlebar' },
  { name: 'Guzik', nameAcc: 'Guzika', country: 'Republika Guzików', role: 'Od przetargów. Zamówił czołgi, przyszły kajaki.', uniform: '#f08500', trim: '#3a2050', hat: 'crested', moustache: 'pencil' },
  { name: 'Trąba', nameAcc: 'Trąbę', country: 'Wielka Trąbia', role: 'Od musztry. Nie mówi, tylko drze mordę.', uniform: '#0a9aa5', trim: '#ffffff', hat: 'tricorne', moustache: 'walrus' },
  { name: 'Kapeć', nameAcc: 'Kapcia', country: 'Hrabstwo Kapci', role: 'Dwa lata do emerytury. Umierać mu się nie opłaca.', uniform: '#3b3a4c', trim: '#ff9db0', hat: 'fourCornered', moustache: 'sideburns' },
];

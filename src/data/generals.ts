export type HatShape =
  | 'ushanka'
  | 'hussar'
  | 'chef'
  | 'beret'
  | 'garrison'
  | 'hardhat'
  | 'sidecap'
  | 'rogatywka';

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
  hair: string;
  /** Tusza: 1 to zwykły brzuch generalski. Nie wpływa na to, jak łatwo trafić. */
  girth: number;
  extra?: 'wings' | 'apron' | 'slippers';
  /** Drze mordę: wszystko mówi wielkimi literami. */
  loud?: true;
};

export const GENERALS: readonly General[] = [
  { name: 'Klopsik', nameAcc: 'Klopsika', country: 'Księstwo Klopsji', role: 'Kwatermistrz. Sprzedał magazyn i zgłosił włamanie.', uniform: '#b23a34', trim: '#f0e6d6', hat: 'ushanka', moustache: 'handlebar', hair: '#4a3020', girth: 1.1 },
  { name: 'Pompa', nameAcc: 'Pompę', country: 'Cesarstwo Pompadii', role: 'Od defilad. Wojny nie widział, ale ma na nią mundur.', uniform: '#2f5fc4', trim: '#f0bd3e', hat: 'hussar', moustache: 'walrus', hair: '#5a3a26', girth: 1.0, extra: 'wings' },
  { name: 'Kartofel', nameAcc: 'Kartofla', country: 'Kartoflandia', role: 'Kuchnia polowa. Położył więcej swoich niż wróg.', uniform: '#a06c35', trim: '#f1e8d8', hat: 'chef', moustache: 'sideburns', hair: '#c07030', girth: 1.12, extra: 'apron' },
  { name: 'Ogórek', nameAcc: 'Ogórka', country: 'Wolne Miasto Ogórkowo', role: 'Trzeźwy był raz, na przysiędze. Nie pamięta.', uniform: '#2f8f50', trim: '#d8e88a', hat: 'beret', moustache: 'pencil', hair: '#3a2a22', girth: 0.88 },
  { name: 'Wąsalski', nameAcc: 'Wąsalskiego', country: 'Zjednoczona Wąsacja', role: 'Pamięta Układ Warszawski. Tęskni.', uniform: '#7d55a6', trim: '#d0303c', hat: 'garrison', moustache: 'handlebar', hair: '#a39c97', girth: 1.06 },
  { name: 'Guzik', nameAcc: 'Guzika', country: 'Republika Guzików', role: 'Od przetargów. Zamówił czołgi, przyszły kajaki.', uniform: '#e8862a', trim: '#3a3f4c', hat: 'hardhat', moustache: 'pencil', hair: '#2c2422', girth: 0.95 },
  { name: 'Trąba', nameAcc: 'Trąbę', country: 'Wielka Trąbia', role: 'Od musztry. Nie mówi, tylko drze mordę.', uniform: '#1c97a3', trim: '#f0e6d6', hat: 'sidecap', moustache: 'walrus', hair: '#d8d2ca', girth: 1.04, loud: true },
  { name: 'Kapeć', nameAcc: 'Kapcia', country: 'Hrabstwo Kapci', role: 'Dwa lata do emerytury. Umierać mu się nie opłaca.', uniform: '#555a70', trim: '#ec8fa6', hat: 'rogatywka', moustache: 'sideburns', hair: '#b9b1ab', girth: 0.86, extra: 'slippers' },
];

import type { TextField } from './own.ts';

export const TEXTS = {
  title: 'Przebieralnia',
  toMenu: 'Do menu',
  /** Drugiej części nazwy nie ma na wąskim ekranie. */
  tabs: { head: ['Głowa', ''], uniform: ['Mundur', ''], body: ['Sylwetka', ' i broń'], name: ['Nazwisko', ' i głos'] },
  hat: 'Czapka',
  moustache: 'Wąsy',
  hair: 'Kolor włosów',
  skin: 'Cera',
  nose: 'Nos',
  face: 'Na twarzy',
  uniform: 'Kolor munduru',
  uniformHint: 'Tym kolorem zaznaczamy Twoje prowincje na mapie.',
  trim: 'Kolor dodatków',
  pattern: 'Wzór',
  gloves: 'Rękawiczki',
  trousers: 'Spodnie',
  front: 'Z przodu',
  back: 'Na plecach',
  feet: 'Na nogach',
  build: 'Kształt',
  girth: 'Tusza',
  weapon: 'Broń',
  weaponHint: 'Wszystkie strzelają tak samo.',
  voice: 'Głos',
  voiceHint: 'Kliknij, żeby posłuchać. Generał pożycza też kwestie.',
  name: 'Nazwisko',
  nameAcc: 'Trafił kogo?',
  nameAccHint: 'Tak odmienimy nazwisko w grze. Popraw, jeśli źle zgadliśmy.',
  country: 'Państwo',
  random: 'Losuj',
  save: 'Zapisz',
  leave: 'Wyjdź bez zapisu',
  turn: 'Generał na podeście. Przeciągnij albo użyj strzałek, żeby go obrócić.',
  notSaved: 'Ta przeglądarka nie pozwala zapisywać. Generał zostanie do zamknięcia gry. Kliknij „Zapisz” jeszcze raz, żeby wyjść.',
} as const;

const RULE = 'Może mieć litery, cyfry, spacje, kropki, myślniki, podkreślenia i apostrofy.';
export const WRONG: Readonly<Record<TextField, string>> = {
  name: `Wpisz nazwisko, najwyżej 12 znaków. ${RULE}`,
  nameAcc: `Wpisz odmienione nazwisko, najwyżej 15 znaków. ${RULE}`,
  country: `Wpisz państwo, najwyżej 24 znaki. ${RULE}`,
};

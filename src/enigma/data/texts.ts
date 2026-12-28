import { KEYS, RULES, type Cipher } from './rules.ts';

const last = (keys: number): string => KEYS[keys - 1]!;

/** Wszystkie teksty Enigmy. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Enigma',
  lead: 'Wszyscy łamią ten sam szyfr. Nadajesz próbę, a litery się zapalają: zielona stoi na swoim miejscu, żółta jest gdzie indziej, a szarej nie ma.',
  scoring: 'Z cudzych prób widać tylko, ile liter się zgadza, a raz na szyfr każdy może skłamać. Najwięcej punktów bierze ten, kto złamie pierwszy.',
  controls: [
    { keys: [`A`, '–', last(KEYS.length)], text: 'litery, można też kliknąć' },
    { keys: ['Enter'], text: 'nadajesz próbę, masz ich pięć na szyfr' },
    { keys: ['Spacja'], text: 'fałszywy meldunek: inni zobaczą nieprawdę' },
    { keys: ['Backspace'], text: 'kasuje literę' },
  ],
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',
  round: (n: number) => `Szyfr ${n} z ${RULES.ciphers.length}`,
  cipher: ({ places, keys, repeats, worth }: Cipher) => `${places} ${places > 4 ? 'liter' : repeats ? 'litery' : 'różne litery'} od A do ${last(keys)}${repeats ? ', mogą się powtarzać' : ''}${worth > 1 ? '. Punkty podwójne' : ''}`,
  send: 'Nadaj',
  fake: 'Fałszywy meldunek',
  fakeOn: 'Inni zobaczą nieprawdę',
  fakeGone: 'Już raz zmyślono',
  spinning: (seconds: number) => `Wirniki się kręcą: ${seconds} s`,
  sick: (seconds: number) => `Grochówka. Siadasz do maszyny za ${seconds} s`,
  placed: 'na swoim miejscu',
  loose: 'jest, ale gdzie indziej',
  strike: 'Prawy przycisk myszy skreśla literę',
  tip: (key: number) => `Ze ściągi: ${KEYS[key]} nie ma w szyfrze`,
  othersSee: 'inni widzą',
  empty: 'Tu będą Twoje próby',
  left: (n: number) => (n === 1 ? 'Została 1 próba' : n > 1 && n < 5 ? `Zostały ${n} próby` : `Zostało ${n} prób`),
  crackedAs: (place: number) => `Szyfr złamany! Miejsce ${place}`,
  outOf: 'Koniec prób. Teraz można tylko patrzeć',
  strip: { cracked: (place: number) => `${place}. złamane`, out: 'bez prób', lie: 'kłamstwo' },
  codeWas: 'To był ten szyfr',
  solvedBy: (n: number) => (n ? `Złamało: ${n}` : 'Nikt nie złamał'),
  noLies: 'Nikt nie skłamał. Podejrzane',
  gain: (n: number) => (n ? `+${n}` : '0'),
  columns: { solved: 'Złamane', fooled: 'Nabrani', duped: 'Wpadki' },
};

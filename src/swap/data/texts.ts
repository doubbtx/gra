import type { WeaponKey } from './weapons.ts';

const WEAPON_WORDS: Record<WeaponKey, { name: string; how: string }> = {
  pan: { name: 'Patelnia', how: 'Szeroki zamach, odrzuca przez pół sali. Krótka.' },
  sabre: { name: 'Szabla', how: 'Dwa szybkie cięcia z jednego kliknięcia. Prawie nie odrzuca.' },
  halberd: { name: 'Halabarda', how: 'Najdłuższa. Kto podejdzie blisko, tego nie trafisz.' },
  hammer: { name: 'Młot', how: 'Zabiera 2 serca i przewraca wszystkich obok. Bardzo wolny.' },
  champagne: { name: 'Szampan', how: 'Korek leci przez pół sali, ale najpierw trzeba wstrząsnąć.' },
  lid: { name: 'Pokrywa od kotła', how: 'Zasłania przód, także przed czapką. Bije słabo.' },
};

/** Wszystkie teksty Zamiany. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Zamiana',
  lead: 'Bijatyka na balu oficerskim albo na dachu koszar. Trafisz kogoś czapką i zamieniacie się ciałami: Ty bierzesz jego broń i jego serca, a on zostaje z Twoimi.',
  scoring: 'Punkt jest za każdy nokaut i za wyrzucenie z sali albo z dachu. Każde ciało ma trzy serca. Zostało Ci jedno? Rzuć czapką w kogoś zdrowego i dobij swoje stare ciało.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'chodzenie' },
    { keys: ['Lewy przycisk'], text: 'cios tym, co masz w ręce' },
    { keys: ['Prawy przycisk'], text: 'rzut czapką, czyli zamiana' },
    { keys: ['Spacja'], text: 'unik, mija też czapki' },
  ],
  weapons: WEAPON_WORDS,
  places: {
    ballroom: { choose: 'Z czym idziesz na bal?', lead: 'Tę samą broń mogą wziąć dwie osoby. Potem i tak zabierzesz komuś lepszą.', go: 'Na parkiet!' },
    roof: { choose: 'Z czym idziesz na dach?', lead: 'Dach nie ma ścian, więc liczy się odrzut. Im mniej masz serc, tym dalej lecisz.', go: 'Spychać!' },
  },
  taken: 'Zajęta',
  gear: { hit: 'Lewy', hat: 'Prawy', dash: 'Spacja' },
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  you: 'Ty',
  comeback: 'Wracasz',
  hintYou: 'Złota obwódka to Ty. Jasna plama przed Tobą pokazuje, dokąd sięga Twoja broń.',
  hintRoof: 'Dach nie ma ścian. Im mniej masz serc, tym dalej lecisz po ciosie.',
  hintHat: 'Prawy przycisk rzuca czapką. Kogo trafisz, z tym zamieniasz się ciałem, bronią i sercami.',
  hintLast: 'Ostatnie serce! Rzuć czapką w kogoś zdrowego, a potem dobij swoje stare ciało.',
  columns: { swaps: 'Zamiany', downs: 'Upadki' },
  signs: { ball: 'BAL OFICERSKI', until: 'do 22:00', cloakroom: 'SZATNIA', cloakroomRule: 'wydajemy, co jest', buffet: 'BUFET', buffetRule: 'nieczynny', roof: 'TU NIE STAĆ', repair: 'REMONT DACHU', repairSince: 'od 1974', jump: 'NIE SKAKAĆ', jumpRule: 'siatka jest jedna' },
} as const;

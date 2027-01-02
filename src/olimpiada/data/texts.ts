import type { Cause } from '../sim/causes.ts';
import type { Mark, Slip } from '../sim/types.ts';
import type { SportKey } from './rules.ts';

const two = (x: number): string => x.toFixed(2).replace('.', ',');
const one = (x: number): string => x.toFixed(1).replace('.', ',');
/** Klawisz albo ruch myszy, pokazywany na karcie i przy grze. */
export type KeyName = 'A' | 'D' | 'W' | 'S' | 'Q' | 'E' | 'space' | 'click' | 'tilt' | 'circle' | 'swipe';
export type KeyHint = { key: KeyName; text: string };
type Words = {
  name: string;
  /** Co trzeba zrobić, w najwyżej dwóch krótkich krokach. */
  steps: readonly string[];
  /** Co robią klawisze, w kolejności od lewej. */
  keys: readonly KeyHint[];
  value: (v: number) => string;
};
const key = (key: KeyName, text: string): KeyHint => ({ key, text });
const time = (v: number) => `${two(v)} s`;
const SPORT: Record<SportKey, Words> = {
  sprint: { name: 'Sto metrów', steps: ['A i D na zmianę, jak najszybciej', 'Nie ruszaj się przed strzałem'], keys: [key('A', 'lewa noga'), key('D', 'prawa noga')], value: time },
  walk: { name: 'Chód sportowy', steps: ['Trzymaj spację, póki sędzia czyta', 'Puść, gdy opuszcza gazetę'], keys: [key('space', 'trzymasz i biegniesz')], value: time },
  horse: { name: 'Jeździectwo', steps: ['Stuknij tuż przed drążkiem', 'Nad rowem przytrzymaj'], keys: [key('space', 'stuknij albo trzymaj')], value: time },
  vault: { name: 'Skok o tyczce', steps: ['Rozpędź się na A i D', 'Spacja tuż przed dołkiem. Puść, gdy tyczka się wyprostuje'], keys: [key('A', 'lewa noga'), key('D', 'prawa noga'), key('space', 'wbijasz i trzymasz')], value: (v) => `${two(v)} m` },
  hammer: { name: 'Rzut kotłem', steps: ['Trzymaj przycisk i kręć myszą kółka', 'Puść, gdy kocioł jest z przodu'], keys: [key('circle', 'kręcisz i puszczasz')], value: (v) => `${one(v)} m` },
  lift: { name: 'Podnoszenie ciężarów', steps: ['Wal w spację, aż sztanga pójdzie w górę', 'Trzymaj ją prosto na A i D'], keys: [key('A', 'popychasz w lewo'), key('space', 'w górę'), key('D', 'popychasz w prawo')], value: (v) => `${Math.round(v)} kg` },
  bike: { name: 'Kolarstwo', steps: ['Trzymaj W, żeby jechać', 'Zmieniaj biegi, także kółkiem myszy. Pod górę lekki, z górki ciężki'], keys: [key('Q', 'lżejszy bieg'), key('W', 'trzymasz: pedały'), key('E', 'cięższy bieg')], value: time },
  ski: { name: 'Skoki narciarskie', steps: ['Kliknij na progu', 'Prowadź myszą pod wiatr, a tuż nad ziemią kliknij'], keys: [key('click', 'wybicie i lądowanie'), key('tilt', 'równowaga')], value: (v) => `${one(v)} m` },
  swim: { name: 'Pływanie', steps: ['Naciskaj, gdy strzałka wchodzi w kółko', 'Strzałka w górę to oddech'], keys: [key('A', 'lewa ręka'), key('W', 'oddech'), key('D', 'prawa ręka')], value: time },
  dive: { name: 'Skoki do wody', steps: ['Trzymaj S, a kręcisz salta', 'Puść tak, żeby wpaść głową w dół'], keys: [key('S', 'trzymasz: salta')], value: (v) => `${one(v)} pkt` },
  ribbon: { name: 'Gimnastyka ze wstążką', steps: ['Machnij myszą w stronę strzałki', 'Wtedy, gdy strzałka wchodzi w kółko'], keys: [key('swipe', 'machasz w stronę strzałki')], value: (v) => `${two(v)} pkt` },
  fence: { name: 'Szermierka', steps: ['Klikaj kukły, gdy wyskoczą', 'Szeregowego z białą flagą nie ruszaj'], keys: [key('click', 'tniesz tam, gdzie klikasz')], value: (v) => `${Math.round(v)} pkt` },
};
const SLIPS: Record<Slip, string> = {
  trip: 'Potknięcie', card: 'Kartka', rail: 'Drążek', chain: 'Zły bieg, spadł łańcuch', bad: 'Nie w porę', cage: 'W siatkę', drop: 'Upuszczone',
  crash: 'Upadek', flop: 'Na brzuch', splash: 'Nie w rytm', tangle: 'Zaplątane', hit: 'Za późno', early: 'Falstart', gulp: 'Woda w nosie', miss: 'W powietrze', white: 'To był swój', blunt: 'Bez tyczki', dig: 'Za wcześnie',
};
/** Podpowiedź dla kogoś, kto psuje ciągle to samo. */
const TIPS: Partial<Record<SportKey, Partial<Record<Cause, string>>>> = {
  sprint: { feet: 'A i D na zmianę, nigdy razem', start: 'Czekaj na strzał' },
  walk: { judge: 'Puszczaj spację, zanim sędzia opuści gazetę', start: 'Czekaj na strzał' },
  horse: { soon: 'Skaczesz za wcześnie', late: 'Skaczesz za późno', short: 'Nad rowem przytrzymaj spację', start: 'Czekaj na strzał' },
  vault: { feet: 'A i D na zmianę, nigdy razem', dig: 'Ze spacją czekaj, aż pasek dojdzie do zielonego', blunt: 'Naciśnij spację, zanim skończy się bieżnia', soon: 'Puszczasz spację za wcześnie', late: 'Puszczasz spację za późno' },
  hammer: { soon: 'Puszczasz za wcześnie, kocioł jeszcze nie był z przodu', late: 'Puszczasz za późno, kocioł już minął przód', dizzy: 'Kręcisz za długo. Puść, gdy prędkość jest zielona' },
  bike: { heavy: 'Za ciężki bieg. Pod górę zmieniaj na Q', light: 'Za lekki bieg. Z górki zmieniaj na E', start: 'Czekaj na strzał' },
  ski: { soon: 'Klikasz za wcześnie, próg jest na zielonym', late: 'Klikasz za późno, próg jest na zielonym', lean: 'Gdy wskazówka ucieka w lewo, mysz idzie w prawo', land: 'Tuż nad ziemią trzeba kliknąć' },
  swim: { soon: 'Naciskasz za wcześnie', late: 'Naciskasz za późno', wrong: 'Patrz na strzałkę: w lewo A, w prawo D, w górę W', breath: 'Strzałka w górę to W', often: 'Naciskaj raz na każdą strzałkę', start: 'Czekaj na strzał' },
  dive: { soon: 'Zabrakło obrotu. Trzymaj S trochę dłużej', late: 'Za dużo obrotu. Puść S trochę wcześniej' },
  ribbon: { wrong: 'Machaj dokładnie w stronę strzałki', soon: 'Machasz za wcześnie', late: 'Machasz za późno', often: 'Machaj raz na każdą strzałkę' },
  fence: { soon: 'Czekaj, aż wyskoczy kukła', aim: 'Klikaj prosto w kukłę', white: 'Kto ma białą flagę, tego nie klikaj', late: 'Klikaj szybciej, kukły zaraz się chowają', often: 'Nie klikaj na oślep, poczekaj na kukłę' },
};

export const TEXTS = {
  title: 'Olimpiada',
  lead: 'Trzy konkurencje z dwunastu, w każdej gra się inaczej. Stroje są z szatni dla dzieci.',
  scoring: 'Punkt za każdą pokonaną osobę, a za medale jeszcze 4, 2 i 1.',
  controls: [
    { keys: ['A', 'D', 'W', 'S'], text: 'nogi, ręce i pedały, zależnie od konkurencji. Działają też strzałki' },
    { keys: ['Spacja'], text: 'skok, bieg albo sztanga' },
    { keys: ['Mysz'], text: 'kocioł, narty, wstążka i szpada. Co robić, mówi karta przed każdą konkurencją' },
  ],
  columns: { gold: 'Złote', silver: 'Srebrne', bronze: 'Brązowe' },
  sport: SPORT,
  banner: 'Igrzyska Garnizonowe',
  nth: (n: number, of: number) => `Konkurencja ${n} z ${of}`,
  last: 'Ostatnia konkurencja',
  ready: 'Gotowi',
  go: 'Start',
  finish: 'Meta',
  slip: SLIPS,
  tips: TIPS,
  demo: 'Pokaz',
  first: (ms: number) => `Najszybsze cięcie, ${ms} ms`,
  ms: (ms: number) => `${ms} ms`,
  quality: (q: number) => (q > 0.85 ? 'Idealnie' : q > 0.5 ? 'Dobrze' : 'Słabo'),
  value: (sport: SportKey, mark: Mark): string => {
    if (mark.ok) return SPORT[sport].value(mark.value);
    return sport === 'lift' ? 'nic' : `${Math.floor(mark.value)} m`;
  },
  gain: (n: number) => `+${n}`,
  place: (n: number) => `${n}. miejsce`,
  tries: 'Próby',
  tempo: 'Tempo',
  speed: 'Prędkość',
  space: 'Spacja',
  run: 'Rozbieg: wbij na zielonym',
  takeoff: 'Wybicie',
  landing: 'Lądowanie',
  balance: 'Równowaga',
  wind: 'Równowaga: prowadź myszą pod wiatr',
  pole: 'Puść na zielonym',
  flips: (n: number) => (n === 1 ? '1 salto' : n > 1 && n < 5 ? `${n} salta` : `${n} salt`),
  judge: { away: 'Sędzia czyta', soon: 'Opuszcza gazetę', looks: 'Sędzia patrzy' },
  lands: ['Stromo pod górę', 'Pod górę', 'Płasko', 'Z górki', 'Stromo z górki'],
  gear: (n: number, land: string) => `Bieg ${n}, ${land.toLowerCase()}`,
  heavy: 'za ciężko',
  light: 'za lekko',
  signs: ['STROMO', 'POD GÓRĘ', 'PŁASKO', 'Z GÓRKI', 'STROMO'],
} as const;

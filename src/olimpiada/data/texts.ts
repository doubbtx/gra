import type { Mark, Slip } from '../sim/types.ts';
import type { SportKey } from './rules.ts';

const two = (x: number): string => x.toFixed(2).replace('.', ',');
const one = (x: number): string => x.toFixed(1).replace('.', ',');
type Words = {
  name: string;
  how: string;
  /** Co robią klawisze. */
  keys: [left: string, right: string];
  value: (v: number) => string;
};
const time = (v: number) => `${two(v)} s`;
const SPORT: Record<SportKey, Words> = {
  sprint: { name: 'Sto metrów', how: 'Naciskaj na zmianę, jak najszybciej. Ten sam klawisz dwa razy to potknięcie, a ruch przed strzałem to falstart', keys: ['lewa noga', 'prawa noga'], value: time },
  walk: { name: 'Chód sportowy', how: 'Naciskaj na zmianę. Biegnij, póki sędzia czyta gazetę, a gdy ją opuszcza, przestań', keys: ['lewa noga', 'prawa noga'], value: time },
  horse: { name: 'Jeździectwo', how: 'Skacz tuż przed drążkiem. Nad rowem wystarczy tylko długi skok', keys: ['krótki skok', 'długi skok'], value: time },
  vault: { name: 'Skok o tyczce', how: 'Rozpędź się na zmianę. Gdy tyczka się gnie, naciśnij raz, na zielonym', keys: ['lewa noga', 'prawa noga'], value: (v) => `${two(v)} m` },
  hammer: { name: 'Rzut kotłem', how: 'Lewy raz na obrót, gdy kocioł jest za plecami. Prawy puszcza, gdy jest z przodu', keys: ['rozpędzasz', 'puszczasz'], value: (v) => `${one(v)} m` },
  lift: { name: 'Podnoszenie ciężarów', how: 'Na zmianę, aż sztanga pójdzie w górę. Potem trzymaj ją prosto, a kilogramów przybywa', keys: ['popychasz w lewo', 'popychasz w prawo'], value: (v) => `${Math.round(v)} kg` },
  bike: { name: 'Kolarstwo', how: 'Pedałuj na zmianę, zawsze na zielonym. Za szybko i spada łańcuch', keys: ['lewa noga', 'prawa noga'], value: time },
  ski: { name: 'Skoki narciarskie', how: 'Wybij się na progu, w locie trzymaj równowagę i naciśnij jeszcze raz tuż nad ziemią', keys: ['przechył w lewo', 'przechył w prawo'], value: (v) => `${one(v)} m` },
  swim: { name: 'Pływanie', how: 'Naciskaj, gdy strzałka wchodzi w kółko. Tempo rośnie', keys: ['lewa ręka', 'prawa ręka'], value: time },
  dive: { name: 'Skoki do wody', how: 'Trzymaj klawisz, a kręcisz salta. Puść tak, żeby wpaść głową w dół', keys: ['trzymasz: salta', 'trzymasz: salta'], value: (v) => `${one(v)} pkt` },
  ribbon: { name: 'Gimnastyka ze wstążką', how: 'Machaj tam, gdzie pokazuje strzałka, gdy wchodzi w kółko', keys: ['w lewo', 'w prawo'], value: (v) => `${two(v)} pkt` },
  fence: { name: 'Szermierka', how: 'Wyskakuje kukła: tnij w jej stronę. Szeregowego z białą flagą nie ruszaj', keys: ['cięcie w lewo', 'cięcie w prawo'], value: (v) => `${Math.round(v)} pkt` },
};
const SLIPS: Record<Slip, string> = {
  trip: 'Potknięcie', card: 'Kartka', rail: 'Drążek', chain: 'Za szybko, spadł łańcuch', bad: 'Nie w porę', cage: 'W siatkę', drop: 'Upuszczone',
  crash: 'Upadek', flop: 'Na brzuch', splash: 'Nie w rytm', tangle: 'Zaplątane', hit: 'Pudło', early: 'Falstart',
};

export const TEXTS = {
  title: 'Olimpiada',
  lead: 'Trzy konkurencje z dwunastu, każda na dwa klawisze. Stroje są z szatni dla dzieci.',
  scoring: 'Punkt za każdą pokonaną osobę, a za medale jeszcze 4, 2 i 1.',
  controls: [
    { keys: ['A', '←', 'Lewy przycisk'], text: 'lewy ruch: noga, ręka, skok albo cięcie' },
    { keys: ['D', '→', 'Prawy przycisk'], text: 'prawy ruch. Co robią klawisze, mówi karta przed każdą konkurencją' },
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
  late: 'Za późno',
  wrong: 'Nie w tę stronę',
  white: 'To był swój',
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
  takeoff: 'Wybicie',
  landing: 'Lądowanie',
  balance: 'Równowaga',
  pole: 'Tyczka',
  flips: (n: number) => (n === 1 ? '1 salto' : n > 1 && n < 5 ? `${n} salta` : `${n} salt`),
  judge: { away: 'Sędzia czyta', soon: 'Opuszcza gazetę', looks: 'Sędzia patrzy' },
  lands: ['Płasko', 'Pod górę: wolniej', 'Z górki: szybciej'],
  signs: ['PŁASKO', 'POD GÓRĘ', 'Z GÓRKI'],
} as const;

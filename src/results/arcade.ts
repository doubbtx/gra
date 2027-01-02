import type { CyrkState } from '../cyrk/sim/types.ts';
import type { LopataState } from '../lopata/sim/types.ts';
import type { OlimpiadaState } from '../olimpiada/sim/types.ts';
import type { PalantState } from '../palant/sim/types.ts';
import type { PalkiState } from '../palki/sim/types.ts';
import type { PocztaState } from '../poczta/sim/types.ts';
import type { SzlabanState } from '../szlaban/sim/types.ts';
import { col, percent, sheet } from './book.ts';

/** Konkurencje Olimpiady, w których liczy się wyczucie chwili. */
const TIMED: ReadonlySet<string> = new Set(['horse', 'hammer', 'bike', 'ski', 'swim', 'ribbon']);

/** Zręcznościówki na jeden i dwa przyciski. */
export const arcade = {
  cyrk: sheet<CyrkState>(
    [
      col('Tuż przy nim', 'Fryzjer szeregowego', '', { live: true, eligible: (r) => r.get('close') >= 3 }),
      col('Wybite cudze', 'Złodziej miejsc'),
      col('Klejnoty', 'Jubiler'),
      col('Jabłka i baloniki', 'Postrach odpustu'),
      col('Najlepszy rzut', 'Gwiazda areny', 'pkt'),
      col('W szeregowego', 'Lekarz bez dyplomu'),
    ],
    (s, rows) => {
      for (const e of s.events) if (e.type === 'stick' && e.what === 'jewels') rows[e.player]!.add('jewels');
      s.players.forEach((p, i) => rows[i]!.max('close', p.close));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.close, p.split, r.get('jewels'), p.treats, p.best, p.ouch];
    },
  ),
  palki: sheet<PalkiState>(
    [
      col('Złapane', 'Łapacz garnizonu', '', { live: true, eligible: (r) => r.get('caught') >= 20 }),
      col('Wysoko', 'Spod samego magnesu'),
      col('Komplety', 'Dostawca żandarmerii'),
      col('Złote', 'Pierwszy do złota'),
      col('Najszybsza', 'Ręka szybsza od oka', 'ms', { low: true }),
      col('Puste łapy', 'Łowca powietrza'),
      col('Granaty', 'Miłośnik niespodzianek'),
    ],
    (s, rows) => s.players.forEach((p, i) => rows[i]!.max('caught', p.caught)),
    (s, i) => {
      const p = s.players[i]!;
      return [p.caught, p.high, p.full, p.gold, p.fastest ? Math.round((p.fastest * 1000) / 60) : null, p.empty, p.booms];
    },
  ),
  olimpiada: sheet<OlimpiadaState>(
    [
      col('Złote', 'Duma garnizonu'),
      col('Srebrne', 'Wiecznie drugi'),
      col('Brązowe', 'Kolekcjoner brązu'),
      col('Idealne', 'Metronom w mundurze', '', { live: true, eligible: (r) => r.get('perfect') >= 8 }),
      col('Pomyłki', 'Kontuzja przed startem'),
    ],
    (s, rows) => {
      // W biegach każdy krok jest dobry, więc się nie liczy.
      if (TIMED.has(s.sports[s.round]!)) for (const e of s.events) if (e.type === 'good' && e.q > 0.85) rows[e.player]!.add('perfect');
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [...p.medals, r.get('perfect'), p.slips];
    },
  ),
  palant: sheet<PalantState>(
    [
      col('Wysadzeni', 'Postrach koła'),
      col('W punkt', 'Złoty kij'),
      col('Seria w punkt', 'Metronom', '', { eligible: (r) => r.get('run') >= 3 }),
      col('Celność', 'Oko kaprala', '%', { eligible: (r) => r.get('swings') >= 10 }),
      col('Podbicia', 'Żongler'),
      col('Najszybszy', 'Ręka z ołowiu', 'ms', { low: true }),
      col('Wybuchy'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'hit') {
          rows[e.player]!.add('swings');
          rows[e.player]!.min('fast', Math.round((e.fly * 1000) / 60));
        }
        if (e.type === 'whiff') rows[e.player]!.add('swings');
        if (e.type === 'tap') rows[e.player]!.add('taps');
      }
      s.players.forEach((p, i) => rows[i]!.max('run', p.best));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.kills, p.perfect, p.best, percent(p.hits, r.get('swings')), r.get('taps'), r.get('fast') || null, p.falls];
    },
  ),
  szlaban: sheet<SzlabanState>(
    [
      col('Punkty', 'Kozica', 'pkt'),
      col('Na styk', 'Nerwy ze stali', '', { live: true, eligible: (r) => r.get('close') >= 3 }),
      col('Ominięte', 'Żelazne kolana'),
      col('Wygrane rundy', 'Ostatni na scenie'),
      col('Z korby', 'Złośliwy korbowy'),
      col('Najdłużej', 'Długodystansowiec', 's'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'go') for (const r of rows) r.set('since', s.tick);
        if (e.type === 'hit') rows[e.player]!.max('long', Math.round((s.tick - rows[e.player]!.get('since')) / 60));
        if (e.type === 'score') s.players.forEach((p, i) => p.in && rows[i]!.max('long', Math.round((s.tick - rows[i]!.get('since')) / 60)));
      }
      s.players.forEach((p, i) => rows[i]!.max('close', p.close));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.points, p.close, p.passed, p.rounds, p.cranked, r.get('long')];
    },
  ),
  poczta: sheet<PocztaState>(
    [
      col('Dobre paczki', 'Kierownik sortowni'),
      col('W ciemno', 'Nos do kiełbasy'),
      col('Seria', 'Ulubione dziecko poczty', '', { eligible: (r) => r.get('best') >= 4 }),
      col('Nabrani', 'Fałszywa mama'),
      col('Bomby', 'Kolekcjoner'),
      col('Po palcach', 'Twarde paznokcie'),
      col('Gęsi'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'take' && e.kind === 'bomb') rows[e.player]!.add('bombs');
        if (e.type === 'take' && e.kind === 'goose') rows[e.player]!.add('geese');
      }
      s.players.forEach((p, i) => rows[i]!.max('best', p.best));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.good, p.dark, p.best, p.fooled, r.get('bombs'), p.late, r.get('geese')];
    },
  ),
  lopata: sheet<LopataState>(
    [
      col('Trafienia', 'Saper z powołania'),
      col('Największa pula', 'Stalowa szyja', 'pkt', { eligible: (r) => r.get('best') >= 15 }),
      col('Ukradzione', 'Łowca głów', 'pkt'),
      col('Uniki', 'Zawodowy kret'),
      col('Nabrani na hełm', 'Lalkarz'),
      col('Guzy', 'Twardy łeb'),
      col('Machnięcia'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'swing') rows[e.player]!.add('swings');
        if (e.type === 'bonk') rows[e.player]!.add('stolen', e.stolen);
        // Łopata spadła w dziurę, z której ktoś właśnie zniknął.
        if (e.type === 'miss' && e.late >= 0) rows[e.target]!.add('dodges');
      }
      s.players.forEach((p, i) => rows[i]!.max('best', p.best));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.hits, p.best, r.get('stolen'), r.get('dodges'), p.fooled, p.bonked, r.get('swings')];
    },
  ),
};

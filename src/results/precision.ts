import type { PortraitState } from '../portrait/sim/types.ts';
import type { DictationState } from '../dictation/sim/types.ts';
import type { ExamState } from '../exam/sim/types.ts';
import type { EnigmaState } from '../enigma/sim/types.ts';
import type { AssemblyState } from '../assembly/sim/types.ts';
import type { BombState } from '../bomb/sim/types.ts';
import type { NailState } from '../nail/sim/types.ts';
import { col, fastest, percent, sheet } from './book.ts';

export const precision = {
  portrait: sheet<PortraitState>(
    [
      col('Komplety', 'Fotograficzna pamięć'),
      fastest('Pełny portret', 'Rysownik ekspresowy'),
      col('Zgodne', 'Bystre oko'),
      col('Błędne'),
      col('Zgodność', 'Portrecista', '%', { eligible: (r) => r.get('all') >= 5 }),
      col('Seria', 'Pamięć absolutna'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'build') rows.forEach((r) => r.set('start', s.tick));
        if (e.type === 'reveal')
          s.players.forEach((p, i) => {
            const r = rows[i]!,
              perfect = p.right === s.parts.length;
            r.add('all', s.parts.length);
            r.streak('full', perfect);
            if (perfect && p.doneAt >= 0) r.min('time', p.doneAt - r.get('start'));
          });
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.full, r.time('time'), p.hits, r.get('all') - p.hits, percent(p.hits, r.get('all')), r.get('full')];
    },
  ),

  dictation: sheet<DictationState>(
    [
      col('Za 1. razem', 'Profesor polonistyki'),
      fastest('Śr. czas', 'Karabin maszynowy', (r) => r.get('timeCount') >= 3),
      col('Seria', 'Nieomylny', '', { live: true }),
      col('Dobrze', 'Korektor'),
      col('Błędy'),
      col('Ze ściągą'),
      fastest('Najszybciej', 'Lotne pióro'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'write') rows.forEach((r) => r.set('start', s.tick));
        if (e.type === 'right') {
          const r = rows[e.player]!,
            p = s.players[e.player]!;
          const ticks = p.doneAt - r.get('start');
          r.sample('time', ticks);
          r.min('best', ticks);
          if (!p.slips) r.add('clean');
          if (p.crib) r.add('crib');
        }
        if (e.type === 'reveal') s.players.forEach((p, i) => rows[i]!.streak('run', p.doneAt >= 0 && !p.slips));
      }
    },
    (s, i, r) => [r.get('clean'), r.average('time'), r.get('run'), s.players[i]!.hits, s.players[i]!.jams, r.get('crib'), r.time('best')],
  ),

  exam: sheet<ExamState>(
    [
      col('Dobrze', 'Prymus'),
      col('Nabrani', 'Profesor dezinformacji'),
      fastest('Śr. czas', 'Chodząca encyklopedia', (r) => r.get('timeCount') >= 3),
      col('Seria', 'Dobra passa', '', { live: true }),
      col('Skuteczność', 'Pewniak', '%', { eligible: (r) => r.get('answers') >= 5 }),
      col('Błędne'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'ask' || e.type === 'vote') rows.forEach((r) => r.set('start', s.tick));
        if (e.type === 'reveal')
          s.players.forEach((p, i) => {
            const r = rows[i]!;
            r.streak('run', p.good);
            if (p.good) r.sample('time', p.doneAt - r.get('start'));
            r.set('answers', p.hits + p.misses);
          });
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.hits, p.fooled, r.average('time'), r.get('run'), percent(p.hits, p.hits + p.misses), p.misses];
    },
  ),

  enigma: sheet<EnigmaState>(
    [
      col('Rozwiązane', 'Wielki umysł'),
      col('Min. prób', 'Genialny strzał', '', { low: true }),
      col('Nabrani', 'Fałszywy meldunek'),
      fastest('Najszybciej', 'Błysk geniuszu'),
      col('Śr. prób', 'Oszczędny', '', { low: true, eligible: (r) => r.get('solved') >= 2 }),
      col('Próby'),
      col('Wpadki'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'start') rows.forEach((r) => r.set('start', s.tick));
        if (e.type === 'try') rows[e.player]!.add('tries');
        if (e.type === 'cracked') {
          const r = rows[e.player]!,
            tries = s.players[e.player]!.tries.length;
          r.add('solved');
          r.min('best', tries);
          r.add('used', tries);
          r.min('time', s.tick - r.get('start'));
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [
        p.solved,
        r.get('best') || null,
        p.fooled,
        r.time('time'),
        p.solved ? Math.round((r.get('used') * 100) / p.solved) / 100 : null,
        r.get('tries'),
        p.duped,
      ];
    },
  ),

  assembly: sheet<AssemblyState>(
    [
      fastest('Montaż', 'Złota rączka'),
      col('Trafienia', 'Egzekutor'),
      col('Bez błędu', 'Perfekcjonista'),
      col('Złożone', 'Rusznikarz'),
      col('Podzespoły', 'Monter'),
      col('Błędy'),
      col('Wybuchy'),
      col('Zgony'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'build')
          rows.forEach((r) => {
            r.set('start', s.tick);
            r.set('mistake', 0);
          });
        if (e.type === 'clank' || (e.type === 'work' && !e.good)) {
          rows[e.player]!.add('errors');
          rows[e.player]!.set('mistake', 1);
        }
        if (e.type === 'fixed') rows[e.player]!.add('parts');
        if (e.type === 'burst') rows[e.player]!.add('burst');
        if (e.type === 'armed') {
          const r = rows[e.player]!;
          if (s.players[e.player]!.bench.on.some((id) => s.parts[id]?.fake)) continue;
          r.min('time', s.tick - r.get('start'));
          if (!r.get('mistake')) r.add('clean');
        }
      }
    },
    (s, i, r) => [
      r.time('time'),
      s.players[i]!.shots,
      r.get('clean'),
      s.players[i]!.built,
      r.get('parts'),
      r.get('errors'),
      r.get('burst'),
      s.players[i]!.deaths,
    ],
  ),

  bomb: sheet<BombState>(
    [
      col('Bomby', 'Saper'),
      fastest('Min. zapas', 'Ostatnia sekunda'),
      col('Seria', 'Pewna ręka', '', { live: true }),
      col('Moduły', 'Specjalista'),
      fastest('Najlepszy czas', 'Szybkie palce'),
      col('Psikusy', 'Dowcipniś'),
      col('Błędy'),
      col('Wybuchy'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (!('player' in e)) continue;
        const r = rows[e.player]!;
        if (e.type === 'next') r.set('start', s.tick);
        if (e.type === 'prank') r.add('pranks');
        if (e.type === 'wrong') r.add('wrong');
        if (e.type === 'wrong' || e.type === 'boom' || e.type === 'safe') r.streak('run', e.type === 'safe');
        if (e.type === 'defused') {
          r.min('fuse', s.players[e.player]!.fuse);
          r.min('time', s.tick - r.get('start'));
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.bombs, r.time('fuse'), r.get('run'), p.hits, r.time('time'), r.get('pranks'), r.get('wrong'), p.falls];
    },
  ),

  nail: sheet<NailState>(
    [
      col('Reakcja', 'Błyskawica', 'ms', { low: true, live: true }),
      col('Wygrane', 'Mistrz młotka'),
      col('Bez falstartu', 'Stalowe nerwy'),
      col('Śr. reakcja', 'Równy rytm', 'ms', { low: true, eligible: (r) => r.get('count') >= 3 }),
      col('Seria wygranych', 'Nie do zatrzymania'),
      col('Po palcach'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'show') rows.forEach((r) => r.set('false', 0));
        if (e.type === 'fingers' || e.type === 'screw') rows[e.player]!.set('false', 1);
        if (e.type === 'score')
          s.players.forEach((p, i) => {
            const r = rows[i]!;
            r.streak('wins', p.place === 1);
            r.streak('clean', !r.get('false') && (p.done === 1 || p.done === 5));
            const kind = s.plan[s.nail]!.kind;
            if (p.first >= 0 && kind !== 'long' && kind !== 'knock') {
              r.add('sum', p.first);
              r.add('count');
            }
          });
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.best || null, p.firsts, r.get('clean'), r.get('count') ? Math.round(r.get('sum') / r.get('count')) : null, r.get('wins'), p.falls];
    },
  ),
};

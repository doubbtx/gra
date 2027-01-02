import type { LoopState } from '../loop/sim/types.ts';
import type { WorkshopState } from '../workshop/sim/types.ts';
import type { SubmarineState } from '../submarine/sim/types.ts';
import { col, fastest, sheet } from './book.ts';

export const tasks = {
  loop: sheet<LoopState>(
    [
      col('Własne dostawy', 'Pracownik miesiąca'),
      col('Punkty kopii', 'Kierownik zmiany', 'pkt'),
      col('Kradzieże', 'Magazynowy złodziej'),
      col('Ciężkie', 'Siłacz'),
      col('Powalone kopie', 'Pogromca kopii'),
      col('Dostawy kopii', 'Brygadzista'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'deliver') {
          const a = s.actors[e.actor]!;
          const r = rows[a.owner]!;
          r.add(a.tape < 0 ? 'own' : 'copy');
          if (s.crates[e.crate]!.kind === 'heavy') r.add('heavy');
        }
        if (e.type === 'shoved' && s.actors[e.victim]!.tape >= 0) {
          const by = s.actors[e.actor]!.owner;
          if (by !== s.actors[e.victim]!.owner) rows[by]!.add('down');
        }
      }
    },
    (s, i, r) => [r.get('own'), s.players[i]!.copyPoints, s.players[i]!.steals, r.get('heavy'), r.get('down'), r.get('copy')],
  ),

  workshop: sheet<WorkshopState>(
    [
      col('Pojazdy', 'Mechanik roku'),
      fastest('Wyjazd', 'Pit stop'),
      col('Łupy', 'Specjalista od demontażu'),
      col('Dokręcone', 'Złoty klucz'),
      col('Wykopane', 'Poszukiwacz części'),
      col('Utracone'),
      col('Guzy'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'go') rows.forEach((r) => r.set('start', s.tick));
        if (e.type === 'leave') rows[e.player]!.min('time', s.tick - rows[e.player]!.get('start'));
        if (e.type === 'dug') rows[e.player]!.add('parts');
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.engines, r.time('time'), p.stolen, p.tight, r.get('parts'), p.robbed, p.bonks];
    },
  ),

  submarine: sheet<SubmarineState>(
    [
      col('Utopieni', 'Zimna woda'),
      col('Łaty', 'Złota rączka'),
      col('Przepompowane', 'Strażak na odwrót', '%', { live: true }),
      col('Odbicia', 'Zwrot do nadawcy'),
      col('Wiercenia', 'Wiertarka w niedzielę'),
      col('Seria pompą', 'Poczucie rytmu'),
      col('Utonięcia'),
    ],
    (s, rows) => {
      for (const e of s.events) if (e.type === 'stroke' && e.how === 2) rows[e.player]!.max('beat', e.combo);
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.kills, p.patches, Math.round(p.moved * 100), p.returned, p.drills, r.get('beat'), p.sunk];
    },
  ),


};

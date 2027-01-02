import type { LoopState } from '../loop/sim/types.ts';
import type { WorkshopState } from '../workshop/sim/types.ts';
import type { AirdropState } from '../airdrop/sim/types.ts';
import type { SubmarineState } from '../submarine/sim/types.ts';
import type { HandcarState } from '../handcar/sim/types.ts';
import type { CorporalState } from '../corporal/sim/types.ts';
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

  airdrop: sheet<AirdropState>(
    [
      col('Najniżej', 'Na żyletki', 'm', { low: true, live: true }),
      col('W kole', 'Precyzyjny desant'),
      col('Puszki', 'Złomiarz'),
      col('Cudze linki', 'Szarpał za sznurki'),
      col('Lądowania', 'Bezpieczny lot'),
      col('Rozbicia'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'can') rows[e.player]!.add('cans');
        if (e.type === 'land') {
          rows[e.player]!.add('land');
          if (e.inside) rows[e.player]!.add('circle');
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.lowest ? Math.round(p.lowest * 10) / 10 : null, r.get('circle'), r.get('cans'), p.cords, r.get('land'), p.crashes];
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

  handcar: sheet<HandcarState>(
    [
      col('Pod pociąg', 'Dobry kolega'),
      col('Cudze zwrotnice', 'Zwrotniczy'),
      col('Węglem w łeb', 'Palacz'),
      col('Uniki', 'Nisko głowa'),
      col('Seria pompą', 'Żelazne bary'),
      col('Rekord, km/h', 'Ludzka lokomotywa'),
      col('Wywrotki'),
      col('Zjedzenia'),
    ],
    (s, rows) => {
      for (const e of s.events) if (e.type === 'stroke') rows[e.player]!.streak('beats', e.how === 2);
      for (const [id, p] of s.players.entries()) rows[id]!.max('speed', p.v * 3.6);
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.kills, p.flips, p.hits, p.ducks, r.get('beats'), Math.round(r.get('speed')), p.crashes, p.caught];
    },
  ),

  corporal: sheet<CorporalState>(
    [
      col('Skrzynki', 'Zaopatrzeniowiec'),
      col('Seria dostaw', 'Duch koszar', '', { live: true }),
      col('Wrobieni', 'Kapusiński'),
      fastest('Powrót', 'Nocny ekspres'),
      col('Dostawy', 'Stały bywalec'),
      col('Wpadki'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'take' || e.type === 'pick') {
          const r = rows[e.player]!;
          if (!r.get('start')) r.set('start', s.tick);
        }
        if (e.type === 'caught' || e.type === 'deliver') {
          const r = rows[e.player]!;
          r.streak('run', e.type === 'deliver');
          if (e.type === 'deliver') {
            r.add('runs');
            if (r.get('start')) r.min('time', s.tick - r.get('start'));
          }
          r.set('start', 0);
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.delivered, r.get('run'), p.tips, r.time('time'), r.get('runs'), p.caught];
    },
  ),
};

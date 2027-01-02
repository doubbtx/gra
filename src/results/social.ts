import type { LiarState } from '../liar/sim/types.ts';
import { fits } from '../liar/sim/liar.ts';
import type { SmuggleState } from '../smuggle/sim/types.ts';
import { RULES as SMUGGLE } from '../smuggle/data/rules.ts';
import { bottlePay, findPay, fineOf } from '../smuggle/sim/smuggle.ts';
import { THINGS } from '../auction/data/things.ts';
import type { AuctionState } from '../auction/sim/types.ts';
import type { ParadeState } from '../parade/sim/types.ts';
import { dutyOf } from '../parade/sim/parade.ts';
import type { VipState } from '../vip/sim/types.ts';
import type { JunkState } from '../junk/sim/types.ts';
import { col, sheet } from './book.ts';

export const social = {
  liar: sheet<LiarState>(
    [
      col('Fałszywki', 'Pinokio'),
      col('Wykryci', 'Wykrywacz kłamstw'),
      col('Przeżyte próby', 'W czepku urodzony'),
      col('Udane blefy', 'Pokerowa twarz'),
      col('Trafne „Ściema!”', 'Nos do ściemy'),
      col('Pudła'),
    ],
    (s, rows) => {
      // Oceniaj zagrania dopiero po rozliczeniu rozdania. Ostatni ruch mógł zostać zakwestionowany.
      for (const e of s.events) {
        if (e.type === 'verdict' && e.lie) rows[e.on]!.set('caught', 1);
        if (e.type === 'settle') {
          const { pile, rank } = s.tables[e.table]!.past!;
          pile.forEach(({ player, cards }, i) => {
            const r = rows[player]!;
            const success = cards.some((c) => !fits({ rank }, c)) && !(i === pile.length - 1 && r.get('caught'));
            if (success) r.add('bluffs');
          });
          for (const id of s.tables[e.table]!.seats) rows[id]!.set('caught', 0);
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.lies, p.hits, p.pulls - Number(p.out), r.get('bluffs'), p.nose, p.wrong];
    },
  ),

  smuggle: sheet<SmuggleState>(
    [
      col('Przewiezione', 'Król przemytu'),
      col('Trafne kontrole', 'Celnik roku'),
      col('W walizce', 'Bagaż podręczny'),
      col('Przejęte', 'Konfiskata'),
      col('Puste kontrole'),
      col('Przemyt', 'Hurtownik', 'zł'),
      col('Kontrole', 'Inspektor', 'zł'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'pass') {
          const r = rows[e.player]!;
          r.add('carried', e.bottles);
          r.max('haul', e.bottles);
          r.add('pay', e.bottles * bottlePay(s));
        }
        if (e.type === 'check') {
          const officer = rows[e.player]!;
          const kept = e.bottles && s.players[e.whom]!.lined ? SMUGGLE.lined.keeps : 0;
          officer.add('seized', e.bottles - kept);
          officer.add('checks', e.bottles ? findPay(s) : -fineOf(s));
          rows[e.whom]!.add('carried', kept);
          rows[e.whom]!.add('pay', kept * bottlePay(s));
          rows[e.whom]!.max('haul', kept);
        }
      }
    },
    (s, i, r) => [r.get('carried'), s.players[i]!.found, r.get('haul'), r.get('seized'), s.players[i]!.fooled, r.get('pay'), r.get('checks')],
  ),

  auction: sheet<AuctionState>(
    [
      col('Najlepsza okazja', 'Rekin biznesu', 'zł', { live: true }),
      col('Wciśnięty złom', 'Kanciarz', 'zł', { live: true }),
      col('Sprzedaż', 'Spekulant', 'zł'),
      col('Wykryte kłamstwa', 'Kontroler'),
      col('Zakupy', 'Kolekcjoner', 'zł'),
      col('Trafione buty', 'Szewc'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'check' && !e.fits) rows[e.player]!.add('caught');
        if (e.type !== 'show') continue;
        // Ile kupiec zarobił albo stracił na skrzyni. Strata kupca to sukces sprzedawcy.
        s.players.forEach(({ deal }, seller) => {
          if (deal.leader < 0) return;
          const gain = THINGS[deal.item]!.value - deal.price;
          if (gain > 0) rows[deal.leader]!.max('bargain', gain);
          if (gain < 0) rows[seller]!.max('scam', -gain);
        });
      }
    },
    (s, i, r) => [r.get('bargain') || null, r.get('scam') || null, s.players[i]!.earned, r.get('caught'), s.players[i]!.goods, s.players[i]!.hits],
  ),

  parade: sheet<ParadeState>(
    [
      col('Wykryci', 'Kontrwywiad'),
      col('W ukryciu', 'Człowiek widmo', 's'),
      col('Seria', 'Wzorowy rekrut'),
      col('Rozkazy', 'Na rozkaz'),
      col('Seria wskazań', 'Pewny trop'),
      col('Pudła'),
      col('Wpadki'),
    ],
    (s, rows) => {
      if (s.phase === 'countdown') return;
      const end = s.events.some((e) => e.type === 'order' || e.type === 'over');
      for (const e of s.events) {
        if (e.type === 'caught') e.by.forEach((id) => rows[id]!.streak('aim', true));
        if (e.type === 'wrong') rows[e.player]!.streak('aim', false);
      }
      s.hidden.seats.forEach((seat, id) => {
        const r = rows[id]!;
        if (end && r.get('order')) {
          const correct = Boolean(r.get('correct'));
          r.streak('run', correct);
          if (correct) r.add('orders');
        }
        // Zapamiętaj postawę z ostatniej klatki rozkazu, zanim zmieni się tablica.
        r.set('order', s.order.number);
        r.set('correct', Number(seat >= 0 && s.hidden.joinedAt[id] !== s.order.number && s.recruits[seat]!.pose === dutyOf(s, seat).right));
        r.streak('hidden', seat >= 0);
      });
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.catches, r.time('hidden'), r.get('run'), r.get('orders'), r.get('aim'), p.wrong, p.caught];
    },
  ),

  vip: sheet<VipState>(
    [
      col('Trafienia w ministra', 'Etatowy zamachowiec'),
      col('Osłony', 'Osobista tarcza'),
      col('Zatrzymani', 'Agent specjalny'),
      col('Bomby', 'Saper cukiernik'),
      col('W jednej rundzie', 'Trzech za jednym spacerem'),
      col('Skargi'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'plan') rows.forEach((r) => r.set('round', 0));
        if (e.type === 'hit') {
          const r = rows[e.player]!;
          r.add('round');
          r.max('most', r.get('round'));
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.hits, p.saved, p.caught, p.bombs, r.get('most'), p.wrong];
    },
  ),

  junk: sheet<JunkState>(
    [
      col('Znalezieni', 'Oko sokoła'),
      col('Wyniesione', 'Magazynier roku'),
      col('Jeden kurs', 'Pełne ręce'),
      col('Gwizdy', 'Bez strachu'),
      col('Kopniaki', 'Dobry kolega'),
      col('Pudła'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'wrong') rows[e.player]!.add('miss');
        if (e.type === 'kick') rows[e.player]!.add('kicks');
        if (e.type === 'out') rows[e.player]!.max('course', e.points);
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.finds, p.stole, r.get('course'), p.cheek, r.get('kicks'), r.get('miss')];
    },
  ),
};

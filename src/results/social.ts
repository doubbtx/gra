import type { LiarState } from '../liar/sim/types.ts';
import { fits } from '../liar/sim/liar.ts';
import type { SmuggleState } from '../smuggle/sim/types.ts';
import { RULES as SMUGGLE } from '../smuggle/data/rules.ts';
import { bottlePay, findPay, fineOf } from '../smuggle/sim/smuggle.ts';
import type { AuctionState } from '../auction/sim/types.ts';
import type { ParadeState } from '../parade/sim/types.ts';
import { dutyOf } from '../parade/sim/parade.ts';
import type { VipState } from '../vip/sim/types.ts';
import type { JunkState } from '../junk/sim/types.ts';
import { col, sheet, seconds } from './book.ts';

export const social = {
  liar: sheet<LiarState>(
    [
      col('Fałszywki', 'Pinokio'),
      col('Wykryci', 'Wykrywacz kłamstw'),
      col('Przeżyte próby', 'W czepku urodzony'),
      col('Udane blefy', 'Pokerowa twarz'),
      col('Seria blefów', 'Bez mrugnięcia'),
      col('Pudła'),
    ],
    (s, rows) => {
      // Oceniaj zagrania dopiero po rozliczeniu rozdania. Ostatni ruch mógł zostać zakwestionowany.
      for (const e of s.events) {
        if (e.type === 'verdict' && e.lie) rows[e.on]!.set('caught', 1);
        if ((e.type === 'deal' || e.type === 'over') && s.past) {
          const { pile, rank } = s.past;
          pile.forEach(({ player, cards }, i) => {
            const r = rows[player]!;
            const success = cards.some((c) => !fits({ rank }, c)) && !(i === pile.length - 1 && r.get('caught'));
            if (success) r.add('bluffs');
            r.streak('run', success);
          });
          rows.forEach((r) => r.set('caught', 0));
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.lies, p.hits, p.pulls - Number(p.out), r.get('bluffs'), r.get('run'), p.wrong];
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
      col('Najlepszy zysk', 'Rekin biznesu', 'zł', { live: true }),
      col('Podbijanie', 'Spekulant', 'zł'),
      col('Zwrot', 'Łowca okazji', '%'),
      col('Skrzynie', 'Kolekcjoner'),
      col('Wydatki', undefined, 'zł'),
      col('Wartość', 'Magazynier', 'zł'),
    ],
    (s, rows) => {
      for (const e of s.events)
        if (e.type === 'open' && s.sale) {
          const { price, winner } = s.sale,
            r = rows[winner]!,
            profit = e.value - price;
          if (!r.get('bought') || profit > r.get('profit')) r.set('profit', profit);
          r.add('bought');
          r.add('paid', price);
          if (price > 0) {
            const rate = Math.round((profit * 100) / price);
            if (!r.get('priced') || rate > r.get('rate')) r.set('rate', rate);
            r.add('priced');
          }
        }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [r.get('bought') ? r.get('profit') : null, p.cuts, r.get('priced') ? r.get('rate') : null, p.won.length, r.get('paid'), p.goods];
    },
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
      col('Torty w VIP-a', 'Cukiernik'),
      col('Osłony', 'Osobista tarcza'),
      col('Zatrzymani', 'Agent specjalny'),
      col('Zmyleni', 'Mistrz kamuflażu'),
      col('W jednej rundzie', 'Tortowy nalot'),
      col('Skargi'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'plan') rows.forEach((r) => r.set('round', 0));
        if (e.type === 'splat') {
          const r = rows[e.player]!;
          r.add('round');
          r.max('most', r.get('round'));
        }
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.splats, p.saved, p.caught, p.fooled, r.get('most'), p.wrong];
    },
  ),

  junk: sheet<JunkState>(
    [
      col('Znalezieni', 'Oko sokoła'),
      col('Przetrwane', 'Element wyposażenia'),
      col('Gwizdy', 'Bez strachu'),
      col('Zmyłki', 'Poltergeist'),
      col('W ukryciu', 'Kameleon', 's'),
      col('Pudła'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'wrong' || e.type === 'miss') rows[e.player]!.add('miss');
        if (e.type === 'show')
          s.players.forEach((p, i) => {
            if (i === s.order[s.round]) return;
            if (p.foundAt < 0) rows[i]!.add('survived');
            rows[i]!.add('hidden', (p.foundAt < 0 ? s.tick : p.foundAt) - s.huntAt);
          });
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.finds, r.get('survived'), p.cheek, p.tips, seconds(r.get('hidden')), r.get('miss')];
    },
  ),
};

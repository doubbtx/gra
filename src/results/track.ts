import type { MinigameKey } from '../campaign/data/minigames.ts';
import { copy, type Rules, type State } from '../net/rules.ts';
import { action } from './action.ts';
import { arcade } from './arcade.ts';
import { precision } from './precision.ts';
import { social } from './social.ts';
import { tasks } from './tasks.ts';
import { best, Row, selectAwards, type Award, type Report, type Sheet } from './book.ts';

export const sheets: Record<MinigameKey, Sheet> = { ...action, ...arcade, ...precision, ...social, ...tasks };

/** Osobny arkusz per partia. Nie dopisuje niczego do stanu gry ani do wiadomości sieciowych. */
export function track<S extends State, I extends Record<string, number | boolean>, M>(
  key: MinigameKey,
  rules: Rules<S, I, M>,
  players: number,
  announce?: (award: Award) => void,
) {
  const sheet = sheets[key];
  const rows = Array.from({ length: players }, () => new Row());
  const predictions = new WeakSet<S>();
  const live = sheet.columns.flatMap((c, index) => (c.live ? [{ column: c, index, record: 0 }] : []));
  let tick = 0,
    complete = true,
    shownAt = -Infinity;
  let report: Report | null = null;
  function observe(s: S) {
    // Po odtworzeniu z migawki nie zgaduj osiągnięć z brakującego fragmentu.
    if (s.tick !== tick + 1) complete = false;
    tick = s.tick;
    if (!complete) return;
    sheet.record(s, rows);
    const final = s.phase === 'over';
    if (!final && (!announce || !live.length || tick % 60)) return;
    const values = rows.map((r, i) => sheet.cells(s, i, r));
    if (final) {
      report = { columns: sheet.columns, values, awards: selectAwards(sheet.columns, rows, values) };
    } else if (announce) {
      for (const entry of live) {
        const { column, index, record } = entry;
        const a = best(column, index, rows, values);
        if (!a || (record && (column.low ? a.value >= record : a.value <= record))) continue;
        entry.record = a.value;
        if (a.winners.length === 1 && tick - shownAt >= 720 && tick >= 300) {
          shownAt = tick;
          announce(a);
        }
      }
    }
  }
  const watched: Rules<S, I, M> = {
    ...rules,
    // RemoteRound.step działa też na tymczasowej kopii, przewijanej od nowa przy każdej paczce.
    copy(state) {
      const ahead = (rules.copy ?? copy)(state);
      predictions.add(ahead);
      return ahead;
    },
    step(state, inputs) {
      rules.step(state, inputs);
      if (!predictions.has(state) && state.tick !== tick) observe(state);
    },
  };
  return { rules: watched, report: () => report };
}

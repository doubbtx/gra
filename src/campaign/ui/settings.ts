import type { RoomInfo } from '../../online/session.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { ROUND_COUNTS, TIMES } from '../data/rules.ts';

export function settingsPanel({ options: o, me, host }: RoomInfo, open: boolean): string {
  const count = MINIGAMES.length - o.excluded.length;
  const row = (title: string, key: 'arcade' | 'shops' | 'soup' | 'shopping' | 'orders' | 'rounds', values: number[], labels?: string[]) =>
    `<div class="setting"><b>${title}</b><div class="levels small">${values.map((v, i) =>
      `<button data-act="${key}" value="${v}" aria-pressed="${Number(o[key]) === v}" ${key === 'rounds' && v > count ? 'disabled' : ''}>${labels?.[i] ?? v}</button>`).join('')}</div></div>`;
  const times = TIMES.map((v) => v + ' s');
  const toggle = ['Nie', 'Tak'];
  return `<fieldset class="settings" ${me !== host ? 'disabled' : ''}>
    ${row('Tryb', 'arcade', [0, 1], ['Wojna', 'Same minigry'])}
    ${row('Rundy', 'rounds', ROUND_COUNTS)}
    ${o.arcade ? '<p class="quiet">Punkt za każdego pokonanego rywala. Bez rozkazów i zakupów.</p>' : `
      ${row('Ruch na mapie', 'orders', TIMES, times)}
      ${row('Sklepy', 'shops', [0, 1], toggle)}
      ${o.shops ? row('Zakupy', 'shopping', TIMES, times) + row('Grochówka', 'soup', [0, 1], toggle) : ''}`}
    <details ${open ? 'open' : ''}><summary>Minigry · ${count} z ${MINIGAMES.length} · bez powtórek</summary>
      <p class="quiet">Zostaw co najmniej tyle minigier, ile rund.</p>
      <div class="levels small">${MINIGAMES.map(({ name }, id) => {
        const on = !o.excluded.includes(id);
        return `<button data-act="pool" value="${id}" aria-pressed="${on}" ${on && count === o.rounds ? 'disabled' : ''}>${on ? '✓ ' : ''}${name}</button>`;
      }).join('')}</div>
    </details>
  </fieldset>`;
}

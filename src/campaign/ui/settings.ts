import type { RoomInfo } from '../../online/session.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN, ORDER_TIMES, ROUND_COUNTS, TIMES } from '../data/rules.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';

export function settingsPanel({ options: o, me, host, guests }: RoomInfo, open: boolean): string {
  const count = MINIGAMES.length - o.excluded.length;
  const row = (title: string, key: 'bots' | 'players' | 'level' | 'arcade' | 'shops' | 'soup' | 'strange' | 'bets' | 'shopping' | 'orders' | 'rounds', values: number[], labels?: string[]) =>
    `<div class="setting"><b>${title}</b><div class="levels small">${values.map((v, i) =>
      `<button data-act="${key}" value="${v}" aria-pressed="${Number(o[key]) === v}" ${key === 'rounds' && v > count ? 'disabled' : ''}>${labels?.[i] ?? v}</button>`).join('')}</div></div>`;
  const seconds = (list: number[]) => list.map((v) => v + ' s');
  const toggle = ['Nie', 'Tak'];
  // Miejsc nie może być mniej niż ludzi, którzy już stoją w szeregu.
  const least = Math.max(CAMPAIGN.minPlayers, guests.length);
  const levels = Object.values(COMMON.difficulty);
  return `<fieldset class="settings" ${me !== host ? 'disabled' : ''}>
    ${row('Tryb', 'arcade', [0, 1], ['Wojna', 'Same minigry'])}
    ${row('Uzupełnij botami', 'bots', [0, 1], toggle)}
    ${o.bots ? `${row('Do ilu graczy', 'players', Array.from({ length: CAMPAIGN.maxPlayers - least + 1 }, (_, i) => least + i))}
    ${row('Poziom botów', 'level', levels.map((_, i) => i), levels)}` : `<p class="quiet">Gracie w tylu, ilu Was przyjdzie, ${CAMPAIGN.minPlayers}–${CAMPAIGN.maxPlayers} osób. Gdy ktoś wyjdzie w trakcie, bot gra za niego, aż wróci.</p>`}
    ${row('Rundy', 'rounds', ROUND_COUNTS)}
    ${row('Co trzecia runda dziwna', 'strange', [0, 1], toggle)}
    ${o.arcade ? '<p class="quiet">Punkt za każdego pokonanego rywala. Bez rozkazów i zakupów.</p>' : `
      ${row('Czas na rozkazy', 'orders', ORDER_TIMES, seconds(ORDER_TIMES))}
      ${row('Sklepy', 'shops', [0, 1], toggle)}
      ${o.shops ? row('Grochówka', 'soup', [0, 1], toggle) : ''}
      ${row('Zakłady', 'bets', [0, 1], toggle)}
      ${o.shops || o.bets ? row(o.shops ? 'Czas na zakupy' : 'Czas na zakłady', 'shopping', TIMES, seconds(TIMES)) : ''}`}
    <details ${open ? 'open' : ''}><summary>Minigry · ${count} z ${MINIGAMES.length} · bez powtórek</summary>
      <p class="quiet">Zostaw co najmniej tyle minigier, ile rund.</p>
      <div class="levels small">${MINIGAMES.map(({ name }, id) => {
        const on = !o.excluded.includes(id);
        return `<button data-act="pool" value="${id}" aria-pressed="${on}" ${on && count === o.rounds ? 'disabled' : ''}>${on ? '✓ ' : ''}${name}</button>`;
      }).join('')}</div>
    </details>
  </fieldset>`;
}

import { GENERALS } from '../data/generals.ts';
import { format, type Award } from '../results/book.ts';
import { plain } from './plain.ts';

const symbols = {
  target:
    '<circle cx="30" cy="27" r="13" fill="#fff3d4"/><circle cx="30" cy="27" r="8" fill="#dd3b37"/><circle cx="30" cy="27" r="3" fill="#fff3d4"/><path d="M30 27l14-14m-7 7v-5l7-7v6h6l-7 6z" fill="#32b7b0"/>',
  bag: '<path fill="#f3a12e" d="M24 20l-3-7 9 2 9-2-3 7c16 17 6 21-6 21S8 37 24 20z"/><path d="M23 20h14" stroke-width="4"/><path fill="#fff4bd" d="M30 24l2 4 5 1-3 3 1 5-5-3-5 3 1-5-3-3 5-1z"/>',
  wheel:
    '<circle cx="30" cy="27" r="14" fill="#514862" stroke-width="3"/><circle cx="30" cy="27" r="9" fill="#faf2db"/><path d="M30 18v9l8 3m-8-3-8 3m8-3-5-7m5 7 5-7m-5 7v8"/><circle cx="30" cy="27" r="3.5" fill="#ffb632"/>',
  time: '<path d="M27 10h6v6h-6zM40 18l3-3" fill="#ff8132"/><circle cx="30" cy="28" r="13" fill="#fff7df"/><path d="M30 18v10l7-4" fill="none" stroke-width="3"/><circle cx="30" cy="28" r="2" fill="#e23039"/>',
  bolt: '<path d="M32 10L17 30l11-1-2 15 17-22-12 2z" fill="#ff7030"/>',
  crown:
    '<path d="M17 36l-2-17 9 7 6-13 6 13 9-7-2 17z" fill="#d64036"/><path d="M18 37h24" stroke-width="4"/><path d="M30 24l4 5-4 4-4-4z" fill="#fff0b0"/>',
  shield:
    '<path d="M17 17l13-5 13 5v8q0 11-13 17Q17 36 17 25z" fill="#46b7a3"/><path d="M23 26l5 5 9-10" stroke="#fff4cd" stroke-width="4" fill="none"/>',
  star: '<path d="M30 11l5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2z" fill="#fff6d5"/>',
};
function symbol(a: Award) {
  const { unit, label } = a.column;
  if (label === 'Seria driftu') return 'wheel';
  if (unit === 'zł' || /Zrabowane|Łupy|Kradzieże|Skrzynie|Przewiezione/.test(label)) return 'bag';
  if (unit === 'ms' || unit === 's') return 'time';
  if (unit === '%' || /Trafien|Najdalej|Zestrzel|Zatrzyma|Wykry|W kole/.test(label)) return 'target';
  if (/Seria|Obrażenia|Tarany|Odrzut/.test(label)) return 'bolt';
  return (['crown', 'shield', 'star', 'bolt', 'target', 'wheel', 'bag'] as const)[a.index % 7]!;
}

export function medal(a: Award): string {
  return `<svg class="rosette" viewBox="0 0 60 66" aria-hidden="true"><g stroke="#241f2b" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.3"><path d="M18 37L9 62l12-5 6 6 4-23 4 23 6-6 11 5-10-25" fill="#d74037"/><circle cx="30" cy="27" r="24" fill="#f6a228" stroke-width="3"/><circle cx="30" cy="26" r="19" fill="#ffda59" stroke="#ffed99"/>${symbols[symbol(a)]}</g></svg>`;
}

export const fact = (a: Award) => `${a.column.label} · ${format(a.value, a.column.unit)}`;

export function commendation(a: Award, index: number, name: (player: number) => string): string {
  const names = a.winners.map(name).join(', ');
  return `<div class="commend" style="--delay:${1350 + index * 540}ms" title="${names} — ${fact(a)}">${medal(a)}<div><b>${a.column.title}</b><span>${fact(a)}</span><strong>${names}</strong></div></div>`;
}

/** Układa ordery od lewej do prawej. Zbiorowy order przy remisie podpisujemy wszystkimi nazwiskami. */
export function arrange(root: HTMLElement, awards: Award[], order: number[], xs: number[], width: number, height: number): void {
  const elements = root.querySelectorAll<HTMLElement>('.commend');
  const cards = awards
    .map((a, i) => {
      const x = a.winners.reduce((sum, id) => sum + xs[order.indexOf(id)]!, 0) / a.winners.length;
      return { el: elements[i]!, x, solo: a.winners.length === 1 };
    })
    .sort((a, b) => a.x - b.x);
  let edge = 18;
  cards.forEach(({ el, x, solo }, i) => {
    const w = el.offsetWidth;
    const reserve = cards.slice(i + 1).reduce((s, c) => s + c.el.offsetWidth + 12, 0);
    const left = Math.max(edge, Math.min(x - w / 2, width - 18 - reserve - w));
    const direct = solo && x - left > 19 && x - left < w - 19;
    const side = left + w < width / 2 - 210 || left > width / 2 + 210;
    el.style.left = left + 'px';
    el.style.top = (side ? height * 0.235 : height * 0.115) + 'px';
    el.classList.toggle('pointing', direct);
    el.style.setProperty('--tail', x - left - 8 + 'px');
    edge = left + w + 12;
  });
}

/** Tylko jawne rekordy, poza środkiem ekranu. Nie nadpisuje wskazówek ani komunikatów minigry. */
export function showRecord(a: Award, cast: readonly number[]): void {
  const root = document.querySelector<HTMLElement>('#ui:has(.panel.away)');
  if (!root || root.querySelector('.match-record')) return;
  const note = document.createElement('div');
  note.className = 'match-record';
  const name = plain(GENERALS[cast[a.winners[0]!]!]!.name);
  note.innerHTML = `${medal(a)}<div><b>Rekord rundy · ${name}</b><span>${fact(a)}</span></div>`;
  root.append(note);
  setTimeout(() => note.remove(), 2350);
}

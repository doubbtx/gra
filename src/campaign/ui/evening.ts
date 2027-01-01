import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { MEDALS } from '../data/medals.ts';
import { EVENING } from '../data/texts.ts';
import { bestOf, evening, type Evening, type Feat } from '../sim/evening.ts';
import type { Award } from '../sim/types.ts';
import type { War } from './ceremony.ts';
import { medalPicture } from './medal.ts';

/** Szerokość wykresu i margines przy nim. Wiersz ma `--row` wysokości, a wykres liczy się w tych samych pikselach. */
const WIDE = 300;
const EDGE = 16;
const rowFor = (players: number): number => (players <= 8 ? 52 : players <= 12 ? 38 : 30);

/** Linia jednego gracza przez całą wojnę. Zero jest w środku jego własnego wiersza. */
function lineOf({ course }: Evening, row: number): string {
  const step = (WIDE - EDGE * 2) / Math.max(1, course.length - 1);
  const ys = course.map((place) => (place - course.at(-1)!) * row);
  const turns = ys.slice(1).map((y, i) => {
    const x = EDGE + (i + 1) * step;
    return `C${x - step / 2} ${ys[i]} ${x - step / 2} ${y} ${x} ${y}`;
  });
  return `M${EDGE} ${ys[0]}${turns.join('')}H${WIDE}`;
}

/** Kartka po apelu: kto co wygrał przez cały wieczór, a z lewej, jak szła wojna runda po rundzie. Linia każdego kończy się przy jego wierszu. */
export function eveningHtml({ state, cast, me }: War, awards: readonly Award[], heads: readonly string[]): string {
  const rows = evening(state, awards);
  const { arcade } = state.settings;
  const high = rowFor(rows.length);
  const nameOf = (id: number) => plain(GENERALS[cast[id]!]!.name);
  const head = (id: number) => `<img src="${heads[cast[id]!]}" alt="">`;
  const feats: Feat[] = arcade ? ['firsts', 'average', 'rival', 'climb'] : ['firsts', 'average', 'earned', 'rival', 'climb'];
  const best = new Map(feats.map((feat) => [feat, bestOf(rows, feat)]));
  const value: Record<Feat, (row: Evening) => string> = {
    firsts: (row) => String(row.firsts),
    average: (row) => row.average.toFixed(1).replace('.', ','),
    earned: (row) => `${row.earned} zł`,
    rival: ({ rival }) => (rival ? `${head(rival.player)}<span>${nameOf(rival.player)}</span> ${rival.times}×` : '–'),
    climb: ({ climb }) => (climb ? EVENING.climbed(climb.from, climb.to) : '–'),
  };
  const stages = rows[0]!.course.length;
  const step = (WIDE - EDGE * 2) / Math.max(1, stages - 1);
  const ticks = Array.from({ length: stages }, (_, i) => `<span style="left:${EDGE + i * step}px"${!arcade && i === stages - 1 ? ` title="${EVENING.after}"` : ''}>${!arcade && i === stages - 1 ? medalPicture('minigames') : i + 1}</span>`).join('');
  const body = rows.map((row) => {
    const { uniform } = GENERALS[cast[row.player]!]!;
    const line = lineOf(row, high);
    const cells = feats.map((feat) => {
      const won = best.get(feat)!.includes(row.player);
      return `<td class="${feat}"><span class="${won ? 'top' : 'fact'}">${won ? `<i role="img" aria-label="${EVENING.best}">★</i>` : ''}${value[feat](row)}</span></td>`;
    });
    const won = awards.filter((a) => a.player === row.player).map(({ medal }) => `<span title="${MEDALS[medal].name}">${medalPicture(medal)}</span>`).join('');
    return `<tr${row.player === me ? ' class="me"' : ''} style="--c:${uniform}"><td class="path"><svg width="${WIDE}" height="2" aria-hidden="true"><path class="edge" pathLength="1" d="${line}"/><path pathLength="1" d="${line}"/></svg></td>
      <td>${row.place}</td><th scope="row"><p>${head(row.player)}<span>${nameOf(row.player)}</span></p></th>${cells.join('')}${arcade ? '' : `<td class="medals"><p>${won}</p></td>`}</tr>`;
  });
  return `<div class="evening" style="--row:${high}px;--wide:${WIDE}px"><h1>${EVENING.title}</h1>
    <table><thead><tr><th class="path"><em>${EVENING.course}</em>${ticks}</th><th colspan="2"></th>${feats.map((feat) => `<th class="${feat}">${EVENING.columns[feat]}</th>`).join('')}${arcade ? '' : `<th>${EVENING.medals}</th>`}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
}

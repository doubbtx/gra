import type { Kind } from '../data/rules.ts';

/** Pokaz na dużej karcie przed serią: rysowany szeregowy i młotek powtarzają w kółko, co trzeba zrobić. Ruch jest w `style.css`. */
const nail = (x: number, top: number, name = '') => `<g class="nl ${name}" style="--x:${x}px"><path d="M${x - 9} ${top}h18v6h-6v${112 - top}h-6v-${112 - top}h-6z" fill="#aeb8c4"/></g>`;
const screw = (x: number) => `<g class="nl sc" style="--x:${x}px"><path d="M${x - 11} 62q11-9 22 0v5h-7v51h-8V67h-7z" fill="#dba437"/><path d="M${x - 4} 78l8 5M${x - 4} 89l8 5M${x - 4} 100l8 5M${x - 6} 61h12"/></g>`;
const hand = (x: number, y: number, name = '') => `<g class="hd ${name}"><g class="shut"><path d="M${x - 92} ${y - 12}h54v28h-54z" fill="#5d6b3a"/><path d="M${x - 40} ${y - 12}c6-9 20-10 32-8 12-2 18 3 18 10v16c0 8-8 11-17 11h-14c-10 0-19-5-19-13z" fill="#eab78d"/><path d="M${x - 9} ${y - 10}h17M${x - 9} ${y}h18M${x - 9} ${y + 10}h17"/></g><g class="spread"><path d="M${x - 92} ${y - 12}h54v28h-54z" fill="#5d6b3a"/><path d="M${x - 40} ${y - 12}l16-3 7-25c2-6 10-5 9 2l-3 22 20-13c6-3 10 4 5 8l-16 13 20 2c6 1 6 9 0 9l-21 2 11 8c5 4 0 11-6 8l-18-9c-12 3-24-2-24-12z" fill="#eab78d"/></g></g>`;
const hammer = (x: number, y: number) => `<g class="hm"><g class="arm" style="transform-origin:${x + 92}px ${y + 18}px"><path d="M${x + 6} ${y - 5}h92v10h-92z" fill="#a9743f"/><path d="M${x - 15} ${y - 18}h28v32h-28z" fill="#5b6470"/></g><path class="bang" d="M${x - 34} ${y + 2}l-16-9M${x - 30} ${y + 18}l-18 4M${x + 30} ${y + 24}l16 9" /></g>`;
const box = '<path d="M14 118h292v22H14z" fill="#b98a4e"/><path d="M14 129h292"/>';
const knock = [1, 2, 3].map((n) => `<g class="kn k${n}"><circle cx="${40 + n * 42}" cy="-4" r="17" fill="#fff8e8"/><text x="${40 + n * 42}" y="4">${n}</text></g>`).join('') + '<g class="kn k4"><circle cx="222" cy="-4" r="22" fill="#f4b93c"/><text x="222" y="5">4</text></g>';

const SCENES: Record<Kind, string> = {
  plain: nail(160, 58) + hand(160, 82) + hammer(160, 44),
  screw: nail(72, 58, 'still') + screw(160) + nail(248, 58, 'still') + '<path class="no" d="M132 50l56 62M188 50l-56 62"/>',
  pair: nail(236, 58, 'still') + nail(104, 58) + `<g transform="translate(472 0) scale(-1 1)">${hand(236, 82, 'holds')}</g>` + hand(104, 82) + hammer(104, 44),
  bent: nail(160, 58) + hand(160, 82) + hammer(160, 44),
  long: nail(160, 30) + hand(160, 62) + hammer(160, 16),
  knock: nail(260, 58) + knock + hammer(260, 44),
};

/** Obrazek do karty. W ostatniej serii zamiast młotka jest przekreślona śruba. */
export const demoOf = (kind: Kind): string => `<svg class="demo ${kind}" viewBox="${kind === 'screw' ? '0 24 320 122' : '0 -44 320 190'}" aria-hidden="true">${SCENES[kind]}${box}</svg>`;

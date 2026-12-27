import { COATS, FACES, HAT_COLORS, HEADS, LOOK, styleOf, traitsOf, type Face, type Head } from '../data/look.ts';

/** Kształty na rysunku do listu gończego. Są takie same jak na placu, tylko płaskie. */
const HATS: Record<Exclude<Head, 'bare'>, string> = {
  beret: '<ellipse cx="51" cy="24" rx="29" ry="12" /><circle cx="51" cy="11" r="4" />',
  cap: '<path d="M28 30a21 17 0 0 1 42 0z" /><path d="M44 27h38a4 4 0 0 1 0 8H44z" />',
  bobble: '<path d="M27 33a22 25 0 0 1 44 0z" /><rect x="25" y="28" width="48" height="9" rx="4.5" fill="#f4f0ea" /><circle cx="49" cy="8" r="8" fill="#f4f0ea" />',
  bowler: '<path d="M29 29c0-28 40-28 40 0z" /><rect x="16" y="28" width="66" height="7" rx="3.5" /><path d="M29 23h40" stroke="#c9c4ba" stroke-width="4" />',
  straw: '<path d="M31 29V13h36v16z" /><ellipse cx="49" cy="31" rx="43" ry="6" /><path d="M31 24h36" stroke="#cf2f3b" stroke-width="6" />',
};
const MASKS: Record<Exclude<Face, 'plain'>, (hair: string) => string> = {
  moustache: (hair) => `<path d="M49 58c-5-5-17-3-20 5c8 3 16 2 20-2c4 4 12 5 20 2c-3-8-15-10-20-5z" fill="${hair}" />`,
  shades: () => `<path d="M28 41h42v5a9 9 0 0 1-18 0a3 3 0 0 0-6 0a9 9 0 0 1-18 0z" fill="${LOOK.dark}" />`,
  beard: (hair) => `<path d="M29 52c5 6 9 4 20 4s15 2 20-4c1 17-7 30-20 30s-21-13-20-30z" fill="${hair}" /><path d="M43 61h12" stroke="#f1bd96" stroke-width="3.5" />`,
};
const eyes = '<circle cx="41" cy="45" r="2.8" fill="#2a2733" stroke="none" /><circle cx="57" cy="45" r="2.8" fill="#2a2733" stroke="none" />';
const question = (x: number, y: number, size: number) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="q">?</text>`;

/** Portret z listu gończego. Cechy, których sztab jeszcze nie zna, to szare plamy ze znakiem zapytania. */
export function mugshot(look: number, known: number): string {
  const [coat, top, face] = traitsOf(look);
  const { hair } = styleOf(look);
  const [head, mask] = [HEADS[top]!, FACES[face]!];
  const body = `<path d="M11 112c0-21 11-29 38-29s38 8 38 29z" fill="${known > 0 ? COATS[coat]! : '#a9a39a'}" />`;
  const skull = `<ellipse cx="49" cy="48" rx="22" ry="26" fill="${known > 2 ? LOOK.skin : '#cfc8bc'}" />`;
  const crown = known < 2 ? `<path d="M25 33c-2-28 50-28 48 0c-9-9-39-9-48 0z" fill="#a9a39a" />${question(49, 29, 22)}`
    : head === 'bare' ? `<path d="M26 42c-3-31 49-31 46 0c-6-13-17-15-23-15s-17 2-23 15z" fill="${hair}" />`
    : `<g fill="${HAT_COLORS[head]}">${HATS[head]}</g>`;
  const front = known < 3 ? question(49, 66, 34) : eyes + (mask === 'plain' ? '<path d="M42 61q7 5 14 0" fill="none" />' : MASKS[mask](hair));
  return `<svg viewBox="0 0 98 112" aria-hidden="true">${body}${known > 0 ? '' : question(49, 108, 24)}${skull}${front}${crown}</svg>`;
}

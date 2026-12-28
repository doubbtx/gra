import type { PowerKey } from '../data/powers.ts';

const draw = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const line = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';

/** Znak każdej mocy. Ten sam na okładce i w rogu ekranu. */
export const ICONS: Record<PowerKey, string> = {
  laser: draw(`<circle cx="15" cy="13" r="7" fill="currentColor"/><circle cx="35" cy="13" r="7" fill="currentColor"/><path d="M14 14L4 45M34 14L24 45" ${line} stroke-width="6"/>`),
  fist: draw('<path fill="currentColor" d="M10 13c0-3 2-5 5-5s4 1 4 1 1-3 5-3 5 3 5 3 1-2 5-2c4 0 5 3 5 5v13c0 7-5 11-9 12v6H16v-6c-5-2-9-6-9-12v-6c0-3 3-4 3-6z"/><path d="M19 10v10M29 10v10M10 22h17c4 0 4 6 0 6h-7" fill="none" stroke="var(--back, #fff)" stroke-width="2.600" stroke-linecap="round"/>'),
  clap: draw(`<path d="M10 17q6 7 0 14M20 11q11 13 0 26M30 5q17 19 0 38" ${line} stroke-width="5.500"/>`),
  speed: draw('<path fill="currentColor" d="M28 2L8 27h13l-4 19 22-27H26z"/>'),
  blink: draw(`<circle cx="11" cy="35" r="7" ${line} stroke-width="3" stroke-dasharray="4 5"/><path d="M16 26C19 14 25 10 31 10" ${line} stroke-width="4"/><path fill="currentColor" d="M28 2l14 8-14 9z"/><circle cx="36" cy="36" r="8" fill="currentColor"/>`),
  magnet: draw(`<path d="M12 42V22a12 12 0 0 1 24 0v20" ${line} stroke-width="10" style="stroke-linecap:butt"/><path d="M7 36h10M31 36h10" stroke="var(--back, #fff)" stroke-width="3"/>`),
  ghost: draw(`<path d="M14 7h20" ${line} stroke-width="5"/><path fill="currentColor" d="M15 10h18c2 13 6 22 9 31l-7-4-6 6-5-6-6 6-5-6-7 4c4-9 7-18 9-31z"/>`),
  rewind: draw('<path fill="currentColor" d="M23 8v32L2 24zM45 8v32L24 24z"/>'),
  toss: draw(`<path fill="currentColor" d="M20 4l20 3-3 20-20-4z"/><path d="M28 6l-2 18M20 13l18 4" stroke="var(--back, #fff)" stroke-width="2.600"/><path d="M4 44c2-9 5-14 11-17M16 45c1-6 3-9 7-12" ${line} stroke-width="4.500"/>`),
  ball: draw(`<circle cx="31" cy="17" r="13" fill="currentColor"/><path d="M25 12q3-4 8-4" fill="none" stroke="var(--back, #fff)" stroke-width="3" stroke-linecap="round"/><path d="M17 27L4 40M23 33L13 45M13 20L3 28" ${line} stroke-width="4.500"/>`),
  arms: draw(`<path d="M3 38c10 6 14-6 9-12s2-14 12-12M9 46c14 2 19-8 15-15s2-9 9-8" ${line} stroke-width="5"/><circle cx="30" cy="13" r="7" fill="currentColor"/><circle cx="38" cy="23" r="7" fill="currentColor"/>`),
  giant: draw('<circle cx="30" cy="9" r="7" fill="currentColor"/><path fill="currentColor" d="M18 18h24l3 16h-6l-2 12h-5V35h-4v11h-5l-2-12h-6z"/><circle cx="7" cy="33" r="2.600" fill="currentColor"/><path fill="currentColor" d="M4 37h6v9H4z"/>'),
  twins: draw(`<path fill="currentColor" d="M24 9a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM13 44c0-14 4-20 11-20s11 6 11 20z"/><path d="M9 14a5 5 0 0 0 0 10M4 44c0-9 1-14 4-16M39 14a5 5 0 0 1 0 10M44 44c0-9-1-14-4-16" ${line} stroke-width="3" stroke-dasharray="4 4"/>`),
  regrow: draw(`<path d="M7 41L24 24" ${line} stroke-width="10"/><circle cx="31" cy="17" r="8" fill="currentColor"/><path d="M35 10l5-6M39 15l7-2M29 8l-1-6" ${line} stroke-width="4"/><path d="M4 33q6 1 11 11" fill="none" stroke="var(--back, #fff)" stroke-width="2.600"/><path d="M35 33v12M29 39h12" ${line} stroke-width="4.500"/>`),
  thief: draw('<path fill="currentColor" d="M2 15c8-5 15-5 22 0 7-5 14-5 22 0 0 12-5 20-13 20-5 0-7-6-9-6s-4 6-9 6C7 35 2 27 2 15z"/><path fill="var(--back, #fff)" d="M9 20c4-3 8-2 11 3-4 3-9 2-11-3zM39 20c-4-3-8-2-11 3 4 3 9 2 11-3z"/>'),
};

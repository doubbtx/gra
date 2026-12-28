/** Znaki z guzików i z instrukcji, rysowane w polu 24 na 24. Te same ścieżki idą na płótno i do HTML. */
const SIGNS = [
  // wąsy
  'M12 10c-2-4-7-3-8 0-1 2-2 2-3 1 0 6 8 8 11 3 3 5 11 3 11-3-1 1-2 1-3-1-1-3-6-4-8 0z',
  // ryba
  'M1 12c4-8 12-8 16-2l6-5v14l-6-5c-4 6-12 6-16-2zM6 10a1.300 1.300 0 1 0 .1 0z',
  // butelka
  'M10 1h4v6l3 4v12H7V11l3-4zM9 14v5h6v-5z',
  // widelec
  'M6 1v7c0 3 2 4 4.500 4.500V23h3V12.500C16 12 18 11 18 8V1h-2.200v7h-2.200V1h-3.200v7H8.200V1z',
  // łopata
  'M8 1h8v3h-2.500v8H18v5c0 4-3 5-6 7-3-2-6-3-6-7v-5h4.500V4H8z',
  // kiełbasa
  'M2 7c1-4 6-4 6 0 0 6 8 6 8 0 0-4 5-4 6 0 1 17-21 17-20 0z',
  // but
  'M7 1h8v11l7 4v6H7zM9 4v2h4V4z',
  // hełm
  'M2 16C2 1 22 1 22 16h1.500v4H.5v-4z',
  // piorun
  'M14 1L4 13h6l-3 10 13-14h-7z',
  // serce
  'M12 22C1 14 1 7 4 4c3-3 7-1 8 3 1-4 5-6 8-3 3 3 3 10-8 18z',
  // księżyc
  'M17 2A11 11 0 1 0 22 17 11 11 0 0 1 17 2z',
  // oko
  'M0 12c5-10 19-10 24 0-5 10-19 10-24 0zM12 7a5 5 0 1 0 .1 0zM12 10a2 2 0 1 1-.1 0z',
  // gwiazda
  'M12 1l3.200 7.400 8 .7-6.100 5.300 1.900 7.900L12 18l-7 4.300 1.900-7.900L.8 9.100l8-.7z',
  // klucz
  'M7 5a7 7 0 1 0 6.700 9H16v3h3v-3h4v-4H13.700A7 7 0 0 0 7 5zM7 9.500a2.500 2.500 0 1 1-.1 0z',
  // klepsydra
  'M4 1h16v3l-6 8 6 8v3H4v-3l6-8-6-8zM8 5l4 5 4-5z',
];

/** Naklejki na obudowie: czaszka, kotwica, słońce i grzyb. */
const STICKERS = [
  'M12 2C6 2 3 6 3 11c0 3 1 4 3 5v5h12v-5c2-1 3-2 3-5 0-5-3-9-9-9zM8 9a2.300 2.300 0 1 0 .1 0zM16 9a2.300 2.300 0 1 0 .1 0zM12 14l1.300 2.500h-2.600zM9.500 18v3h1v-3zM13.500 18v3h1v-3z',
  'M12 1a3.500 3.500 0 0 0-1.500 6.700V9H6v3h4.500v8C7 19.500 5 17 4.500 14.500L1 16c2 5 6 7 11 7s9-2 11-7l-3.500-1.500C19 17 17 19.500 13.500 20v-8H18V9h-4.500V7.700A3.500 3.500 0 0 0 12 1zM12 3.300a1.200 1.200 0 1 0 .1 0z',
  'M12 6.500a5.500 5.500 0 1 0 .1 0zM11 0h2l.5 5h-3zM11 24h2l.5-5h-3zM0 11v2l5 .5v-3zM24 11v2l-5 .5v-3zM2.800 4.200l1.400-1.400L8 6 6 8zM21.200 19.800l-1.400 1.400L16 18l2-2zM2.800 19.800l1.400 1.400L8 18l-2-2zM21.200 4.200l-1.400-1.400L16 6l2 2z',
  'M1.500 13C1.500 0 22.500 0 22.500 13zM9 14.500h6l1.500 8.500h-9zM7 6.500a2 2 0 1 0 .1 0zM14 4a1.800 1.800 0 1 0 .1 0zM18 8a1.600 1.600 0 1 0 .1 0z',
];

const svg = (d: string, name: string) => `<svg class="${name}" viewBox="0 0 24 24"><path fill-rule="evenodd" fill="currentColor" d="${d}"/></svg>`;
export const signSvg = (sign: number): string => svg(SIGNS[sign]!, 'sign');
export const stickerSvg = (sticker: number): string => svg(STICKERS[sticker]!, 'sticker');

/** Rysuje znak na płótnie, środkiem w tym miejscu. */
export function drawSign(ctx: CanvasRenderingContext2D, list: 'sign' | 'sticker', which: number, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  ctx.fill(new Path2D((list === 'sign' ? SIGNS : STICKERS)[which]!), 'evenodd');
  ctx.restore();
}

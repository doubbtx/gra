import { photoOf } from '../../game/photos.ts';
import { isTouch } from '../../ui/device.ts';
import { PADS } from '../../ui/pads.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { PITCH, TEXTS } from '../data/texts.ts';

/** Zdjęcie minigry z dokładnymi zasadami na odwrocie. Bez numeru to pusta ramka na losowanie. */
export const printHtml = (caption: string, how: string, game = -1): string =>
  `<div class="print"><figure class="front"><img alt="" width="728" height="452"${game < 0 ? '' : ` src="${photoOf(MINIGAMES[game]!.key)}"`}><figcaption>${caption}</figcaption></figure><div class="reverse" aria-hidden="true"><h2>${TEXTS.exact}</h2><p>${how}</p></div><button type="button" class="link-like" data-act="exact" aria-pressed="false"${game < 0 ? ' hidden' : ''}>${TEXTS.exact}</button></div>`;

/** Jedno zdanie o minigrze i jej klawisze. */
export function restHtml(game: number): string {
  const { key, controls: keys } = MINIGAMES[game]!;
  const controls = isTouch ? PADS[key].how : keys;
  return `<p>${PITCH[key]}</p>
      <ul class="controls${controls.length > 4 ? ' many' : ''}">${controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul>`;
}

/** Długie słowa w nazwie muszą się zmieścić obok zdjęcia. */
export const titleSize = (name: string): string => `${Math.min(104, 830 / Math.max(...name.split(' ').map((word) => word.length)))}px`;

/** Odwraca zdjęcie na drugą stronę i z powrotem. */
export function turnPrint(root: HTMLElement): void {
  const print = root.querySelector<HTMLElement>('.print');
  const button = print?.querySelector<HTMLElement>('button[data-act=exact]');
  if (!print || !button) return;
  const turned = print.classList.toggle('turned');
  print.querySelector('.reverse')!.setAttribute('aria-hidden', String(!turned));
  button.setAttribute('aria-pressed', String(turned));
  button.textContent = turned ? TEXTS.turnBack : TEXTS.exact;
}

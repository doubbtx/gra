import { GENERALS } from '../data/generals.ts';
import { plain } from './plain.ts';

/** Kratka gracza na górnym pasku: czapka, nick i punkty na tle jego koloru. `kind` to dodatkowe klasy, a `more` to, co minigra dokłada. */
export function chip(general: number, hat: string, points: string | number, me: boolean, kind = '', more = ''): string {
  const { name, uniform } = GENERALS[general]!;
  const who = plain(name);
  const classes = [me ? 'me' : '', kind].filter(Boolean).join(' ');
  return `<li${classes ? ` class="${classes}"` : ''} style="--c:${uniform}" title="${who}"><img src="${hat}" alt="" width="44" height="33"><span>${who}</span><b>${points}</b>${more}</li>`;
}

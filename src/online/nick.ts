import { checkNick } from '../net/messages.ts';

const SAVED = 'gra-nick:1';

/** Nick z poprzedniego razu albo pusty napis. */
export function savedNick(): string {
  try {
    return checkNick(localStorage.getItem(SAVED)) ?? '';
  } catch {
    return '';
  }
}

export function saveNick(nick: string): void {
  try {
    localStorage.setItem(SAVED, nick);
  } catch {
    // Bez pamięci przeglądarki następnym razem trzeba go wpisać jeszcze raz.
  }
}

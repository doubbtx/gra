import { setOwn, type General } from '../../data/generals.ts';
import { checkOwn } from '../data/own.ts';

const SAVED = 'wlasny-general:1';

/** Wczytuje własnego generała. Trzeba to zrobić, zanim powstaną pierwsze bryły. Uszkodzony zapis gra pomija. */
export function loadOwn(): void {
  try {
    const raw = localStorage.getItem(SAVED);
    if (raw && raw.length < 2000) setOwn(checkOwn(JSON.parse(raw)));
  } catch {
    // Uszkodzony zapis albo brak pamięci przeglądarki: zostają generałowie z gry.
  }
}

/** Wpuszcza własnego generała do gry i zapisuje go. Fałsz, gdy przeglądarka go nie zapamięta. */
export function saveOwn(general: General): boolean {
  setOwn(general);
  try {
    localStorage.setItem(SAVED, JSON.stringify(general));
    return true;
  } catch {
    return false;
  }
}

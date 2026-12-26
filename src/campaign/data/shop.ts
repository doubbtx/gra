import type { MinigameKey } from './minigames.ts';

/** Sprzęt do każdej minigry: jedna rzecz, która trochę pomaga i trochę przeszkadza. Działa w jednej minigrze. */
export const GEAR: Readonly<Record<MinigameKey, { name: string; how: string }>> = {
  'one-bullet': { name: 'Drugi nabój', how: 'Zaczynasz z dwoma, a jeden wraca do Ciebie po odrodzeniu. Brzęczy, więc słychać, gdzie idziesz.' },
  'trap-run': { name: 'Buty bez dziur', how: 'Biegasz szybciej, ale dłużej hamujesz.' },
  swap: { name: 'Kastet', how: 'Co trzeci cios boli mocniej, ale bijesz wolniej. Zostaje z Tobą po zamianie ciał.' },
  loop: { name: 'Buty bez dziur', how: 'Biegasz szybciej, ale dłużej hamujesz.' },
  parade: { name: 'Zaświadczenie od lekarza', how: 'Pierwsze złe wskazanie uchodzi Ci na sucho.' },
  rally: { name: 'Blachy z czołgu', how: 'Pojazd wytrzymuje więcej uderzeń, ale wolniej się rozpędza.' },
};

export const SOUP = { name: 'Zepsuta grochówka', how: 'Wybierz rywala. Po starcie postoi 3 sekundy.' } as const;

/** Sklepy na mapie, w tej samej kolejności co `shops` w stanie. */
export const SHOP_NAMES: readonly string[] = ['Kantyna', 'Kiosk za płotem', 'Magazyn po godzinach'];

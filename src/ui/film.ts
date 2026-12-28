/**
 * Film do zdjęć z minigry. Gdy jest założony, co parę sekund zostaje na nim to, co widać w grze, bez napisów.
 * Ostatnie zdjęcie leży pod podium z wynikami, a potem spada na stół obok mapy.
 */
const EVERY = 2500;
const WIDTH = 960;

let loaded = false;
let at = 0;
let last: HTMLCanvasElement | null = null;

export function loadFilm(): void {
  loaded = true;
  at = 0;
  last = null;
}

/** Kończy robienie zdjęć i pokazuje ostatnie. Dalej można je zabrać na stół. */
export function lastPhoto(): HTMLCanvasElement | null {
  loaded = false;
  return last;
}

/** Oddaje ostatnie zdjęcie i kończy robienie następnych. Null, gdy nic nie zdążyło się narysować. */
export function takePhoto(): HTMLCanvasElement | null {
  loaded = false;
  const photo = last;
  last = null;
  return photo;
}

/** Wołać tuż przed rysowaniem. Zdjęcie robi się zaraz po nim, bo później karta graficzna już tego obrazu nie pamięta. */
export function expose(canvas: HTMLCanvasElement, now: number): void {
  if (!loaded || now - at < EVERY) return;
  at = now;
  queueMicrotask(() => {
    if (!loaded || canvas.width < 2) return;
    last ??= document.createElement('canvas');
    last.width = WIDTH;
    last.height = Math.round((WIDTH * canvas.height) / canvas.width);
    last.getContext('2d')!.drawImage(canvas, 0, 0, last.width, last.height);
  });
}

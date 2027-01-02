import type { MinigameKey } from '../campaign/data/minigames.ts';

// Tak jak nagrania: w `npm run dev` leżą w korzeniu, a na stronie obok niej.
const ROOT = import.meta.env?.DEV ? '/' : './';

/** Zdjęcie minigry na kartę i na przejście. Robi je scripts/photos.sh. */
export const photoOf = (key: MinigameKey): string => `${ROOT}photos/${key}.webp`;

/** Siedem sekund gry w pętli, bez dźwięku. Robi je scripts/films.sh. */
export const filmOf = (key: MinigameKey): string => `${ROOT}films/${key}.mp4`;

/** Puszcza film w miejscu zdjęcia. Ściąga się dopiero teraz i tylko ten jeden, a do tego czasu, i gdy się nie uda, zostaje zdjęcie. */
export function playFilm(photo: HTMLImageElement, key: MinigameKey): void {
  photo.parentElement!.querySelector('video')?.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const film = Object.assign(document.createElement('video'), { src: filmOf(key), muted: true, loop: true, playsInline: true });
  film.setAttribute('aria-hidden', 'true');
  film.addEventListener('playing', () => film.classList.add('on'), { once: true });
  film.addEventListener('error', () => film.remove());
  // Karta znika bez uprzedzenia, a film odczepiony od strony grałby dalej.
  film.addEventListener('timeupdate', () => film.isConnected || film.pause());
  photo.after(film);
  film.play().catch(() => {});
}

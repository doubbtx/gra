import type { MinigameKey } from '../campaign/data/minigames.ts';

// Tak jak nagrania: w `npm run dev` leżą w korzeniu, a na stronie obok niej.
const FOLDER = import.meta.env?.DEV ? '/photos/' : './photos/';

/** Zdjęcie minigry na kartę i na przejście. Robi je scripts/photos.sh. */
export const photoOf = (key: MinigameKey): string => `${FOLDER}${key}.webp`;

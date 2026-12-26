import spis from './clips.json' with { type: 'json' };

/**
 * Nagrane głosy. Spis robi scripts/voices, ręcznie się go nie zmienia.
 * Klucz to nazwisko generała, a przy każdej kwestii jest jej miejsce w pliku: początek i długość w bajtach.
 */
export type VoiceClips = { file: string; lines: Record<string, readonly [number, number]> };
export const VOICE_CLIPS = spis as unknown as Record<string, VoiceClips | undefined>;

/** Trąba krzyczy wielkimi literami, a nagranie jest jedno. */
export const clipKey = (line: string): string => line.toLowerCase();

/** Kwestie, które dany generał ma nagrane. Kto nie ma jeszcze głosu, może mówić wszystko. */
export function spoken(general: string, lines: readonly string[]): readonly string[] {
  const voice = VOICE_CLIPS[general];
  return voice ? lines.filter((line) => clipKey(line) in voice.lines) : lines;
}

/** Nagrania mają stałe 56 kb/s, więc z długości w bajtach wiadomo, ile trwają. */
const BYTES_PER_MS = 7;

/** Ile milisekund ma wisieć dymek: tyle, ile trzeba na przeczytanie, ale nie krócej, niż generał mówi. */
export function bubbleTime(general: string, line: string, reading: number): number {
  const clip = VOICE_CLIPS[general]?.lines[clipKey(line)];
  return clip ? Math.max(reading, clip[1] / BYTES_PER_MS + 200) : reading;
}

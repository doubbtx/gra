import spis from './clips.json' with { type: 'json' };

/**
 * Nagrane głosy. Spis robi scripts/pack-voices.ts, ręcznie się go nie zmienia.
 * Klucz to nazwisko generała, a przy każdej kwestii jest jej miejsce w pliku: początek i długość w bajtach.
 */
export type VoiceClips = { file: string; lines: Record<string, readonly [number, number]> };
export const VOICE_CLIPS = spis as unknown as Record<string, VoiceClips | undefined>;

/** Trąba krzyczy wielkimi literami, a nagranie jest jedno. */
export const clipKey = (line: string): string => line.toLowerCase();

/**
 * Kwestie nagrane danym głosem. `general` to wynik `voiceOf`, bo własny generał gracza głos tylko pożycza.
 * Gdy nie ma żadnej z nich, zostają wszystkie, a zamiast głosu słychać mamrotanie.
 */
export function spoken(general: string, lines: readonly string[]): readonly string[] {
  const voice = VOICE_CLIPS[general];
  const recorded = voice ? lines.filter((line) => clipKey(line) in voice.lines) : [];
  return recorded.length ? recorded : lines;
}

/** Nagrania mają stałe 56 kb/s, więc z długości w bajtach wiadomo, ile trwają. */
const BYTES_PER_MS = 7;

/** Ile milisekund ma wisieć dymek: tyle, ile trzeba na przeczytanie, ale nie krócej, niż generał mówi. */
export function bubbleTime(general: string, line: string, reading: number): number {
  const clip = VOICE_CLIPS[general]?.lines[clipKey(line)];
  return clip ? Math.max(reading, clip[1] / BYTES_PER_MS + 200) : reading;
}

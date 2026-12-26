import spis from './clips.json' with { type: 'json' };

/**
 * Nagrane głosy. Spis robi scripts/pack-voices.ts, ręcznie się go nie zmienia.
 * Klucz to nazwisko generała albo imię narratorki, a przy każdej kwestii jest jej miejsce w pliku: początek i długość w bajtach.
 */
export type VoiceClips = { file: string; lines: Record<string, readonly [number, number]> };
export const VOICE_CLIPS = spis as unknown as Record<string, VoiceClips | undefined>;

/** Klucz kwestii w spisie. */
export const clipKey = (line: string): string => line.toLowerCase();

/** Kwestie nagrane danym głosem. `name` to wynik `voiceOf`, bo własny generał gracza głos tylko pożycza. Bez nagrania się milczy. */
export function recorded(name: string, lines: readonly string[]): readonly string[] {
  const voice = VOICE_CLIPS[name];
  return voice ? lines.filter((line) => clipKey(line) in voice.lines) : [];
}

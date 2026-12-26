import { clipKey, VOICE_CLIPS } from '../data/clips.ts';
import { GENERALS } from '../data/generals.ts';

const FOLDER = import.meta.env.DEV ? '/voices/' : './voices/';

/**
 * Nagrane głosy generałów. Plik generała to sklejone nagrania MP3. Pobieramy go raz, a kwestię dekodujemy dopiero wtedy,
 * gdy ktoś ją mówi, bo wszystkie naraz zajęłyby w pamięci prawie 100 MB.
 */
export class Speech {
  private readonly files = new Map<number, ArrayBuffer | null>();
  private readonly ready = new Map<string, AudioBuffer>();

  load(cast: readonly number[]): void {
    for (const general of cast) {
      const voice = VOICE_CLIPS[GENERALS[general]!.name];
      if (!voice || this.files.has(general)) continue;
      this.files.set(general, null);
      fetch(FOLDER + voice.file)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => this.files.set(general, data))
        // Bez pliku gra działa dalej, tylko generałowie mamroczą. Przy następnej partii spróbujemy jeszcze raz.
        .catch(() => this.files.delete(general));
    }
  }

  /** Null, gdy nie ma takiego nagrania albo jeszcze się pobiera. */
  find(text: string, general: number, context: BaseAudioContext): Promise<AudioBuffer | null> | null {
    const at = VOICE_CLIPS[GENERALS[general]!.name]?.lines[clipKey(text)];
    const file = this.files.get(general);
    if (!at || !file) return null;
    const id = `${general}:${at[0]}`;
    const known = this.ready.get(id);
    if (known) return Promise.resolve(known);
    return context.decodeAudioData(file.slice(at[0], at[0] + at[1])).then(
      (buffer) => {
        this.ready.set(id, buffer);
        return buffer;
      },
      () => null,
    );
  }
}

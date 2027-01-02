import { clipKey, VOICE_CLIPS } from '../data/clips.ts';

const FOLDER = import.meta.env?.DEV ? '/voices/' : './voices/';

/**
 * Nagrane głosy. Każdy ma jeden plik, czyli sklejone nagrania MP3. Pobieramy go raz, a kwestię dekodujemy dopiero wtedy,
 * gdy ktoś ją mówi, bo wszystkie naraz zajęłyby w pamięci prawie 100 MB.
 */
export class Speech {
  /** Osobne nagrania, na przykład słowa do Dyktanda. Klucz to ścieżka pliku. */
  private readonly single = new Map<string, AudioBuffer | null>();

  /** Pobiera i od razu dekoduje osobne pliki. Zapomina te, które nie są już potrzebne. */
  fetch(paths: readonly string[], context: BaseAudioContext): void {
    for (const path of this.single.keys()) if (!paths.includes(path)) this.single.delete(path);
    for (const path of paths) {
      if (this.single.has(path)) continue;
      this.single.set(path, null);
      fetch((import.meta.env?.DEV ? '/' : './') + path)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => this.single.set(path, buffer))
        .catch(() => this.single.delete(path));
    }
  }

  /** Null, gdy pliku nie ma albo jeszcze się pobiera. */
  one(path: string): AudioBuffer | null {
    return this.single.get(path) ?? null;
  }

  /** Klucz to nazwisko z `voiceOf` albo imię narratorki. */
  private readonly files = new Map<string, ArrayBuffer | null>();
  private readonly ready = new Map<string, AudioBuffer>();

  load(names: readonly string[]): void {
    for (const name of names) {
      const voice = VOICE_CLIPS[name];
      if (!voice || this.files.has(name)) continue;
      this.files.set(name, null);
      fetch(FOLDER + voice.file)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => this.files.set(name, data))
        // Bez pliku gra działa dalej, tylko bez głosów. Przy następnej partii spróbujemy jeszcze raz.
        .catch(() => this.files.delete(name));
    }
  }

  has(name: string): boolean {
    return Boolean(this.files.get(name));
  }

  /** Null, gdy nie ma takiego nagrania albo jeszcze się pobiera. */
  find(text: string, name: string, context: BaseAudioContext): Promise<AudioBuffer | null> | null {
    const at = VOICE_CLIPS[name]?.lines[clipKey(text)];
    const file = this.files.get(name);
    if (!at || !file) return null;
    const id = `${name}:${at[0]}`;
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

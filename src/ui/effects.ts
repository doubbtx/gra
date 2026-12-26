import index from './effects.json' with { type: 'json' };

/** Nagrane odgłosy i tła. Spis i pliki robi scripts/pack-effects.ts, ręcznie się ich nie zmienia. */
export type Effect = keyof typeof index.sounds;
export type Scene = keyof typeof index.loops;

const FOLDER = import.meta.env.DEV ? '/sounds/' : './sounds/';
const SOUNDS = index.sounds as unknown as Record<Effect, readonly (readonly [start: number, length: number])[]>;
const FADE = 1.2;

/** Wszystkie odgłosy są w jednym nagraniu, dekodowanym raz. Dzięki temu uderzenie słychać bez opóźnienia. */
export class Effects {
  private buffer: AudioBuffer | null = null;
  private asked = false;
  private readonly last = new Map<Effect, number>();
  private readonly scenes = new Map<Scene, Promise<AudioBuffer | null>>();
  private scene: Scene | null = null;
  private playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  private fetch(file: string, context: BaseAudioContext): Promise<AudioBuffer> {
    return fetch(FOLDER + file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => context.decodeAudioData(data));
  }

  load(context: BaseAudioContext): void {
    if (this.asked) return;
    this.asked = true;
    this.fetch(index.file, context).then(
      (buffer) => (this.buffer = buffer),
      // Bez pliku zostają dźwięki z syntezatora. Przy następnej partii spróbujemy jeszcze raz.
      () => (this.asked = false),
    );
  }

  /** Miejsce jednej z wersji odgłosu, innej niż poprzednio. Null, gdy nagrania się jeszcze pobierają. */
  pick(name: Effect): { buffer: AudioBuffer; start: number; length: number } | null {
    if (!this.buffer) return null;
    const takes = SOUNDS[name];
    let i = Math.floor(Math.random() * takes.length);
    if (i === this.last.get(name)) i = (i + 1) % takes.length;
    this.last.set(name, i);
    const [start, length] = takes[i]!;
    return { buffer: this.buffer, start, length };
  }

  /** Zmienia tło. Stare cichnie, nowe narasta. */
  setScene(scene: Scene | null, context: AudioContext, output: AudioNode, volume: number): void {
    if (scene === this.scene) return;
    this.scene = scene;
    const now = context.currentTime;
    if (this.playing) {
      const { source, gain } = this.playing;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, FADE / 4);
      source.stop(now + FADE);
      this.playing = null;
    }
    if (!scene) return;
    // W pamięci zostaje tylko tło, które gra. Każde zajmuje kilkanaście megabajtów.
    for (const old of this.scenes.keys()) if (old !== scene) this.scenes.delete(old);
    let ready = this.scenes.get(scene);
    if (!ready) this.scenes.set(scene, (ready = this.fetch(index.loops[scene], context).catch(() => null)));
    void ready.then((buffer) => {
      if (!buffer || this.scene !== scene || this.playing) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(volume, context.currentTime + FADE);
      source.connect(gain).connect(output);
      source.start();
      this.playing = { source, gain };
    });
  }
}

import index from './effects.json' with { type: 'json' };

/** Nagrane odgłosy i tła. Spis i pliki robi scripts/pack-effects.ts, ręcznie się ich nie zmienia. */
export type Effect = keyof typeof index.sounds;
/** Równy dźwięk bez końca: silnik, pisk opon. */
export type Hum = keyof typeof index.hums;
export type Scene = keyof typeof index.loops;
export type Music = keyof typeof index.music;

const FOLDER = import.meta.env?.DEV ? '/sounds/' : './sounds/';
const SOUNDS = index.sounds as unknown as Record<Effect, readonly (readonly [start: number, length: number])[]>;
const HUMS = index.hums as unknown as Record<Hum, readonly [start: number, length: number]>;
const FADE = 1.2;

const fetchSound = (file: string, context: BaseAudioContext): Promise<AudioBuffer> =>
  fetch(FOLDER + file)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => context.decodeAudioData(data));

/** Jedno długie nagranie naraz: tło albo muzyka. Przy zmianie stare cichnie, a nowe narasta. */
class Track {
  private file: string | null = null;
  /** W pamięci zostaje tylko to, co gra. Każde nagranie zajmuje kilkanaście megabajtów. */
  private ready: Promise<AudioBuffer | null> | null = null;
  private playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  set(file: string | null, context: AudioContext, output: AudioNode, volume: number, loop = true): void {
    if (file === this.file) return;
    this.file = file;
    const now = context.currentTime;
    if (this.playing) {
      const { source, gain } = this.playing;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, FADE / 4);
      source.stop(now + FADE);
      this.playing = null;
    }
    if (!file) return;
    const ready = (this.ready = fetchSound(file, context).catch(() => null));
    void ready.then((buffer) => {
      if (!buffer || this.ready !== ready || this.file !== file) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = loop;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(volume, context.currentTime + (loop ? FADE : 0.05));
      source.connect(gain).connect(output);
      source.start();
      this.playing = { source, gain };
    });
  }
}

/** Wszystkie odgłosy są w jednym nagraniu, dekodowanym raz. Dzięki temu uderzenie słychać bez opóźnienia. */
export class Effects {
  private buffer: AudioBuffer | null = null;
  private asked = false;
  private deal: AudioBuffer | null = null;
  private loadingDeal = false;
  private readonly last = new Map<Effect, number>();
  private readonly scene = new Track();
  private readonly music = new Track();

  load(context: BaseAudioContext): void {
    if (this.asked) return;
    this.asked = true;
    fetchSound(index.file, context).then(
      (buffer) => (this.buffer = buffer),
      // Bez pliku zostają dźwięki z syntezatora. Przy następnej partii spróbujemy jeszcze raz.
      () => (this.asked = false),
    );
  }

  /** Miejsce jednej z wersji odgłosu, innej niż poprzednio. Null, gdy nagrania się jeszcze pobierają. */
  pick(name: Effect, context: BaseAudioContext): { buffer: AudioBuffer; start: number; length: number } | null {
    if (!this.buffer) {
      // W kampanii paczka jest już gotowa. Przy starcie ze strony Kłamcy pobieramy tylko pierwsze rozdanie na czas animacji.
      if (name !== 'card_deal') return null;
      if (this.deal) return { buffer: this.deal, start: 0, length: this.deal.duration };
      if (!this.loadingDeal) {
        this.loadingDeal = true;
        fetchSound(index.deal, context).then((clip) => (this.deal = clip), () => {});
      }
      return null;
    }
    const takes = SOUNDS[name];
    let i = Math.floor(Math.random() * takes.length);
    if (i === this.last.get(name)) i = (i + 1) % takes.length;
    this.last.set(name, i);
    const [start, length] = takes[i]!;
    return { buffer: this.buffer, start, length };
  }

  /** Miejsce pętli w nagraniu. Null, gdy nagrania się jeszcze pobierają. */
  hum(name: Hum): { buffer: AudioBuffer; start: number; length: number } | null {
    const [start, length] = HUMS[name];
    return this.buffer && { buffer: this.buffer, start, length };
  }

  setScene(scene: Scene | null, context: AudioContext, output: AudioNode, volume: number): void {
    this.scene.set(scene && index.loops[scene], context, output, volume);
  }

  /** Utwór bez pętli gra raz, na przykład marsz na koniec wojny. */
  setMusic(music: Music | null, context: AudioContext, output: AudioNode, volume: number, loop: boolean): void {
    this.music.set(music && index.music[music], context, output, volume, loop);
  }
}

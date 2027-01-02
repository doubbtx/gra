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
const PACKS = index.packs as Record<string, { file: string; names: string[] }>;
const COMMON = 'common';
/** W której paczce leży odgłos. To, czego używa tylko jedna minigra, pobiera się dopiero przy wejściu do niej. */
const HOME = new Map(Object.entries(PACKS).flatMap(([pack, { names }]) => names.map((name) => [name, pack] as const)));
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

/**
 * Odgłosy leżą w paczkach, każda dekodowana raz. Dzięki temu uderzenie słychać bez opóźnienia.
 * W pamięci są najwyżej trzy: wspólna, tej minigry i poprzedniej.
 */
export class Effects {
  private readonly packs = new Map<string, AudioBuffer | 'loading'>();
  private deal: AudioBuffer | null = null;
  private loadingDeal = false;
  private readonly last = new Map<Effect, number>();
  private readonly scene = new Track();
  private readonly music = new Track();
  /** Który raz gra dany utwór, bo niektóre mają kilka wersji. */
  private readonly turns = new Map<Music, number>();
  private tune: Music | null = null;

  /** Pobiera paczkę, jeśli jej jeszcze nie ma. Starsze paczki minigier wtedy znikają. */
  load(context: BaseAudioContext, pack: string = COMMON): void {
    if (!(pack in PACKS)) return;
    const ready = this.packs.get(pack);
    if (ready) {
      // Ostatnio używana idzie na koniec kolejki do wyrzucenia.
      this.packs.delete(pack);
      this.packs.set(pack, ready);
      return;
    }
    this.packs.set(pack, 'loading');
    const old = [...this.packs.keys()].filter((key) => key !== COMMON);
    for (const key of old.slice(0, -2)) this.packs.delete(key);
    fetchSound(PACKS[pack]!.file, context).then(
      (buffer) => this.packs.has(pack) && this.packs.set(pack, buffer),
      // Bez pliku zostają dźwięki z syntezatora. Przy następnym odgłosie spróbujemy jeszcze raz.
      () => this.packs.delete(pack),
    );
  }

  /** Nagranie, w którym leży odgłos. Null, gdy dopiero się pobiera. */
  private find(name: string, context: BaseAudioContext): AudioBuffer | null {
    const pack = HOME.get(name) ?? COMMON;
    const ready = this.packs.get(pack);
    if (ready instanceof AudioBuffer) return ready;
    if (!ready) this.load(context, pack);
    return null;
  }

  /** Miejsce jednej z wersji odgłosu, innej niż poprzednio. Null, gdy nagrania się jeszcze pobierają. */
  pick(name: Effect, context: BaseAudioContext): { buffer: AudioBuffer; start: number; length: number } | null {
    const buffer = this.find(name, context);
    if (!buffer) {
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
    return { buffer, start, length };
  }

  /** Miejsce pętli w nagraniu. Null, gdy nagrania się jeszcze pobierają. */
  hum(name: Hum, context: BaseAudioContext): { buffer: AudioBuffer; start: number; length: number } | null {
    const [start, length] = HUMS[name];
    const buffer = this.find(name, context);
    return buffer && { buffer, start, length };
  }

  setScene(scene: Scene | null, context: AudioContext, output: AudioNode, volume: number): void {
    this.scene.set(scene && index.loops[scene], context, output, volume);
  }

  /** Utwór bez pętli gra raz, na przykład marsz na koniec wojny. Gdy ma kilka wersji, za każdym włączeniem jest następna. */
  setMusic(music: Music | null, context: AudioContext, output: AudioNode, volume: number, loop: boolean): void {
    if (music === this.tune && music) return;
    this.tune = music;
    if (!music) return this.music.set(null, context, output, volume, loop);
    const takes = index.music[music] as string[];
    const turn = this.turns.get(music) ?? Math.floor(Math.random() * takes.length);
    this.turns.set(music, turn + 1);
    this.music.set(takes[turn % takes.length]!, context, output, volume, loop);
  }
}

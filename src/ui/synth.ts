import { GENERALS, voiceOf } from '../data/generals.ts';
import { Effects, type Effect, type Scene } from './effects.ts';
import { Speech } from './speech.ts';

type Tone = { from: number; to?: number; time: number; type?: OscillatorType; volume?: number; delay?: number; pan?: number; wet?: number };
/** Skąd i jak słychać nagrany odgłos. `rate` powyżej 1 to szybciej i wyżej. */
type Placed = { pan?: number; delay?: number; wet?: number; rate?: number };
type Noise = {
  time: number;
  volume: number;
  /** Od jakiej do jakiej częstotliwości przesuwa się filtr. */
  from: number;
  to?: number;
  filter?: BiquadFilterType;
  /** Im wyższe, tym węższy i bardziej gwiżdżący szum. */
  sharp?: number;
  delay?: number;
  attack?: number;
  pan?: number;
  wet?: number;
};

/** Ile cudzych głosów naraz da się jeszcze zrozumieć. */
const MAX_VOICES = 2;
const SAVE_KEY = 'gra-dzwiek:1';
const LOUDNESS = 1.35;
/** Tło ma być ledwo słyszalne. */
const SCENE_VOLUME = 0.42;

/** Jedna karta dźwiękowa, jedne nagrania i jedno wyciszenie na całą grę, choć każda część ma własny `Synth`. */
const shared = { context: null as AudioContext | null, master: null as GainNode | null, echo: null as GainNode | null, noise: null as AudioBuffer | null, talking: 0, muted: wasMuted() };
const speech = new Speech();
const effects = new Effects();
/** Co kto teraz mówi. Kto zaczyna nową kwestię, urywa poprzednią. */
const speaking = new Map<number, AudioBufferSourceNode>();

function wasMuted(): boolean {
  try {
    return localStorage.getItem(SAVE_KEY) === 'off';
  } catch {
    return false;
  }
}

/**
 * Wspólny instrument wszystkich minigier. Głosy i większość odgłosów są nagrane.
 * Reszta powstaje w przeglądarce, tak samo jak zastępstwo za nagranie, które jeszcze się nie pobrało.
 * Wszystko przechodzi przez pogłos i ogranicznik, więc kilka strzałów naraz nie trzeszczy.
 */
export class Synth {
  /** Tło miejsca, w którym toczy się ta część gry. `undefined` zostawia to, co już gra. */
  protected readonly scene: Scene | null | undefined = undefined;
  /** Po czym się tu chodzi. */
  protected readonly ground: 'step_yard' | 'step_snow' | 'step_parquet' = 'step_yard';

  get muted(): boolean {
    return shared.muted;
  }

  /** Wyciszenie obowiązuje w całej grze i przeglądarka je pamięta. */
  set muted(value: boolean) {
    shared.muted = value;
    // Milknie także to, co już gra, na przykład rozpoczęta kwestia.
    if (shared.master) shared.master.gain.value = value ? 0 : LOUDNESS;
    try {
      localStorage.setItem(SAVE_KEY, value ? 'off' : 'on');
    } catch {
      // Bez pamięci przeglądarki wyciszenie działa do zamknięcia karty.
    }
  }

  /** Przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu. `cast` to generałowie, których głosy będą potrzebne. */
  unlock(cast: readonly number[] = []): void {
    try {
      if (!shared.context) this.build(new AudioContext());
      void shared.context!.resume();
      speech.load(cast);
      effects.load(shared.context!);
      this.settle();
    } catch {
      shared.context = null;
    }
  }

  /** Włącza tło tej części gry. Do wywołania też po powrocie z innej. */
  settle(): void {
    if (this.scene !== undefined && shared.context && shared.master) effects.setScene(this.scene, shared.context, shared.master, SCENE_VOLUME);
  }

  private build(context: AudioContext): void {
    shared.context = context;
    // W zwiniętej karcie nikt niczego nie słucha.
    document.addEventListener('visibilitychange', () => void (document.hidden ? context.suspend() : context.resume()));
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.16;
    limiter.connect(context.destination);
    shared.master = context.createGain();
    shared.master.gain.value = shared.muted ? 0 : LOUDNESS;
    shared.master.connect(limiter);

    shared.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = shared.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Pogłos placu: kilka wyraźnych odbić od koszar i murów, a potem gasnący szum.
    const long = 1.3;
    const room = context.createBuffer(2, context.sampleRate * long, context.sampleRate);
    for (let ear = 0; ear < 2; ear++) {
      const tail = room.getChannelData(ear);
      let soft = 0;
      for (let i = 0; i < tail.length; i++) {
        const t = i / context.sampleRate;
        // Im później, tym mniej wysokich tonów, jak w prawdziwym powietrzu.
        soft += (Math.random() * 2 - 1 - soft) * (0.75 * Math.exp(-t * 3) + 0.06);
        tail[i] = soft * Math.exp(-t * 5.5) * Math.min(1, t * 60);
      }
      for (const [at, level] of [[0.031, 0.5], [0.067, 0.42], [0.118, 0.34], [0.19, 0.22]] as const) {
        tail[Math.floor((at + ear * 0.006) * context.sampleRate)]! += level;
      }
    }
    const reverb = context.createConvolver();
    reverb.buffer = room;
    shared.echo = context.createGain();
    shared.echo.gain.value = 1.5;
    shared.echo.connect(reverb).connect(shared.master);
  }

  private get ready(): boolean {
    return !shared.muted && shared.context !== null && shared.master !== null;
  }

  /** Z której strony słychać: -1 lewe ucho, 1 prawe. `wet` to ile idzie w pogłos. */
  private output(pan: number, wet: number): AudioNode {
    const panner = shared.context!.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    panner.connect(shared.master!);
    if (wet > 0) {
      const send = shared.context!.createGain();
      send.gain.value = wet;
      panner.connect(send).connect(shared.echo!);
    }
    return panner;
  }

  /** Nagrany odgłos, za każdym razem w innej wersji. False, gdy jeszcze go nie ma: wtedy trzeba zagrać zastępstwo. */
  effect(name: Effect, volume = 1, { pan = 0, delay = 0, wet = 0.08, rate = 1 }: Placed = {}): boolean {
    if (!this.ready) return true;
    const take = effects.pick(name);
    if (!take) return false;
    const context = shared.context!;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = take.buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(this.output(pan, wet));
    source.start(context.currentTime + delay, take.start, take.length);
    return true;
  }

  tone({ from, to = from, time, type = 'triangle', volume = 0.5, delay = 0, pan = 0, wet = 0.12 }: Tone): void {
    if (!this.ready) return;
    const start = shared.context!.currentTime + delay;
    const osc = shared.context!.createOscillator();
    const gain = shared.context!.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, start + time);
    osc.connect(gain).connect(this.output(pan, wet));
    osc.start(start);
    osc.stop(start + time + 0.01);
  }

  hiss({ time, volume, from, to = from, filter: type = 'lowpass', sharp = 0.7, delay = 0, attack = 0.001, pan = 0, wet = 0.12 }: Noise): void {
    if (!this.ready) return;
    const start = shared.context!.currentTime + delay;
    const source = shared.context!.createBufferSource();
    const filter = shared.context!.createBiquadFilter();
    const gain = shared.context!.createGain();
    source.buffer = shared.noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = sharp;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + time);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, start + Math.max(attack + 0.01, time));
    source.connect(filter).connect(gain).connect(this.output(pan, wet));
    // Za każdym razem inny kawałek szumu, żeby dwa takie same dźwięki pod rząd nie brzmiały jak z maszyny.
    source.start(start, Math.random() * 0.9);
    source.stop(start + time + 0.02);
  }

  /** Szum: uderzenie, śnieg. Im niższy `cutoff`, tym bardziej głuchy. */
  burst(time: number, volume: number, cutoff: number, pan = 0): void {
    this.hiss({ time, volume, from: cutoff, pan });
  }

  /** Wystrzał z garłacza. `near` od 0 do 1: z daleka zostaje głuche dudnienie i echo. */
  gunshot(volume: number, near: number, pan = 0): void {
    if (this.effect(near > 0.45 ? 'shot' : 'shot_far', volume * 1.2, { pan, wet: 0.4 - 0.2 * near })) return;
    this.hiss({ time: 0.03, volume: volume * near * 0.55, from: 1700, filter: 'highpass', pan, wet: 0.5 });
    this.hiss({ time: 0.3, volume, from: 900 + 4600 * near, to: 180, pan, wet: 0.7 });
    this.tone({ from: 165, to: 38, time: 0.24, type: 'sine', volume: volume * 0.95, pan, wet: 0.3 });
    this.hiss({ time: 0.45, volume: volume * 0.16, from: 850, to: 160, delay: 0.17, attack: 0.03, pan: -pan * 0.6, wet: 0.5 });
  }

  /** Rykoszet: brzęk i oddalający się gwizd. */
  ricochet(volume: number, pan = 0): void {
    if (this.effect('ricochet', volume * 1.2, { pan, wet: 0.25 })) return;
    const pitch = 0.85 + Math.random() * 0.4;
    this.hiss({ time: 0.03, volume: volume * 0.8, from: 3000, filter: 'highpass', pan });
    this.tone({ from: 2700 * pitch, to: 1100 * pitch, time: 0.34, type: 'sine', volume: volume * 0.36, pan, wet: 0.45 });
    this.hiss({ time: 0.3, volume: volume * 0.5, from: 3600 * pitch, to: 1400 * pitch, filter: 'bandpass', sharp: 9, pan, wet: 0.4 });
  }

  /** Ciało o ciało albo o ziemię. */
  thud(volume: number, pan = 0): void {
    if (!this.effect('body_thud', volume * 1.3, { pan })) this.clunk(volume, pan);
  }

  /** Głuche łupnięcie bez munduru: karoseria, skrzynia. */
  clunk(volume: number, pan = 0): void {
    this.hiss({ time: 0.11, volume, from: 620, to: 160, pan });
    this.tone({ from: 120, to: 44, time: 0.16, type: 'sine', volume: volume * 0.9, pan });
  }

  /** Hełm albo garnek na głowie: krótki, tępy brzdęk. */
  bonk(volume: number, pan = 0): void {
    if (this.effect('helmet_bonk', volume, { pan })) return;
    for (const [from, level] of [[523, 1], [811, 0.6], [1370, 0.3]] as const) this.tone({ from, to: from * 0.97, time: 0.16, type: 'sine', volume: volume * level * 0.5, pan, wet: 0.2 });
    this.hiss({ time: 0.02, volume: volume * 0.5, from: 2400, filter: 'bandpass', sharp: 2, pan });
  }

  step(volume: number, pan = 0): void {
    if (this.effect(this.ground, volume * 1.7, { pan, wet: 0.03, rate: 0.94 + Math.random() * 0.12 })) return;
    this.tone({ from: 95 + Math.random() * 25, to: 55, time: 0.07, type: 'sine', volume: volume * 0.8, pan, wet: 0 });
    this.hiss({ time: 0.08, volume: volume * 1.6, from: 420 + Math.random() * 200, to: 180, pan, wet: 0.05 });
    this.hiss({ time: 0.05, volume: volume * 0.3, from: 1500, filter: 'bandpass', sharp: 0.8, delay: 0.018, attack: 0.008, pan, wet: 0 });
  }

  whoosh(volume: number, pan = 0): void {
    if (this.effect(volume > 0.55 ? 'whoosh_heavy' : 'whoosh_light', volume, { pan })) return;
    this.hiss({ time: 0.32, volume, from: 380, to: 1500, filter: 'bandpass', sharp: 1.4, attack: 0.09, pan });
  }

  /**
   * Generał mówi kwestię swoim nagranym głosem. Czego nie nagraliśmy, to mamrocze pod wąsem.
   * Swój głos (`own`) słychać zawsze, a z cudzych najwyżej dwa naraz.
   */
  say(text: string, general: number, volume: number, pan = 0, own = false): void {
    if (!this.ready || (!own && shared.talking >= MAX_VOICES)) return;
    const context = shared.context!;
    const clip = speech.find(text, general, context);
    // Własny generał mamrocze tak jak ten, czyj głos pożycza.
    const voice = voiceOf(GENERALS[general]!);
    if (!clip) return this.mumble(text, GENERALS.findIndex((g) => g.name === voice), volume, pan);
    shared.talking++;
    void clip.then((buffer) => {
      if (!buffer || !this.ready) return shared.talking--;
      const source = context.createBufferSource();
      const distance = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      // Z daleka głos traci wysokie tony i ginie w pogłosie.
      const near = own ? 1 : Math.min(1, volume / 0.65);
      distance.type = 'lowpass';
      distance.frequency.value = 1400 + 14000 * near * near;
      gain.gain.value = volume * 0.95;
      source.connect(distance).connect(gain).connect(this.output(pan, own ? 0.05 : 0.45 - 0.3 * near));
      source.onended = () => {
        shared.talking--;
        if (speaking.get(general) === source) speaking.delete(general);
      };
      speaking.get(general)?.stop();
      speaking.set(general, source);
      return source.start();
    });
  }

  /** Urywa wszystko, co ktoś teraz mówi. */
  hush(): void {
    for (const source of speaking.values()) source.stop();
  }

  /** Bełkot spod wąsa: krótkie sylaby bez słów. Zastępuje brakujące nagranie. */
  mumble(text: string, voice: number, volume: number, pan: number): void {
    if (!this.ready) return;
    const context = shared.context!;
    const base = 78 + ((voice * 37) % 8) * 13;
    const loud = text === text.toUpperCase() ? 1.35 : 1;
    const syllables = text.toLowerCase().match(/[aeiouyąęó]+/g)?.slice(0, 12) ?? [];
    const output = this.output(pan, 0.1);
    let start = context.currentTime + 0.03;
    for (const [i, syllable] of syllables.entries()) {
      const time = 0.075 + Math.random() * 0.045;
      const osc = context.createOscillator();
      const mouth = context.createBiquadFilter();
      const gain = context.createGain();
      const pitch = base * loud * (1 + Math.random() * 0.22) * (i === syllables.length - 1 ? 0.8 : 1);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch * 1.12, start);
      osc.frequency.linearRampToValueAtTime(pitch * 0.92, start + time);
      // Samogłoska decyduje, jak szeroko otwarte są usta.
      mouth.type = 'bandpass';
      mouth.Q.value = 3.2;
      mouth.frequency.value = { a: 880, ą: 700, e: 620, ę: 600, o: 480, ó: 340, u: 330, i: 1500, y: 1050 }[syllable[0]!] ?? 700;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume * loud, start + 0.015);
      gain.gain.linearRampToValueAtTime(0.001, start + time);
      osc.connect(mouth).connect(gain).connect(output);
      osc.start(start);
      osc.stop(start + time);
      start += time + 0.012 + Math.random() * 0.02;
    }
  }

  /** Trąbka na początek partii. */
  opening(): void {
    if (!this.effect('jingle_start', 0.8, { wet: 0.2 })) this.fanfare([392, 523, 659, 784], 0.09);
  }

  /** Koniec partii. Zwycięzca słyszy co innego niż ostatni. */
  finale(place: number, players: number): void {
    const name = place === 1 ? 'jingle_win' : place >= players ? 'jingle_lose' : 'jingle_round';
    if (!this.effect(name, 0.8, { wet: 0.2 })) this.fanfare([784, 659, 784, 1047], 0.14);
  }

  /** Ostatnie sekundy na zegarze. */
  tick(last: boolean): void {
    if (!this.effect(last ? 'tick_last' : 'tick', 1.1)) this.tone({ from: last ? 1050 : 700, time: 0.06, type: 'triangle', volume: 0.3 });
  }

  fanfare(notes: number[], gap: number): void {
    notes.forEach((from, i) => {
      this.tone({ from, time: gap * 2.6, type: 'sawtooth', volume: 0.16, delay: i * gap, wet: 0.4 });
      this.tone({ from: from / 2, time: gap * 2.6, type: 'triangle', volume: 0.2, delay: i * gap });
    });
  }
}

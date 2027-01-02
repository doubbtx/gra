import { GENERALS, voiceOf } from '../data/generals.ts';
import { gruntsOf, type Grunt } from '../data/clips.ts';
import { NARRATOR, NARRATOR_LINES } from '../data/narrator.ts';
import { Effects, type Effect, type Hum, type Music, type Scene } from './effects.ts';
import { Speech } from './speech.ts';

type Tone = { from: number; to?: number; time: number; type?: OscillatorType; volume?: number; delay?: number; pan?: number; wet?: number };
/**
 * Skąd i jak słychać nagrany odgłos. `rate` powyżej 1 to szybciej i wyżej.
 * `ends` mówi, po ilu sekundach ma się skończyć, na przykład gdy pocisk spada. Za długiemu brakuje wtedy początku.
 */
type Placed = { pan?: number; delay?: number; ends?: number; wet?: number; rate?: number };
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
const SLIPPERS = 'Kapeć';
const LOUDNESS = 1.35;
/** Tło ma być ledwo słyszalne. */
const SCENE_VOLUME = 0.42;
/** Muzyka gra pod spodem i nie zagłusza gadania, a w minigrze jest jeszcze cichsza niż na mapie. */
const MUSIC_VOLUME = 0.3;
const TUNES_KEY = 'gra-muzyka:1';
/** Od 0 do 1, a gracz zmienia to suwakiem. Gdy mówi narratorka, muzyka schodzi jej z drogi. */
const TUNES = { usual: 0.6, most: 1.7, aside: 0.35 };
/** Tyle sekund po włączeniu szczekaczki narratorka zaczyna mówić. */
const PA_ON = 0.3;

/** Jedna karta dźwiękowa, jedne nagrania i jedno wyciszenie na całą grę, choć każda część ma własny `Synth`. */
const shared = { context: null as AudioContext | null, master: null as GainNode | null, tunes: null as GainNode | null, level: savedLevel(), echo: null as GainNode | null, noise: null as AudioBuffer | null, talking: 0, announcing: false, cast: [] as readonly number[], me: -1, muted: wasMuted(), pack: '' };
const speech = new Speech();
const effects = new Effects();
/** Co kto teraz mówi. Kto zaczyna nową kwestię, urywa poprzednią. */
const speaking = new Map<string, AudioBufferSourceNode>();
/** Do kiedy gracz nie jęczy drugi raz, w milisekundach strony. */
const groaned = new Map<number, number>();
const GROAN_MS = 3500;
/** Cudzy jęk słychać najwyżej jeden na tyle czasu, niezależnie czyj. Autor: „za dużo krzyków”. */
const OTHERS_MS = 7000;
let othersFrom = 0;
/** Czy ktoś właśnie jęczy. Dwóch naraz to już wrzask. */
let groaning = false;
/** Pętle, które teraz grają, według tego, kto je wydaje. */
const humming = new Map<string, { name: Hum; source: AudioBufferSourceNode; gain: GainNode; panner: StereoPannerNode }>();
/** Po tylu sekundach bez `hum` pętla sama cichnie: w pauzie, po wraku i po wyjściu z minigry. */
const HUM_STAYS = 0.25;

function wasMuted(): boolean {
  try {
    return localStorage.getItem(SAVE_KEY) === 'off';
  } catch {
    return false;
  }
}

function savedLevel(): number {
  try {
    const level = Number(localStorage.getItem(TUNES_KEY) ?? TUNES.usual);
    return level >= 0 && level <= 1 ? level : TUNES.usual;
  } catch {
    return TUNES.usual;
  }
}

/** Ustawia głośność muzyki według suwaka i tego, czy ktoś właśnie czyta komunikat. */
function tuneIn(): void {
  const { context, tunes, level, announcing } = shared;
  if (context && tunes) tunes.gain.setTargetAtTime(level * TUNES.most * (announcing ? TUNES.aside : 1), context.currentTime, 0.15);
}

/** Zaraz zacznie się ta minigra, więc jej odgłosy mają być gotowe. Do wywołania jeszcze przed przejściem na jej ekran. */
export function expectSounds(key: string): void {
  shared.pack = key;
  if (shared.context) effects.load(shared.context, key);
}

/**
 * Wspólny instrument wszystkich minigier. Głosy i większość odgłosów są nagrane.
 * Reszta powstaje w przeglądarce, tak samo jak zastępstwo za nagranie, które jeszcze się nie pobrało.
 * Wszystko przechodzi przez pogłos i ogranicznik, więc kilka strzałów naraz nie trzeszczy.
 */
export class Synth {
  /** Tło miejsca, w którym toczy się ta część gry. `undefined` zostawia to, co już gra, razem z muzyką. */
  protected scene: Scene | null | undefined = undefined;
  protected readonly music: Music | null = null;
  protected readonly musicVolume: number = MUSIC_VOLUME;
  /** Po czym się tu chodzi. */
  protected ground: 'step_yard' | 'step_snow' | 'step_parquet' | 'step_concrete' = 'step_yard';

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

  /** Głośność samej muzyki, od 0 do 1. Przeglądarka też ją pamięta. */
  get tunes(): number {
    return shared.level;
  }

  set tunes(level: number) {
    shared.level = Math.min(1, Math.max(0, level));
    tuneIn();
    try {
      localStorage.setItem(TUNES_KEY, String(shared.level));
    } catch {
      // Bez pamięci przeglądarki ustawienie działa do zamknięcia karty.
    }
  }

  /** Przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu. `cast` to generałowie, których głosy będą potrzebne, a `me` to numer gracza. */
  unlock(cast: readonly number[] = [], me = -1): void {
    try {
      if (!shared.context) this.build(new AudioContext());
      shared.cast = cast;
      shared.me = me;
      void shared.context!.resume();
      speech.load([NARRATOR, ...cast.map((general) => voiceOf(GENERALS[general]!))]);
      effects.load(shared.context!);
      if (shared.pack) effects.load(shared.context!, shared.pack);
      this.settle();
    } catch {
      shared.context = null;
    }
  }

  /** Czy głos generała numer `general` już się pobrał. */
  knows(general: number): boolean {
    return speech.has(voiceOf(GENERALS[general]!));
  }

  /** Włącza tło i muzykę tej części gry. Do wywołania też po powrocie z innej. */
  settle(): void {
    if (this.scene === undefined || !shared.context || !shared.master) return;
    effects.setScene(this.scene, shared.context, shared.master, SCENE_VOLUME);
    this.play(this.music);
  }

  /** Zmienia muzykę. Bez `loop` utwór gra raz. */
  play(music: Music | null, loop = true): void {
    if (shared.context && shared.tunes) effects.setMusic(music, shared.context, shared.tunes, this.musicVolume, loop);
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
    shared.tunes = context.createGain();
    shared.tunes.gain.value = shared.level * TUNES.most;
    shared.tunes.connect(shared.master);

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
  effect(name: Effect, volume = 1, { pan = 0, delay = 0, ends, wet = 0.08, rate = 1 }: Placed = {}): boolean {
    if (!this.ready) return true;
    const take = effects.pick(name, shared.context!);
    if (!take) return false;
    const context = shared.context!;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = take.buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(this.output(pan, wet));
    const wait = ends === undefined ? delay : ends - take.length / rate;
    const skip = Math.max(0, -wait) * rate;
    if (skip < take.length) source.start(context.currentTime + Math.max(0, wait), take.start + skip, take.length - skip);
    return true;
  }

  /**
   * Równy dźwięk bez końca, na przykład silnik. Trzeba go podtrzymywać częściej niż co ćwierć sekundy, a potem sam cichnie.
   * `who` odróżnia dwa takie same silniki. False, gdy nagrania jeszcze nie ma.
   */
  hum(who: string, name: Hum, volume: number, rate = 1, pan = 0): boolean {
    if (!this.ready) return true;
    const context = shared.context!;
    const now = context.currentTime;
    let playing = humming.get(who);
    if (playing?.name !== name) {
      const loop = effects.hum(name, context);
      if (!loop) return false;
      playing?.source.stop();
      const source = context.createBufferSource();
      const gain = context.createGain();
      const panner = context.createStereoPanner();
      source.buffer = loop.buffer;
      source.loop = true;
      source.loopStart = loop.start;
      source.loopEnd = loop.start + loop.length;
      source.playbackRate.value = rate;
      gain.gain.value = 0;
      source.connect(gain).connect(panner).connect(shared.master!);
      const mine = (playing = { name, source, gain, panner });
      source.onended = () => humming.get(who) === mine && humming.delete(who);
      source.start(now, loop.start + Math.random() * loop.length);
      humming.set(who, playing);
    }
    const { source, gain, panner } = playing!;
    source.playbackRate.setTargetAtTime(rate, now, 0.06);
    panner.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, pan)), now, 0.06);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(volume, now, 0.05);
    gain.gain.setTargetAtTime(0, now + HUM_STAYS, 0.06);
    source.stop(now + HUM_STAYS + 0.5);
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

  /** Krok gracza numer `player`. Kapeć chodzi w kapciach. */
  step(volume: number, pan = 0, player = -1): void {
    if (this.effect(GENERALS[shared.cast[player] ?? -1]?.name === SLIPPERS ? 'step_slippers' : this.ground, volume * 1.7, { pan, wet: 0.03, rate: 0.94 + Math.random() * 0.12 })) return;
    this.tone({ from: 95 + Math.random() * 25, to: 55, time: 0.07, type: 'sine', volume: volume * 0.8, pan, wet: 0 });
    this.hiss({ time: 0.08, volume: volume * 1.6, from: 420 + Math.random() * 200, to: 180, pan, wet: 0.05 });
    this.hiss({ time: 0.05, volume: volume * 0.3, from: 1500, filter: 'bandpass', sharp: 0.8, delay: 0.018, attack: 0.008, pan, wet: 0 });
  }

  whoosh(volume: number, pan = 0): void {
    if (this.effect(volume > 0.55 ? 'whoosh_heavy' : 'whoosh_light', volume, { pan })) return;
    this.hiss({ time: 0.32, volume, from: 380, to: 1500, filter: 'bandpass', sharp: 1.4, attack: 0.09, pan });
  }

  /**
   * Nagrana kwestia generała numer `general`. Bez nagrania jest cisza.
   * Swój głos (`own`) słychać zawsze, a z cudzych najwyżej dwa naraz. Gdy mówi narratorka, generałowie czekają.
   */
  say(text: string, general: number, volume: number, pan = 0, own = false): void {
    if (!this.ready || shared.announcing || (!own && shared.talking >= MAX_VOICES)) return;
    const context = shared.context!;
    // Z daleka głos traci wysokie tony i ginie w pogłosie.
    const near = own ? 1 : Math.min(1, volume / 0.65);
    const distance = context.createBiquadFilter();
    distance.type = 'lowpass';
    distance.frequency.value = 1400 + 14000 * near * near;
    const name = voiceOf(GENERALS[general]!);
    this.speak(text, name, volume * 0.95, [distance], this.output(pan, own ? 0.05 : 0.45 - 0.3 * near));
  }

  /** Komunikat narratorki przez szczekaczkę na placu. False, gdy ktoś właśnie mówi albo nagranie się jeszcze nie pobrało. */
  announce(text: string): boolean {
    if (!this.ready || shared.talking > 0) return false;
    const context = shared.context!;
    // Szczekaczka gubi niskie i wysokie tony, a środek ma zbyt głośny.
    const speaker = ([['highpass', 420, 0], ['lowpass', 3600, 0], ['peaking', 1700, 6]] as const).map(([type, frequency, gain]) => {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.gain.value = gain;
      return filter;
    });
    shared.announcing = this.speak(text, NARRATOR, 0.62, speaker, this.output(0, 0.32), PA_ON);
    tuneIn();
    return shared.announcing;
  }

  /** Halinka odlicza na głos ostatnie sekundy. Nie czeka, aż ktoś skończy mówić, bo liczba musi paść co do sekundy. */
  count(left: number): void {
    const line = NARRATOR_LINES.count[left - 1];
    if (!line || !this.ready || shared.announcing) return;
    this.sample(line, NARRATOR, 0.5, 0, 0.2);
  }

  /** Odgłos bez słów gracza numer `player`: jęk, śmiech, krzyk w locie. Nie przerywa kwestii i nie zajmuje miejsca mówiącym. Własny słychać zwykle, a cudzy rzadko. */
  grunt(player: number, kind: Grunt, volume = 0.7, pan = 0): void {
    const general = GENERALS[shared.cast[player] ?? -1];
    const now = performance.now();
    const mine = player === shared.me;
    if (!general || !this.ready || volume < (mine ? 0.08 : 0.2) || groaning || now < (groaned.get(player) ?? 0) || (!mine && now < othersFrom)) return;
    const voice = voiceOf(general);
    if (speaking.has(voice)) return;
    const keys = gruntsOf(voice, kind);
    const key = keys[Math.floor(Math.random() * keys.length)];
    if (!key) return;
    groaned.set(player, now + GROAN_MS);
    if (!mine) othersFrom = now + OTHERS_MS;
    groaning = true;
    this.sample(key, voice, volume, pan, 0.12, () => (groaning = false));
  }

  /** Puszcza krótkie nagranie głosu obok wszystkiego innego. */
  private sample(line: string, name: string, volume: number, pan: number, wet: number, done: () => void = () => {}): void {
    const context = shared.context!;
    const clip = speech.find(line, name, context);
    if (!clip) return done();
    void clip.then((buffer) => {
      if (!buffer || !this.ready) return done();
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain).connect(this.output(pan, wet));
      source.onended = done;
      source.start();
    });
  }

  /** Puszcza nagranie przez filtry. False, gdy go nie ma. */
  private speak(text: string, name: string, volume: number, filters: readonly AudioNode[], output: AudioNode, wait = 0): boolean {
    const context = shared.context!;
    const clip = speech.find(text, name, context);
    if (!clip) return false;
    shared.talking++;
    if (wait) this.effect('pa_on', 0.35);
    const done = () => {
      shared.talking--;
      if (name === NARRATOR) {
        shared.announcing = false;
        tuneIn();
      }
      if (wait) this.effect('pa_off', 0.35);
    };
    void clip.then((buffer) => {
      if (!buffer || !this.ready) return done();
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      filters.reduce<AudioNode>((from, to) => from.connect(to), source).connect(gain).connect(output);
      source.onended = () => {
        done();
        if (speaking.get(name) === source) speaking.delete(name);
      };
      speaking.get(name)?.stop();
      speaking.set(name, source);
      source.start(context.currentTime + wait);
    });
    return true;
  }

  /** Pobiera osobne nagrania do `broadcast`. Wołać po `unlock`. */
  prepare(paths: readonly string[]): void {
    if (shared.context) speech.fetch(paths, shared.context);
  }

  /**
   * Puszcza osobne nagranie przez szczekaczkę i ucisza wszystkich innych. False, gdy dźwięk jest wyłączony albo pliku nie ma.
   * Filtr jest łagodniejszy niż w `announce`, bo tu trzeba odróżnić „ś” od „sz”.
   */
  broadcast(path: string, rate = 1): boolean {
    const buffer = this.ready ? speech.one(path) : null;
    if (!buffer) return false;
    this.hush();
    const context = shared.context!;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    filter.type = 'highpass';
    filter.frequency.value = 260;
    gain.gain.value = 0.8;
    source.connect(filter).connect(gain).connect(this.output(0, 0.1));
    // Póki pani Halinka dyktuje, nikt inny się nie odzywa.
    shared.talking++;
    shared.announcing = true;
    tuneIn();
    source.onended = () => {
      shared.talking--;
      shared.announcing = false;
      tuneIn();
      if (speaking.get(path) === source) speaking.delete(path);
    };
    speaking.set(path, source);
    source.start();
    return true;
  }

  /** Urywa wszystko, co ktoś teraz mówi. */
  hush(): void {
    for (const source of speaking.values()) source.stop();
  }

  /** Trąbka na początek partii. */
  opening(): void {
    if (!this.effect('jingle_start', 0.8, { wet: 0.2 })) this.fanfare([392, 523, 659, 784], 0.09);
  }

  /** Koniec partii. Zwycięzca słyszy co innego niż ostatni. */
  finale(place: number, players: number): void {
    // Zwycięzca nie czeka, aż narratorka skończy.
    speaking.get(NARRATOR)?.stop();
    shared.announcing = false;
    tuneIn();
    const name = place === 1 ? 'jingle_win' : place >= players ? 'jingle_last' : place <= 3 ? 'jingle_second' : 'jingle_round';
    if (!this.effect(name, 0.8, { wet: 0.2 })) this.fanfare([784, 659, 784, 1047], 0.14);
  }

  /** Odliczanie do startu. `last` to ostatnie uderzenie. */
  tick(last: boolean): void {
    if (!this.effect(last ? 'tick_last' : 'tick', 1.1)) this.tone({ from: last ? 1050 : 700, time: 0.06, type: 'triangle', volume: 0.3 });
  }

  /** Ostatnie sekundy na zegarze: od pięciu w dół każda ma własne uderzenie, coraz wyższe. */
  countdown(left: number): void {
    const name = ([null, 'time_last1', 'time_last2', 'time_last3', 'time_last4', 'time_last5'] as const)[left];
    if (!name || !this.effect(name, 0.9)) this.tick(left <= 3);
  }

  /** Zaraz koniec czasu. */
  warning(): void {
    if (!this.effect('time_warn', 0.7)) this.fanfare([784, 784], 0.16);
  }

  /** Czas minął. */
  timeUp(): void {
    this.effect('time_up', 0.7);
  }

  fanfare(notes: number[], gap: number): void {
    notes.forEach((from, i) => {
      this.tone({ from, time: gap * 2.6, type: 'sawtooth', volume: 0.16, delay: i * gap, wet: 0.4 });
      this.tone({ from: from / 2, time: gap * 2.6, type: 'triangle', volume: 0.2, delay: i * gap });
    });
  }
}

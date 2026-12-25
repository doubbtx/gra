type Tone = { from: number; to?: number; time: number; type?: OscillatorType; volume?: number; delay?: number; pan?: number };

/** Wspólny instrument wszystkich minigier. Dźwięki powstają w przeglądarce, bez plików. */
export class Synth {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  /** Przeglądarka pozwala włączyć dźwięk dopiero po kliknięciu. */
  unlock(): void {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(this.context.destination);
        this.noise = this.context.createBuffer(1, this.context.sampleRate * 0.4, this.context.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      void this.context.resume();
    } catch {
      this.context = null;
    }
  }

  /** Z której strony słychać: -1 lewe ucho, 1 prawe. */
  private output(pan: number): AudioNode {
    const panner = this.context!.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    panner.connect(this.master!);
    return panner;
  }

  tone({ from, to = from, time, type = 'triangle', volume = 0.5, delay = 0, pan = 0 }: Tone): void {
    if (this.muted || !this.context || !this.master) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + time);
    osc.connect(gain).connect(this.output(pan));
    osc.start(start);
    osc.stop(start + time);
  }

  /** Szum: wystrzał, uderzenie, śnieg. Im niższy `cutoff`, tym bardziej głuchy. */
  burst(time: number, volume: number, cutoff: number, pan = 0): void {
    if (this.muted || !this.context || !this.master || !this.noise) return;
    const start = this.context.currentTime;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + time);
    source.connect(filter).connect(gain).connect(this.output(pan));
    source.start(start);
    source.stop(start + time);
  }

  /** Bełkot spod wąsa: krótkie sylaby bez słów, każdy generał na swojej wysokości. */
  mumble(text: string, voice: number, volume: number, pan: number): void {
    if (this.muted || !this.context || !this.master) return;
    const base = 78 + ((voice * 37) % 8) * 13;
    const loud = text === text.toUpperCase() ? 1.35 : 1;
    const syllables = text.toLowerCase().match(/[aeiouyąęó]+/g)?.slice(0, 12) ?? [];
    const output = this.output(pan);
    let start = this.context.currentTime + 0.03;
    for (const [i, syllable] of syllables.entries()) {
      const time = 0.075 + Math.random() * 0.045;
      const osc = this.context.createOscillator();
      const mouth = this.context.createBiquadFilter();
      const gain = this.context.createGain();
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

  fanfare(notes: number[], gap: number): void {
    notes.forEach((from, i) => this.tone({ from, time: gap * 2.4, type: 'sawtooth', volume: 0.28, delay: i * gap }));
  }
}

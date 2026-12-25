import type { GameEvent, MatchState } from '../sim/types.ts';

type Tone = { from: number; to?: number; time: number; type?: OscillatorType; volume?: number; delay?: number };

/** Wszystkie dźwięki powstają w przeglądarce, bez plików. */
export class Sound {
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

  private tone({ from, to = from, time, type = 'triangle', volume = 0.5, delay = 0 }: Tone): void {
    if (this.muted || !this.context || !this.master) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + time);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + time);
  }

  private burst(time: number, volume: number, cutoff: number): void {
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
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
    source.stop(start + time);
  }

  /** Własne zdarzenia słychać wyraźnie, cudze ciszej, im dalej. */
  onEvents(events: readonly GameEvent[], state: MatchState, human: number): void {
    const me = state.players[human]!;
    const near = (x: number, y: number) => {
      const d = Math.hypot(x - me.x, y - me.y);
      return Math.max(0.12, 0.6 - d / 1600);
    };
    for (const e of events) {
      if (e.type === 'start') this.fanfare([392, 523, 659, 784], 0.09);
      if (e.type === 'over') this.fanfare([784, 659, 784, 1047], 0.14);
      if (e.type === 'click' && e.player === human) this.tone({ from: 900, to: 500, time: 0.05, type: 'square', volume: 0.25 });
      if (e.type === 'shot') {
        const v = e.player === human ? 1 : near(e.x, e.y);
        this.burst(0.16, v, 2600);
        this.tone({ from: 190, to: 50, time: 0.14, volume: v });
      }
      if (e.type === 'bounce') this.tone({ from: 1500 + Math.random() * 500, to: 900, time: 0.09, volume: near(e.x, e.y) * 0.6 });
      if (e.type === 'tackle') {
        const v = e.player === human || e.victim === human ? 1 : near(e.x, e.y);
        this.burst(0.12, v * 0.8, 700);
        this.tone({ from: 140, to: 60, time: 0.12, type: 'square', volume: v * 0.4 });
      }
      if (e.type === 'hit') {
        const v = e.shooter === human || e.victim === human ? 0.8 : near(e.x, e.y) * 0.6;
        // Trafiony generał odlatuje z gwizdem.
        this.tone({ from: e.victim === human ? 700 : 380, to: e.victim === human ? 120 : 1500, time: 0.5, type: 'sine', volume: v });
        this.burst(0.08, v, 1800);
      }
      if (e.type === 'bullet' && e.player === human) {
        this.tone({ from: 520, time: 0.04, type: 'square', volume: 0.3 });
        this.tone({ from: 780, time: 0.06, type: 'square', volume: 0.3, delay: 0.06 });
      }
      if (e.type === 'hat' && e.player === human) {
        const step = Math.min(12, me.hats.length);
        this.tone({ from: 440 * 2 ** (step / 12), to: 660 * 2 ** (step / 12), time: 0.14, volume: 0.6 });
      }
      if (e.type === 'charge' && e.player === human) this.burst(0.18, 0.5, 1200);
    }
  }

  tick(last: boolean): void {
    this.tone({ from: last ? 880 : 587, time: 0.09, type: 'square', volume: 0.3 });
  }

  private fanfare(notes: number[], gap: number): void {
    notes.forEach((from, i) => this.tone({ from, time: gap * 2.4, type: 'sawtooth', volume: 0.28, delay: i * gap }));
  }
}

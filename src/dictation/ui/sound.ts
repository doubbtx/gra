import { Synth } from '../../ui/synth.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { placesOf, taskOf, textOf } from '../sim/dictation.ts';
import type { DictationState, GameEvent } from '../sim/types.ts';

const fileOf = (word: number): string => `words/${String(word + 1).padStart(3, '0')}.mp3`;
/** Po tylu tickach pani Halinka sama powtarza, najpierw słowo, a potem zdanie. */
const AGAIN = { word: 4.6 * TICKS_PER_SECOND, sentence: 9 * TICKS_PER_SECOND } as const;

/** Dźwięki Dyktanda. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_office';
  /** Ile liter miał każdy na kartce, żeby było słychać, że ktoś pisze. */
  private letters: number[] = [];
  private spokenUntil = 0;

  /** Pobiera słowa tylko na tę partię. */
  load(state: DictationState): void {
    this.prepare(state.words.map(fileOf));
  }

  get speaking(): boolean {
    return performance.now() < this.spokenUntil;
  }

  /** Czyta słowo. False, gdy nie da się go usłyszeć. */
  dictate(state: DictationState): boolean {
    const noisy = state.round >= RULES.noisy;
    if (!this.broadcast(fileOf(state.words[state.round]!), noisy ? 1.1 : 1)) return false;
    const seconds = taskOf(state).level === 'sentence' ? 3 : 1.3;
    this.spokenUntil = performance.now() + seconds * 1000;
    // Trzaski są obok słowa, a nie na nim, bo i tak nie jest łatwo.
    if (noisy) for (let i = 0; i < 9; i++) this.hiss({ time: 0.03 + Math.random() * 0.05, volume: 0.07 + Math.random() * 0.07, from: 1800 + Math.random() * 2600, filter: 'bandpass', sharp: 1.2, delay: Math.random() * (seconds + 0.4), wet: 0 });
    return true;
  }

  /** Czy właśnie teraz trzeba powtórzyć. */
  repeats(state: DictationState): boolean {
    return state.phase === 'write' && state.tick - state.phaseAt === Math.round(taskOf(state).level === 'sentence' ? AGAIN.sentence : AGAIN.word);
  }

  /** Uderzenie we własny klawisz. */
  strike(): void {
    if (!this.effect('typewriter', 0.55, { rate: 0.94 + Math.random() * 0.12, wet: 0.03 })) this.hiss({ time: 0.04, volume: 0.35, from: 2600, filter: 'bandpass' });
  }

  onEvents(events: readonly GameEvent[], human: number, state: DictationState): void {
    const pan = (player: number) => (player === human ? 0 : ((player < human ? player : player - 1) / Math.max(1, state.players.length - 2)) * 1.4 - 0.7);
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'ready') this.effect('paper_pull', 0.5);
      if (e.type === 'right') this.effect('typewriter_return', e.player === human ? 0.75 : 0.22, { pan: pan(e.player) });
      if (e.type === 'wrong') this.effect('typewriter_jam', e.player === human ? 0.85 : 0.2, { pan: pan(e.player) });
      if (e.type === 'fixed') this.effect('typewriter_fix', e.player === human ? 0.7 : 0.14, { pan: pan(e.player) });
      if (e.type === 'toss') {
        this.whoosh(0.3, pan(e.by));
        this.effect('ink_splat', e.whom === human ? 1 : 0.45, { pan: pan(e.whom), delay: 0.34 });
      }
      if (e.type === 'reveal' && state.players[human]!.gained) this.tone({ from: 660, to: 880, time: 0.22, type: 'sine', volume: 0.24, wet: 0.2 });
      else if (e.type === 'reveal') this.tone({ from: 210, to: 140, time: 0.28, type: 'triangle', volume: 0.35 });
    }
    state.players.forEach((p, id) => {
      const { length } = textOf(p);
      if (id !== human && state.phase === 'write' && length > (this.letters[id] ?? 0)) this.effect('typewriter', 0.07, { pan: pan(id), rate: 0.85 + Math.random() * 0.3 });
      this.letters[id] = length;
    });
  }

  /** Ostatnie sekundy na kartkę. */
  hurry(state: DictationState): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'write' && left > 0 && left <= 5 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}

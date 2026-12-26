import { Synth } from '../../ui/synth.ts';
import { FIELD, GNAT, MOOSE } from '../data/rules.ts';
import type { GameEvent, SurvivorsState } from '../sim/types.ts';

/** Tyle milisekund musi minąć między dwoma takimi samymi dźwiękami. Bez tego sto komarów zagłuszyłoby wszystko. */
const GAPS = { squash: 45, thud: 70, clink: 40, throw: 90 } as const;

/** Dźwięki Nocnej warty. Głośno słychać tylko własne sprawy, cudze są tłem. */
export class Sound extends Synth {
  private readonly last: Record<keyof typeof GAPS, number> = { squash: 0, thud: 0, clink: 0, throw: 0 };
  /** Kolejne szybko zebrane konserwy brzęczą coraz wyżej. */
  private streak = 0;

  private may(kind: keyof typeof GAPS, now: number): boolean {
    if (now - this.last[kind] < GAPS[kind]) return false;
    this.last[kind] = now;
    return true;
  }

  onEvents(events: readonly GameEvent[], state: SurvivorsState, human: number, now: number): void {
    const at = (x: number) => (x / FIELD.width) * 1.4 - 0.7;
    const pan = (player: number) => at(state.players[player]!.x);
    for (const e of events) {
      if (e.type === 'go') this.fanfare([392, 523, 659, 784], 0.09);
      if (e.type === 'over') this.fanfare([784, 659, 784, 1047], 0.14);
      if (e.type === 'moose') this.bellow();
      if (e.type === 'kill') this.kill(e, human, at(e.x), now);
      if (!('player' in e)) continue;
      const mine = e.player === human;
      if (e.type === 'throw' && mine && this.may('throw', now)) this.whoosh(0.16, pan(e.player));
      if (e.type === 'take' && mine) {
        this.streak = now - this.last.clink < 450 ? Math.min(12, this.streak + 1) : 0;
        if (!this.may('clink', now)) continue;
        const from = 880 * 2 ** (this.streak / 12);
        this.tone({ from, time: 0.07, type: 'sine', volume: 0.2 });
        this.tone({ from: from * 2.4, time: 0.05, type: 'sine', volume: 0.08 });
      }
      if (e.type === 'level' && mine) for (const [i, from] of [523, 659, 988].entries()) this.tone({ from, time: 0.16, volume: 0.32, delay: i * 0.07, wet: 0.3 });
      if (e.type === 'pick' && mine) this.tone({ from: 392, to: 784, time: 0.14, volume: 0.3 });
      if (e.type === 'soup') {
        const volume = mine ? 0.45 : 0.08;
        this.hiss({ time: 0.28, volume, from: 1500, to: 260, filter: 'bandpass', sharp: 0.8, pan: pan(e.player), attack: 0.02 });
        this.tone({ from: 210, to: 90, time: 0.12, type: 'sine', volume, pan: pan(e.player) });
      }
      if (e.type === 'horn') this.toot(mine ? 0.3 : 0.05, pan(e.player));
      if (e.type === 'hurt' && mine) {
        this.thud(0.9, pan(e.player));
        this.tone({ from: 420, to: 190, time: 0.18, type: 'square', volume: 0.16 });
      }
      if (e.type === 'fall') {
        this.bonk(mine ? 0.9 : 0.3, pan(e.player));
        this.oink(mine ? 0.5 : 0.18, pan(e.player), 0.25);
      }
      if (e.type === 'back' && mine) this.fanfare([523, 784], 0.08);
      if (e.type === 'ram') {
        const near = mine || e.victim === human ? 0.9 : 0.2;
        this.thud(near, pan(e.victim));
        this.oink(near * 0.4, pan(e.victim), 0.05);
      }
      if (e.type === 'report') {
        const near = mine || e.victim === human;
        // Pieczątka na papierze, a zaraz potem dziki.
        this.hiss({ time: 0.05, volume: near ? 0.9 : 0.15, from: 900, to: 200, wet: 0.2 });
        for (let i = 0; i < 3; i++) this.oink(near ? 0.4 : 0.08, pan(e.victim), 0.25 + i * 0.16);
      }
    }
  }

  private kill(e: Extract<GameEvent, { type: 'kill' }>, human: number, pan: number, now: number): void {
    const volume = e.player === human ? 0.4 : 0.07;
    if (e.kind === MOOSE) {
      this.thud(1, pan);
      this.tone({ from: 90, to: 32, time: 0.5, type: 'sine', volume: 0.9, delay: 0.08, wet: 0.5 });
      this.crumble(pan);
    } else if (e.kind === GNAT) {
      if (this.may('squash', now)) this.hiss({ time: 0.05, volume, from: 1900 + Math.random() * 900, to: 500, filter: 'bandpass', sharp: 1.6, pan });
    } else if (this.may('thud', now)) this.thud(volume * 1.2, pan);
  }

  /** Konserwy sypią się z poroża. */
  private crumble(pan: number): void {
    for (let i = 0; i < 8; i++) this.tone({ from: 900 + Math.random() * 900, time: 0.08, type: 'sine', volume: 0.2, delay: 0.12 + i * 0.05 + Math.random() * 0.03, pan, wet: 0.3 });
  }

  private oink(volume: number, pan: number, delay: number): void {
    this.tone({ from: 190, to: 330, time: 0.09, type: 'sawtooth', volume: volume * 0.5, delay, pan });
    this.tone({ from: 300, to: 140, time: 0.12, type: 'sawtooth', volume: volume * 0.5, delay: delay + 0.08, pan });
    this.hiss({ time: 0.16, volume: volume * 0.8, from: 700, to: 400, filter: 'bandpass', sharp: 4, delay, pan });
  }

  /** Trąbka, na której nikt nie ćwiczył. */
  private toot(volume: number, pan: number): void {
    this.tone({ from: 349, to: 370, time: 0.24, type: 'sawtooth', volume: volume * 0.6, pan, wet: 0.35 });
    this.tone({ from: 699, to: 735, time: 0.2, type: 'square', volume: volume * 0.2, pan, wet: 0.35 });
  }

  private bellow(): void {
    this.tone({ from: 98, to: 155, time: 0.5, type: 'sawtooth', volume: 0.45, wet: 0.6 });
    this.tone({ from: 150, to: 82, time: 0.7, type: 'sawtooth', volume: 0.45, delay: 0.45, wet: 0.6 });
  }

  tick(last: boolean): void {
    this.tone({ from: last ? 880 : 587, time: 0.1, type: 'triangle', volume: 0.35 });
  }
}

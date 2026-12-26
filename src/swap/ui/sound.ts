import { Synth } from '../../ui/synth.ts';
import { BALLROOM } from '../data/hall.ts';
import { results } from '../sim/brawl.ts';
import type { GameEvent, SwapState } from '../sim/types.ts';

/** Dźwięki Zamiany. `pan` mówi, z której strony sali słychać dane ciało. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_ball';
  protected override readonly music = 'music_ball';
  protected override readonly ground = 'step_parquet';

  onEvents(events: readonly GameEvent[], state: SwapState, human: number, pan: (body: number) => number): void {
    const myBody = state.players[human]!.body;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(results(state).places[human]!, state.players.length);
      if (e.type === 'swing') this.whoosh((e.body === myBody ? 0.4 : 0.08) * (e.strong ? 1.8 : 1), pan(e.body));
      if (e.type === 'reach' && e.body === myBody) this.whoosh(0.35, pan(e.body));
      if (e.type === 'grab') this.grab(e.body === myBody || e.held === myBody ? 0.8 : 0.2, pan(e.body));
      if (e.type === 'hurl') this.heave(e.body === myBody || e.held === myBody ? 1 : 0.35, pan(e.body));
      if (e.type === 'escape') this.bonk(e.body === myBody || e.held === myBody ? 0.6 : 0.15, pan(e.body));
      if (e.type === 'slip') this.slide(e.body === myBody ? 0.7 : 0.25, pan(e.body));
      if (e.type === 'self' && e.player === human) for (const [i, from] of [330, 247].entries()) this.tone({ from, time: 0.16, type: 'square', volume: 0.16, delay: i * 0.1 });
      if (e.type === 'dash') this.whoosh(e.body === myBody ? 0.8 : 0.2, pan(e.body));
      if (e.type === 'throw') this.whoosh(e.body === myBody ? 0.9 : 0.4, pan(e.body));
      // Rzecz skrobie po parkiecie.
      if (e.type === 'lift' && e.body === myBody && !this.effect('chair_lift', 0.7, { pan: pan(e.body) })) this.hiss({ time: 0.12, volume: 0.35, from: 900, to: 1500, filter: 'bandpass', sharp: 3, attack: 0.02 });
      if (e.type === 'heal' && e.body === myBody && !this.effect('heal', 0.6)) this.tone({ from: 660, to: 880, time: 0.12, type: 'sine', volume: 0.16 });
      if (e.type === 'hit') {
        const near = e.player === human || e.victim === human ? 1 : 0.3;
        if (e.how === 'jab') this.jab(near, pan(e.body), state.bodies[state.players[e.player]?.body ?? -1]?.combo ?? 0);
        else if (e.how === 'cake' || e.how === 'bowl') this.splash(near, pan(e.body));
        else this.smack(near, pan(e.body));
      }
      if (e.type === 'block') this.bonk(e.player === human || e.body === myBody ? 0.55 : 0.12, pan(e.body));
      if (e.type === 'crash') {
        const side = (e.x / BALLROOM.width) * 1.4 - 0.7;
        if (e.kind === 'cake') this.splash(0.4, side);
        else this.crash(side, e.kind === 'bowl' ? 2.6 : e.kind === 'barrel' ? 0.7 : 1);
        if (e.kind === 'bowl') this.splash(0.5, side);
      }
      if (e.type === 'table') {
        const side = (BALLROOM.tables[e.table]!.x / BALLROOM.width) * 1.4 - 0.7;
        this.crash(side, 0.8);
        this.crash(side, 3);
        this.thud(0.8, side);
      }
      if (e.type === 'out') this.leave(e.player === human || e.victim === human ? 1 : 0.45, pan(e.body), BALLROOM.exits[e.exit]!.side === 'top');
      if (e.type === 'back' && e.body === myBody) this.whoosh(0.6, pan(e.body))
      if (e.type === 'knockout') {
        const near = e.player === human || e.victim === human ? 0.9 : 0.35;
        this.bonk(near, pan(e.body));
        if (e.player === human && e.victim !== human) for (const [i, from] of [659, 880].entries()) this.tone({ from, time: 0.14, type: 'sine', volume: 0.3, delay: 0.12 + i * 0.09 });
        // Ciało ląduje na parkiecie chwilę po ciosie.
        if (this.effect('fall_parquet', near, { delay: 0.23, pan: pan(e.body), wet: 0.15 })) continue;
        this.tone({ from: 95, to: 38, time: 0.24, type: 'sine', volume: near, delay: 0.23, pan: pan(e.body), wet: 0.3 });
        this.hiss({ time: 0.16, volume: near * 0.8, from: 420, to: 120, delay: 0.23, pan: pan(e.body), wet: 0.3 });
      }
      if (e.type === 'swap') {
        // Czapki lecą w górę, a lądują miękko na głowach.
        if (this.effect('swap', 0.9, { wet: 0.25 }) && this.effect('swap_land', 0.9, { delay: 0.94 })) continue;
        this.hiss({ time: 0.9, volume: 0.5, from: 300, to: 2200, filter: 'bandpass', sharp: 1.2, attack: 0.35, wet: 0.35 });
        this.tone({ from: 260, to: 780, time: 0.6, type: 'sine', volume: 0.35, wet: 0.35 });
        this.hiss({ time: 0.12, volume: 0.8, from: 520, to: 160, delay: 0.94 });
        this.tone({ from: 660, to: 330, time: 0.3, type: 'sine', volume: 0.35, delay: 0.94, wet: 0.3 });
      }
    }
  }

  /** Szybki cios: plaśnięcie rękawicy. W serii każdy następny brzmi wyżej, więc słychać, że zbliża się mocny. */
  private jab(near: number, pan: number, combo: number): void {
    const pitch = 1 + combo * 0.22;
    if (this.effect('punch', near * 0.9, { pan, rate: 1 + combo * 0.12 })) return;
    this.hiss({ time: 0.05, volume: near * 0.75, from: 2300 * pitch, to: 800 * pitch, filter: 'bandpass', sharp: 0.8, pan });
    this.tone({ from: 210 * pitch, to: 90, time: 0.08, type: 'sine', volume: near * 0.7, pan });
  }

  /** Mocne uderzenie: trzask z góry i dół, który czuć w brzuchu. */
  private smack(near: number, pan: number): void {
    if (this.effect('punch', near * 1.4, { pan, rate: 0.78, wet: 0.15 })) return this.thud(near * 0.7, pan);
    this.hiss({ time: 0.03, volume: near * 0.7, from: 3200, filter: 'highpass', pan, wet: 0.2 });
    this.hiss({ time: 0.2, volume: near, from: 1500, to: 160, pan, wet: 0.25 });
    this.tone({ from: 190, to: 34, time: 0.3, type: 'sine', volume: near, pan, wet: 0.2 });
    this.tone({ from: 95, to: 48, time: 0.16, type: 'square', volume: near * 0.16, pan });
  }

  private splash(near: number, pan: number): void {
    this.hiss({ time: 0.22, volume: near * 0.8, from: 1700, to: 350, filter: 'bandpass', sharp: 0.8, pan });
    for (let i = 0; i < 4; i++) this.tone({ from: 420 + Math.random() * 500, to: 900 + Math.random() * 500, time: 0.06, type: 'sine', volume: near * 0.14, delay: 0.06 + i * 0.05, pan });
  }

  /** Chwyt za mundur: szarpnięcie materiału i stęknięcie. */
  private grab(near: number, pan: number): void {
    this.hiss({ time: 0.12, volume: near * 0.5, from: 700, to: 1900, filter: 'bandpass', sharp: 2, attack: 0.02, pan });
    this.tone({ from: 130, to: 175, time: 0.18, type: 'triangle', volume: near * 0.4, delay: 0.03, pan });
  }

  private heave(near: number, pan: number): void {
    this.whoosh(near, pan);
    this.tone({ from: 520, to: 190, time: 0.42, type: 'sine', volume: near * 0.2, pan, wet: 0.3 });
  }

  /** Poślizg na ponczu, jak na skórce od banana. */
  private slide(near: number, pan: number): void {
    this.tone({ from: 380, to: 1250, time: 0.28, type: 'sine', volume: near * 0.4, pan, wet: 0.2 });
  }

  /** Wypadnięcie z sali. Przez okno leci resztka szyby, a w orkiestrze czeka bęben, talerz i tuba. */
  private leave(near: number, pan: number, pit: boolean): void {
    this.tone({ from: 900, to: 210, time: 0.55, type: 'sine', volume: near * 0.26, pan, wet: 0.45 });
    if (!pit) return this.crash(pan, 4);
    this.tone({ from: 74, to: 40, time: 0.4, type: 'sine', volume: near, delay: 0.42, pan, wet: 0.4 });
    this.hiss({ time: 0.7, volume: near * 0.4, from: 6500, to: 4200, filter: 'highpass', delay: 0.44, pan, wet: 0.5 });
    this.tone({ from: 116, to: 87, time: 0.5, type: 'sawtooth', volume: near * 0.2, delay: 0.5, pan, wet: 0.4 });
  }

  /** Coś rozpada się na kawałki. Im wyższe `pitch`, tym bardziej to szkło, a nie drewno. */
  private crash(pan: number, pitch = 1): void {
    // Nagrane jest drewno. Szkło i talerze zostają z syntezatora.
    if (pitch <= 1 && this.effect('chair_crash', 0.8, { pan, wet: 0.15, rate: 0.7 + pitch * 0.3 })) return;
    this.hiss({ time: 0.09, volume: 0.6 / Math.sqrt(pitch), from: 1900 * pitch, to: 500 * pitch, pan, wet: 0.25 });
    for (let i = 0; i < 5; i++) this.hiss({ time: 0.045, volume: (0.45 - i * 0.07) / Math.sqrt(pitch), from: (700 + Math.random() * 900) * pitch, filter: 'bandpass', sharp: 7, delay: 0.03 + i * 0.05 + Math.random() * 0.03, pan, wet: 0.2 });
  }
}

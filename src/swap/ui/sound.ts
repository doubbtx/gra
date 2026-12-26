import { Synth } from '../../ui/synth.ts';
import { BALLROOM } from '../data/hall.ts';
import { WEAPONS } from '../data/weapons.ts';
import { results, weaponOf } from '../sim/brawl.ts';
import type { WeaponKey } from '../data/weapons.ts';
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
      const at = 'body' in e ? pan(e.body) : 0;
      const own = 'body' in e && e.body === myBody;
      if (e.type === 'pick') this.pick(e.player === human ? 1 : 0.25);
      if (e.type === 'swing') this.windUp(state, e.body, own ? 1 : 0.25, at);
      if (e.type === 'strike') this.strike(state, e.body, own ? 1 : 0.3, at);
      if (e.type === 'dash') this.whoosh(own ? 0.8 : 0.2, at);
      if (e.type === 'toss') {
        this.whoosh(own ? 0.75 : 0.35, at);
        this.tone({ from: 420, to: 760, time: 0.22, type: 'sine', volume: own ? 0.2 : 0.08, pan: at });
      }
      if (e.type === 'miss') this.hiss({ time: 0.1, volume: e.player === human ? 0.4 : 0.12, from: 520, to: 200, pan: (e.x / BALLROOM.width) * 1.4 - 0.7 });
      if (e.type === 'hit') this.hurt(WEAPONS[e.weapon]!.key, e.player === human || e.victim === human ? 1 : 0.3, at);
      if (e.type === 'bump') this.thud(own ? 1 : 0.35, at);
      if (e.type === 'block') this.bonk(own ? 0.55 : 0.12, at);
      if (e.type === 'parry') this.clang(own || e.from === myBody ? 1 : 0.3, at);
      if (e.type === 'table') {
        const side = (BALLROOM.tables[e.table]!.x / BALLROOM.width) * 1.4 - 0.7;
        if (e.stands) continue;
        this.crash(side, 0.8);
        this.crash(side, 3);
        this.thud(0.8, side);
      }
      if (e.type === 'out') this.leave(e.player === human || e.victim === human ? 1 : 0.45, pan(e.body), BALLROOM.exits[e.exit]!.side === 'top');
      if (e.type === 'back' && own) this.whoosh(0.6, at);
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
        // Czapka plaska o głowę, a druga leci na zostawione ciało. Cudze zamiany słychać tylko z daleka.
        const near = e.player === human || e.victim === human ? 0.9 : 0.25;
        if (this.effect('swap', near, { wet: 0.25, rate: 1.5 }) && this.effect('swap_land', near, { delay: 0.45 })) continue;
        this.hiss({ time: 0.5, volume: near * 0.5, from: 300, to: 2200, filter: 'bandpass', sharp: 1.2, attack: 0.2, wet: 0.35 });
        this.tone({ from: 260, to: 780, time: 0.4, type: 'sine', volume: near * 0.38, wet: 0.35 });
        this.hiss({ time: 0.12, volume: near * 0.8, from: 520, to: 160, delay: 0.45 });
      }
    }
  }

  /** Broń zdjęta ze stojaka. */
  pick(near = 1): void {
    this.tone({ from: 1250, to: 1180, time: 0.09, type: 'triangle', volume: near * 0.16 });
    this.hiss({ time: 0.06, volume: near * 0.3, from: 2400, filter: 'bandpass', sharp: 4 });
  }

  private windUp(state: SwapState, body: number, near: number, pan: number): void {
    const { key, windup } = weaponOf(state.bodies[body]!);
    if (key === 'champagne') {
      // Bulgocze coraz szybciej, aż puści korek.
      for (let i = 0; i < 6; i++) this.hiss({ time: 0.05, volume: near * (0.12 + i * 0.05), from: 500 + i * 130, filter: 'bandpass', sharp: 3, delay: (i * windup) / 60 / 6.5, pan });
      return;
    }
    if (key === 'hammer') this.tone({ from: 70, to: 130, time: windup / 60, type: 'triangle', volume: near * 0.3, pan });
    else if (key === 'sabre') this.hiss({ time: 0.16, volume: near * 0.45, from: 1600, to: 4600, filter: 'bandpass', sharp: 3, attack: 0.05, pan });
    else this.whoosh(near * (key === 'pan' ? 0.75 : 0.5), pan);
  }

  private strike(state: SwapState, body: number, near: number, pan: number): void {
    const { key } = weaponOf(state.bodies[body]!);
    if (key === 'hammer') {
      this.clunk(near, pan);
      this.tone({ from: 62, to: 30, time: 0.4, type: 'sine', volume: near, pan, wet: 0.4 });
      this.hiss({ time: 0.25, volume: near * 0.5, from: 900, to: 120, pan, wet: 0.3 });
    }
    if (key !== 'champagne') return;
    this.tone({ from: 240, to: 760, time: 0.07, type: 'sine', volume: near * 0.8, pan, wet: 0.35 });
    this.hiss({ time: 0.4, volume: near * 0.4, from: 5200, to: 1800, filter: 'highpass', delay: 0.03, pan, wet: 0.3 });
  }

  /** Każda broń trafia innym głosem: patelnia dzwoni, szabla świszczy, a młot wgniata. */
  private hurt(key: WeaponKey, near: number, pan: number): void {
    if (key === 'pan' || key === 'lid') {
      this.ring(near * (key === 'pan' ? 1 : 0.6), pan, key === 'pan' ? 392 : 520);
      return this.thud(near * 0.8, pan);
    }
    if (key === 'sabre') {
      this.hiss({ time: 0.08, volume: near * 0.5, from: 5200, to: 2200, filter: 'bandpass', sharp: 2, pan });
      return void this.effect('punch', near * 0.9, { pan, rate: 1.2 });
    }
    if (!this.effect('punch', near * 1.4, { pan, rate: key === 'champagne' ? 1.05 : 0.78, wet: 0.15 })) this.hiss({ time: 0.2, volume: near, from: 1500, to: 160, pan, wet: 0.25 });
    if (key !== 'champagne') this.thud(near * (key === 'hammer' ? 1 : 0.6), pan);
  }

  /** Dzwoniąca blacha. */
  private ring(near: number, pan: number, from: number): void {
    for (const [part, level, time] of [[1, 0.5, 0.5], [2.76, 0.3, 0.32], [5.4, 0.16, 0.18]] as const) this.tone({ from: from * part, to: from * part * 0.985, time, type: 'sine', volume: near * level, pan, wet: 0.3 });
    this.hiss({ time: 0.03, volume: near * 0.6, from: 2600, filter: 'bandpass', sharp: 1.5, pan });
  }

  /** Cios albo czapka odbija się od pokrywy. */
  private clang(near: number, pan: number): void {
    this.ring(near, pan, 660);
    this.hiss({ time: 0.12, volume: near * 0.4, from: 6200, filter: 'highpass', pan, wet: 0.3 });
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

import { Synth } from '../../ui/synth.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { kettleAt, middleOf, phaseOf } from '../sim/track.ts';
import { isRunning, results } from '../sim/race.ts';
import type { GameEvent, RunState, Track, TrapKind } from '../sim/types.ts';

/** Dalej niż tyle metrów nic nie słychać. */
const EARSHOT = 26;
/** Co tyle ticków generał stawia nogę. */
const STEP_TICKS = 11;
/** Co tyle ticków turkoczą koła kuchni. */
const RATTLE_TICKS = 16;

/** Dźwięki Toru pułapek. Własne zdarzenia słychać wyraźnie, cudze tym ciszej, im dalej. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_snow';
  protected override readonly ground = 'step_snow';
  private readonly track: Track;
  /** Przy kim stoi kamera, więc skąd się słucha. Null, gdy przy własnym generale. */
  listener: number | null = null;

  constructor(track: Track) {
    super();
    this.track = track;
  }

  /** Głośność i strona, z której dobiega dźwięk. Kamera zawsze patrzy w stronę mety, więc prawa ręka to rosnące y. */
  hear(state: RunState, human: number, x: number, y: number): { volume: number; pan: number } {
    const me = state.players[this.listener ?? human]!;
    const far = Math.hypot(x - me.x, y - me.y) / UNITS;
    return { volume: far > EARSHOT ? 0 : 0.6 * (1 - far / EARSHOT) ** 1.5, pan: (y - me.y) / UNITS / Math.max(4, far) };
  }

  /** Do wywołania po każdym ticku, także bez zdarzeń: stąd biorą się kroki, odliczanie i turkot kuchni. */
  onEvents(events: readonly GameEvent[], state: RunState, human: number): void {
    const me = state.players[human]!;
    const at = (player: number) => {
      const p = state.players[player]!;
      return player === human ? { volume: 1, pan: 0 } : this.hear(state, human, p.x, p.y);
    };
    for (const e of events) {
      if (e.type === 'go') this.whistle();
      if (e.type === 'raceOver') this.fanfare([523, 392], 0.13);
      if (e.type === 'over') this.finale(results(state).places[human]!, state.players.length);
      if (e.type === 'jump') {
        const { volume, pan } = at(e.player);
        if (volume > 0.2 && !this.effect('jump', volume * 0.5, { pan })) this.tone({ from: 220, to: 430, time: 0.13, type: 'sine', volume: volume * 0.45, pan });
      }
      if (e.type === 'shove') {
        const { volume, pan } = at(e.player);
        if (volume) this.whoosh(volume * 0.5, pan);
      }
      if (e.type === 'shoved') {
        const { volume: v, pan } = e.victim === human ? { volume: 1, pan: 0 } : at(e.player);
        if (!v) continue;
        this.thud(v * 0.9, pan);
      }
      if (e.type === 'ditch') {
        const { volume: v, pan } = at(e.player);
        if (!v) continue;
        // Zjazd po deskach i łupnięcie o dno
        if (this.effect('ditch_slide', v * 0.6, { pan }) && this.effect('ditch_land', v, { pan, delay: 0.3 })) continue;
        this.hiss({ time: 0.34, volume: v * 0.45, from: 1500, to: 380, filter: 'bandpass', sharp: 1.2, attack: 0.05, pan });
        this.tone({ from: 110, to: 42, time: 0.2, type: 'sine', volume: v, delay: 0.3, pan });
        this.hiss({ time: 0.12, volume: v * 0.8, from: 700, to: 180, delay: 0.3, pan });
      }
      if (e.type === 'sprung') {
        const middle = middleOf(this.track, state.traps[e.trap]!);
        const { volume, pan } = this.hear(state, human, middle.x, middle.y);
        if (e.kind !== 'mine') {
          if (volume) this.sprung(e.kind, volume, pan);
          continue;
        }
        const v = Math.min(1, volume * 1.7);
        if (!v || this.effect('mine_blast', v * 1.2, { pan, wet: 0.25 })) continue;
        this.hiss({ time: 0.05, volume: v * 0.5, from: 1500, filter: 'highpass', pan, wet: 0.5 });
        this.hiss({ time: 0.7, volume: v, from: 2600, to: 110, pan, wet: 0.8 });
        this.tone({ from: 130, to: 30, time: 0.5, type: 'sine', volume: v, pan, wet: 0.3 });
        // Spada to, co wyleciało w powietrze.
        for (let i = 0; i < 5; i++) this.hiss({ time: 0.05, volume: v * 0.16, from: 900 + i * 240, filter: 'bandpass', sharp: 2, delay: 0.45 + i * 0.09, pan });
      }
      if (e.type === 'caught') {
        const heard = at(e.victim);
        if (heard.volume) this.caught(e.kind, heard.volume, heard.pan);
        if (e.owner === human && e.victim !== human) for (const [i, from] of [660, 990].entries()) this.tone({ from, time: 0.12, volume: 0.42, delay: 0.12 + i * 0.08 });
      }
      if (e.type === 'finish') {
        if (e.player === human) this.fanfare(e.place === 1 ? [523, 659, 784, 1047] : [523, 659], 0.09);
        else if (!this.effect('finish', 0.35)) this.tone({ from: 1180, to: 1100, time: 0.07, type: 'sine', volume: 0.14 });
      }
      if (e.type === 'fired') {
        // Pstryk detonatora u tego, kto odpala, i alarm przy samej pułapce.
        if (e.player === human) for (let i = 0; i < 2; i++) this.tone({ from: 330 - i * 60, to: 120, time: 0.05, type: 'square', volume: 0.5, delay: i * 0.06 });
        const middle = middleOf(this.track, state.traps[e.trap]!);
        const { volume, pan } = this.hear(state, human, middle.x, middle.y);
        if (volume) for (let i = 0; i < 3; i++) this.tone({ from: 1240, to: 1180, time: 0.07, type: 'square', volume: volume * 0.45, delay: i * 0.15, pan });
      }
      if (e.type === 'refused' && e.player === human) this.tone({ from: 190, to: 140, time: 0.16, type: 'square', volume: 0.3 });
    }

    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) this.tone({ from: 587, time: 0.09, type: 'square', volume: 0.3 });
    if (state.phase !== 'race') return;
    this.rattle(state, human);
    if (!isRunning(me)) return;
    if (me.landedAt === state.tick) this.thud(0.35);
    // Skrzypienie śniegu pod butami
    if (me.z === 0 && state.tick % STEP_TICKS === 0 && Math.hypot(me.vx, me.vy) > RULES.runSpeed * 0.5) {
      this.step(0.16);
      this.hiss({ time: 0.1, volume: 0.07, from: 2300 + (state.tick % 2) * 500, to: 1500, filter: 'bandpass', sharp: 1.6, attack: 0.03, wet: 0 });
    }
  }

  private rattle(state: RunState, human: number): void {
    if (state.tick % RATTLE_TICKS) return;
    for (const trap of state.traps) {
      if (trap.kind !== 'kettle' || phaseOf(trap, state.tick) !== 'active') continue;
      const spot = kettleAt(this.track, trap, state.tick);
      const { volume, pan } = this.hear(state, human, (trap.col + 0.5) * this.track.cell, spot.y);
      if (volume > 0.3) this.tone({ from: 430, to: 300, time: 0.05, type: 'square', volume: (volume - 0.3) * 0.5, pan });
    }
  }

  /** Pułapka właśnie zadziałała, choć jeszcze nikogo nie złapała. */
  private sprung(kind: TrapKind, v: number, pan: number): void {
    if (kind === 'trapdoor') {
      for (let i = 0; i < 2; i++) this.tone({ from: 190, to: 70, time: 0.12, type: 'square', volume: v * 0.8, delay: i * 0.07, pan });
      this.hiss({ time: 0.2, volume: v * 0.8, from: 900, to: 200, pan });
    }
    if (kind === 'wire') for (let i = 0; i < 3; i++) this.tone({ from: 900 + i * 420, to: 1500 + i * 300, time: 0.09, type: 'triangle', volume: v * 0.35, delay: i * 0.03, pan });
    if (kind === 'ice') this.hiss({ time: 0.4, volume: v * 0.6, from: 1800, to: 4200, filter: 'bandpass', sharp: 3, attack: 0.08, pan });
    if (kind === 'kettle') this.tone({ from: 294, to: 280, time: 0.4, volume: v * 0.5, pan });
  }

  private caught(kind: TrapKind, volume: number, pan: number): void {
    // Wyrzucony w powietrze odlatuje z gwizdem.
    if (kind === 'mine') {
      if (this.effect('mine_fly', volume * 0.7, { pan })) return;
      this.hiss({ time: 0.5, volume: volume * 0.35, from: 500, to: 1900, filter: 'bandpass', sharp: 5, attack: 0.1, pan });
      this.thud(volume * 0.9, pan);
    }
    // Drut brzęczy, a mundur się drze.
    if (kind === 'wire') {
      for (let i = 0; i < 4; i++) this.tone({ from: 1900 - i * 260 + (i % 2) * 400, to: 1300 - i * 120, time: 0.14, type: 'triangle', volume: volume * 0.2, delay: i * 0.05, pan });
      this.hiss({ time: 0.22, volume: volume * 0.4, from: 2600, to: 1400, filter: 'bandpass', sharp: 1.5, attack: 0.02, delay: 0.05, pan });
    }
    if (kind === 'ice') {
      if (this.effect('ice_slip', volume * 0.7, { pan }) && this.effect('body_fall', volume, { pan, delay: 0.24 })) return;
      this.hiss({ time: 0.26, volume: volume * 0.45, from: 3200, to: 1700, filter: 'bandpass', sharp: 4, attack: 0.04, pan });
      this.tone({ from: 120, to: 45, time: 0.18, type: 'sine', volume, delay: 0.24, pan });
      this.hiss({ time: 0.1, volume: volume * 0.7, from: 700, to: 200, delay: 0.24, pan });
    }
    if (kind === 'kettle') {
      if (this.effect('kettle_bong', volume, { pan })) return;
      // Gar dzwoni kilkoma tonami naraz.
      for (const [i, from] of [294, 441, 703].entries()) this.tone({ from, to: from * 0.985, time: 0.7 - i * 0.15, volume: volume * (0.5 - i * 0.12), pan });
      this.bonk(volume * 0.8, pan);
      this.thud(volume * 0.7, pan);
    }
  }

  /** Gwizdek sierżanta na start. */
  private whistle(): void {
    if (this.effect('whistle', 0.7)) return;
    for (let i = 0; i < 6; i++) this.tone({ from: i % 2 ? 2350 : 2150, time: 0.075, type: 'sine', volume: 0.34, delay: i * 0.05 });
  }
}

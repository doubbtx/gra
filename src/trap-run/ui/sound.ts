import { Synth } from '../../ui/synth.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { ballAt, middleOf, phaseOf } from '../sim/track.ts';
import { isRunning, results } from '../sim/race.ts';
import type { GameEvent, RunState, Track, TrapKind } from '../sim/types.ts';
import type { View } from './world.ts';

/** Dalej niż tyle metrów nic nie słychać. */
const EARSHOT = 26;
/** Co tyle ticków generał stawia nogę. */
const STEP_TICKS = 11;
/** Co tyle ticków skrzypi łańcuch kotła. */
const RATTLE_TICKS = 16;

/** Dźwięki Toru pułapek. Własne zdarzenia słychać wyraźnie, cudze tym ciszej, im dalej. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_snow';
  protected override readonly ground = 'step_snow';
  /** Tor tej partii. */
  track: Track;
  /** Skąd się słucha, w jednostkach toru. `side` mówi, że kamera patrzy z boku, więc prawa ręka to rosnące x. */
  private ear = { x: 0, y: 0, side: false, reach: EARSHOT };

  constructor(track: Track) {
    super();
    this.track = track;
  }

  /** Uszy są tam, gdzie patrzy kamera. */
  listen(state: RunState, view: View): void {
    const at = state.players[view.player]!;
    const side = view.kind === 'lever';
    if (view.kind === 'tower' || view.kind === 'aim' || view.kind === 'finish') {
      const { tower } = this.track;
      this.ear = { x: tower.x + tower.w / 2, y: tower.y + tower.h / 2, side: false, reach: EARSHOT };
    } else this.ear = { x: at.x, y: at.y, side, reach: side ? EARSHOT * 1.5 : EARSHOT };
  }

  /** Głośność i strona, z której dobiega dźwięk. */
  hear(x: number, y: number): { volume: number; pan: number } {
    const { ear } = this;
    const far = Math.hypot(x - ear.x, y - ear.y) / UNITS;
    return { volume: far > ear.reach ? 0 : 0.6 * (1 - far / ear.reach) ** 1.5, pan: (ear.side ? x - ear.x : y - ear.y) / UNITS / Math.max(4, far) };
  }

  /** Do wywołania po każdym ticku, także bez zdarzeń: stąd biorą się kroki, odliczanie i skrzypienie łańcucha. */
  onEvents(events: readonly GameEvent[], state: RunState, human: number): void {
    const me = state.players[human]!;
    const at = (player: number) => {
      const p = state.players[player]!;
      return player === human ? { volume: 1, pan: 0 } : this.hear(p.x, p.y);
    };
    for (const e of events) {
      if (e.type === 'go') this.whistle();
      if (e.type === 'raceOver') this.fanfare([523, 392], 0.13);
      if (e.type === 'over') this.finale(results(state).places[human]!, state.players.length);
      if (e.type === 'jump') {
        const { volume, pan } = at(e.player);
        if (volume > 0.2 && !this.effect('jump', volume * 0.5, { pan, rate: 1 + e.flow * 0.08 })) this.tone({ from: 220 * (1 + e.flow * 0.12), to: 430 * (1 + e.flow * 0.12), time: 0.13, type: 'sine', volume: volume * 0.45, pan });
        // Własny skok w rytmie dzwoni coraz wyżej, więc trafienie słychać od razu.
        if (e.flow && e.player === human) this.tone({ from: 520 + e.flow * 130, time: 0.09, type: 'triangle', volume: 0.22 });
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
      if (e.type === 'slip') {
        const { volume, pan } = at(e.player);
        if (volume) this.slip(volume, pan);
      }
      if (e.type === 'storm') {
        const { tower } = this.track;
        const { volume } = this.hear(tower.x, tower.y + tower.h / 2);
        // Trąbkę na alarm słychać na całym poligonie, a wyważoną klapę tylko z bliska.
        if (!this.effect('storm_horn', 0.8, { wet: 0.25 })) this.fanfare([784, 784, 1047], 0.11);
        if (volume) this.effect('chair_crash', volume * 1.4);
      }
      if (e.type === 'thrown') {
        const { volume: v, pan } = e.victim === human ? { volume: 1, pan: 0 } : at(e.victim);
        this.whoosh(Math.max(0.3, v), pan);
        if (!this.effect('body_fall', v, { pan, delay: 0.55 })) this.thud(v, pan);
        if (e.player === human) for (const [i, from] of [660, 990].entries()) this.tone({ from, time: 0.12, volume: 0.42, delay: 0.12 + i * 0.08 });
      }
      if (e.type === 'picked') {
        const { volume, pan } = at(e.player);
        if (volume) this.effect('bullet_load', volume * 0.9, { pan });
        if (e.player === human) for (const [i, from] of [780, 1170].entries()) this.tone({ from, time: 0.1, volume: 0.34, delay: 0.1 + i * 0.08 });
      }
      if (e.type === 'lost') {
        const { volume, pan } = at(e.player);
        if (volume) this.effect('bullet_drop', volume, { pan });
      }
      if (e.type === 'delivered' && e.player === human) this.tone({ from: 990, time: 0.16, volume: 0.4, delay: 0.3 });
      if (e.type === 'kneel') {
        const { volume, pan } = at(e.player);
        if (volume) this.effect('sniper_bolt', volume * 0.8, { pan });
      }
      // Strzał słychać na całym poligonie, a upadek obok wieży z daleka.
      if (e.type === 'shot') this.effect(e.player === human ? 'sniper_old_shot' : 'shot_far', e.player === human ? 1 : 0.7, { wet: 0.3 });
      if (e.type === 'downed') {
        this.effect('body_fall', e.victim === human || e.player === human ? 1 : 0.4, { delay: 0.5 });
        if (e.player === human) for (const [i, from] of [660, 990, 1320].entries()) this.tone({ from, time: 0.12, volume: 0.42, delay: 0.2 + i * 0.08 });
      }
      if (e.type === 'back' && e.player === human) this.whoosh(0.4);
      if (e.type === 'held') this.fanfare([392, 523, 659], 0.13);
      if (e.type === 'sprung') {
        const middle = middleOf(this.track, state.traps[e.trap]!);
        const { volume, pan } = this.hear(middle.x, middle.y);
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
        if (e.owner === human) for (const [i, from] of [660, 990].entries()) this.tone({ from, time: 0.12, volume: 0.42, delay: 0.12 + i * 0.08 });
      }
      if (e.type === 'finish') {
        if (e.player === human) this.fanfare(e.place === 1 ? [523, 659, 784, 1047] : [523, 659], 0.09);
        else if (!this.effect('finish', 0.35)) this.tone({ from: 1180, to: 1100, time: 0.07, type: 'sine', volume: 0.14 });
      }
      if (e.type === 'fired') {
        // Pstryk detonatora u tego, kto odpala, i alarm przy samej pułapce.
        if (e.player === human && !this.effect('detonator', 0.9)) for (let i = 0; i < 2; i++) this.tone({ from: 330 - i * 60, to: 120, time: 0.05, type: 'square', volume: 0.5, delay: i * 0.06 });
        const middle = middleOf(this.track, state.traps[e.trap]!);
        const { volume, pan } = this.hear(middle.x, middle.y);
        if (volume && !this.effect('trap_alarm', volume * 1.2, { pan })) for (let i = 0; i < 3; i++) this.tone({ from: 1240, to: 1180, time: 0.07, type: 'square', volume: volume * 0.45, delay: i * 0.15, pan });
      }
      if (e.type === 'refused' && e.player === human) this.tone({ from: 190, to: 140, time: 0.16, type: 'square', volume: 0.3 });
    }

    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
    if (state.phase !== 'race') return;
    this.rattle(state);
    if (!isRunning(me) && !(me.place === 'tower' && state.stormAt >= 0)) return;
    if (me.landedAt === state.tick) this.thud(0.35);
    // Skrzypienie śniegu pod butami
    if (me.z === 0 && state.tick % STEP_TICKS === 0 && !me.downUntil && Math.hypot(me.vx, me.vy) > RULES.runSpeed * 0.4) {
      // Na wieży tupie się po deskach.
      if (me.place === 'tower') return void this.effect('step_parquet', 0.3);
      this.step(0.16, 0, human);
      this.hiss({ time: 0.1, volume: 0.07, from: 2300 + (state.tick % 2) * 500, to: 1500, filter: 'bandpass', sharp: 1.6, attack: 0.03, wet: 0 });
    }
  }

  private rattle(state: RunState): void {
    if (state.tick % RATTLE_TICKS) return;
    for (const trap of state.traps) {
      if (trap.kind !== 'ball' || phaseOf(trap, state.tick) !== 'active') continue;
      const spot = ballAt(this.track, trap, state.tick);
      const { volume, pan } = this.hear(spot.x, spot.y);
      if (volume > 0.2) this.tone({ from: 430, to: 300, time: 0.05, type: 'square', volume: (volume - 0.2) * 0.5, pan });
      if (volume > 0.2 && state.tick % 48 === 0 && !this.effect('kettle_swing', volume, { pan })) this.whoosh(volume * 0.8, pan);
    }
  }

  /** Pułapka właśnie zadziałała, choć jeszcze nikogo nie złapała. */
  private sprung(kind: TrapKind, v: number, pan: number): void {
    if (kind === 'trapdoor' && !this.effect('trapdoor', v * 1.2, { pan })) {
      for (let i = 0; i < 2; i++) this.tone({ from: 190, to: 70, time: 0.12, type: 'square', volume: v * 0.8, delay: i * 0.07, pan });
      this.hiss({ time: 0.2, volume: v * 0.8, from: 900, to: 200, pan });
    }
    if (kind === 'ice' && !this.effect('ice_freeze', v * 1.2, { pan })) this.hiss({ time: 0.4, volume: v * 0.6, from: 1800, to: 4200, filter: 'bandpass', sharp: 3, attack: 0.08, pan });
    if (kind === 'ball' && !this.effect('kettle_swing', v * 1.2, { pan })) this.tone({ from: 294, to: 280, time: 0.4, volume: v * 0.5, pan });
    if ((kind === 'bridge' || kind === 'stones') && !this.effect('bridge_break', v * 1.4, { pan, wet: 0.2 })) this.clunk(v, pan);
    // Trzy bale spadają jeden po drugim.
    if (kind === 'logs') for (let i = 0; i < RULES.logCount; i++) {
      const delay = (i * RULES.logGapTicks) / TICKS_PER_SECOND;
      if (!this.effect('log_roll', v * 1.2, { pan, delay })) this.tone({ from: 150, to: 52, time: 0.22, type: 'sine', volume: v * 1.2, delay, pan });
    }
  }

  private slip(volume: number, pan: number): void {
    if (this.effect('ice_slip', volume * 0.7, { pan }) && this.effect('body_fall', volume, { pan, delay: 0.24 })) return;
    this.hiss({ time: 0.26, volume: volume * 0.45, from: 3200, to: 1700, filter: 'bandpass', sharp: 4, attack: 0.04, pan });
    this.tone({ from: 120, to: 45, time: 0.18, type: 'sine', volume, delay: 0.24, pan });
    this.hiss({ time: 0.1, volume: volume * 0.7, from: 700, to: 200, delay: 0.24, pan });
  }

  private caught(kind: TrapKind, volume: number, pan: number): void {
    // Wyrzucony w powietrze odlatuje z gwizdem.
    if (kind === 'mine') {
      if (this.effect('mine_fly', volume * 0.7, { pan }) && this.effect('cloth_rip', volume * 0.5, { pan, delay: 0.1 })) return;
      this.hiss({ time: 0.5, volume: volume * 0.35, from: 500, to: 1900, filter: 'bandpass', sharp: 5, attack: 0.1, pan });
      this.thud(volume * 0.9, pan);
    } else if (kind === 'ball') {
      if (this.effect('kettle_bong', volume, { pan })) return;
      // Gar dzwoni kilkoma tonami naraz.
      for (const [i, from] of [294, 441, 703].entries()) this.tone({ from, to: from * 0.985, time: 0.7 - i * 0.15, volume: volume * (0.5 - i * 0.12), pan });
      this.bonk(volume * 0.8, pan);
      this.thud(volume * 0.7, pan);
    } else if (kind === 'logs') {
      this.clunk(volume * 0.8, pan);
      this.thud(volume, pan);
    } else if (!this.effect('ditch_slide', volume * 0.6, { pan }) || !this.effect('ditch_land', volume, { pan, delay: 0.3 })) this.thud(volume, pan);
  }

  /** Gwizdek sierżanta na start. */
  private whistle(): void {
    if (this.effect('whistle', 0.7)) return;
    for (let i = 0; i < 6; i++) this.tone({ from: i % 2 ? 2350 : 2150, time: 0.075, type: 'sine', volume: 0.34, delay: i * 0.05 });
  }
}

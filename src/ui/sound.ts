import { standings } from '../sim/match.ts';
import type { Arena, GameEvent, MatchState } from '../sim/types.ts';
import type { Scene } from './effects.ts';
import { Synth } from './synth.ts';

/** Co ile jednostek drogi słychać krok. */
const STRIDE = 74;
/** Z większej odległości kroków nie słychać. */
const STEP_REACH = 380;

/** Dźwięki Jednego naboju. */
export class Sound extends Synth {
  protected override scene: Scene = 'amb_yard';
  protected override readonly music = 'music_fight';
  protected override ground: 'step_yard' | 'step_concrete' = 'step_yard';
  private walked: number[] = [];

  /** W Magazynie buczą świetlówki, a pod butami jest beton. */
  place(look: Arena['look']): void {
    this.scene = look === 'depot' ? 'amb_store' : look === 'station' ? 'amb_station' : 'amb_yard';
    this.ground = look === 'depot' ? 'step_concrete' : 'step_yard';
    this.settle();
  }

  /** Jak blisko ucha: 1 tuż obok, 0 na drugim końcu placu. */
  private near(state: MatchState, human: number, x: number, y: number): number {
    const me = state.players[human]!;
    return Math.max(0, 1 - Math.hypot(x - me.x, y - me.y) / 1500);
  }

  private side(state: MatchState, human: number, yaw: number, x: number, y: number): number {
    const me = state.players[human]!;
    const d = Math.max(60, Math.hypot(x - me.x, y - me.y));
    return (-(x - me.x) * Math.sin(yaw) + (y - me.y) * Math.cos(yaw)) / d;
  }

  /** Własne zdarzenia słychać wyraźnie, cudze tym ciszej i bardziej głucho, im dalej. */
  onEvents(events: readonly GameEvent[], state: MatchState, human: number, yaw: number): void {
    const near = (x: number, y: number) => this.near(state, human, x, y);
    const side = (x: number, y: number) => this.side(state, human, yaw, x, y);
    for (const e of events) {
      if (e.type === 'start') this.opening();
      if (e.type === 'over') this.finale(standings(state).find((s) => s.player === human)!.place, state.players.length);
      if (e.type === 'click' && e.player === human && !this.effect('gun_empty', 0.7)) {
        this.tone({ from: 1900, to: 1200, time: 0.025, type: 'square', volume: 0.12 });
        this.tone({ from: 1300, to: 800, time: 0.035, type: 'square', volume: 0.12, delay: 0.05 });
      }
      if (e.type === 'shot') {
        const own = e.player === human;
        const k = own ? 1 : near(e.x, e.y);
        this.gunshot(own ? 0.95 : 0.12 + 0.6 * k * k, own ? 1 : k * k, own ? 0 : side(e.x, e.y));
      }
      if (e.type === 'bounce') {
        const k = near(e.x, e.y);
        this.ricochet(0.08 + 0.5 * k * k, side(e.x, e.y));
      }
      if (e.type === 'tackle') {
        const k = near(e.x, e.y);
        this.thud(0.1 + 0.75 * k * k, side(e.x, e.y));
        this.grunt(e.player, 'effort', e.player === human ? 0.6 : 0.4 * k * k, side(e.x, e.y));
      }
      if (e.type === 'hit') {
        const mine = e.shooter === human || e.victim === human;
        const k = near(e.x, e.y);
        const v = mine ? 0.8 : 0.08 + 0.5 * k * k;
        const pan = e.victim === human ? 0 : side(e.x, e.y);
        this.thud(v, pan);
        this.effect('body_fall', v, { pan, delay: 0.3 });
        this.grunt(e.victim, 'hit', v, pan);
        // Garnek na głowie dostaje osobno. Po tym dźwięku poznajesz własne trafienie bez patrzenia.
        this.bonk(mine ? 0.75 : v * 0.6, pan);
      }
      if (e.type === 'knock') {
        const mine = e.shooter === human || e.victim === human;
        const v = mine ? 0.5 : 0.06 + 0.3 * near(e.x, e.y);
        if (this.effect('hats_fall', v * 1.5, { pan: side(e.x, e.y) })) continue;
        for (let i = 0; i < Math.min(4, e.count); i++) this.tone({ from: 330 - i * 30, to: 210, time: 0.07, type: 'sine', volume: v, delay: i * 0.06, pan: side(e.x, e.y) });
      }
      // Najpierw nabój stuka o magnes, a potem wchodzi do lufy.
      const magnet = e.type === 'bullet' && e.player === human && state.players[human]!.magnet && this.effect('magnet_catch', 0.9);
      if (e.type === 'bullet' && e.player === human && !this.effect('bullet_load', 1, { delay: magnet ? 0.12 : 0 })) {
        // Metal o metal: nabój wchodzi do lufy, zamek się domyka.
        this.hiss({ time: 0.05, volume: 0.35, from: 2600, filter: 'bandpass', sharp: 5 });
        this.tone({ from: 1450, to: 1300, time: 0.05, type: 'triangle', volume: 0.16 });
        this.hiss({ time: 0.07, volume: 0.5, from: 1500, filter: 'bandpass', sharp: 4, delay: 0.11 });
        this.tone({ from: 760, to: 520, time: 0.07, type: 'triangle', volume: 0.25, delay: 0.11 });
      }
      if (e.type === 'hat' && e.player === human) {
        // Każda następna czapka brzmi wyżej.
        const step = 2 ** (Math.min(12, state.players[human]!.hats.length) / 12);
        if (this.effect('hat_pick', 1, { rate: step })) continue;
        this.tone({ from: 330 * step, to: 494 * step, time: 0.12, volume: 0.35 });
        this.hiss({ time: 0.06, volume: 0.2, from: 900 });
      }
      if (e.type === 'charge') {
        const p = state.players[e.player]!;
        const k = e.player === human ? 1 : near(p.x, p.y);
        if (k > 0.6) this.whoosh(0.7 * k * k, e.player === human ? 0 : side(p.x, p.y));
      }
    }
    // Nabój wytrącony komuś z ręki brzęka o beton i zdradza, gdzie leży.
    for (const b of state.bullets) if (b.looseSince === state.tick && b.shooter < 0 && state.tick) this.effect('bullet_drop', 0.7 * near(b.x, b.y) ** 2, { pan: side(b.x, b.y), delay: 0.25 });
    this.steps(state, human, yaw);
  }

  /** Kroki. Cudze zdradzają, że ktoś podchodzi od tyłu. */
  private steps(state: MatchState, human: number, yaw: number): void {
    const me = state.players[human]!;
    for (const p of state.players) {
      const speed = p.alive && state.tick >= p.stunnedUntil && state.tick >= p.chargeUntil ? Math.hypot(p.vx, p.vy) : 0;
      if (speed < 0.8) {
        this.walked[p.id] = STRIDE * 0.7;
        continue;
      }
      const walked = (this.walked[p.id] ?? 0) + speed;
      this.walked[p.id] = walked % STRIDE;
      if (walked < STRIDE) continue;
      if (p.id === human) {
        this.step(0.1, 0, human);
        if (p.magnet) this.effect('magnet_clink', 0.14);
      } else {
        const k = 1 - Math.hypot(p.x - me.x, p.y - me.y) / STEP_REACH;
        if (k > 0) this.step(0.42 * k * k, this.side(state, human, yaw, p.x, p.y), p.id);
        // Magnes ze sklepu dzwoni o guziki i słychać go z dwa razy dalej niż kroki.
        const far = 1 - Math.hypot(p.x - me.x, p.y - me.y) / (STEP_REACH * 2);
        if (far > 0 && p.magnet) this.effect('magnet_clink', 0.6 * far, { pan: this.side(state, human, yaw, p.x, p.y) });
      }
    }
  }
}

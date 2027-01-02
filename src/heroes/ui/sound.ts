import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, LASER, MAGNET, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import { ENDS } from '../data/ends.ts';
import { isFinishing } from '../sim/grapple.ts';
import { RULES } from '../data/rules.ts';
import { gap, has, isBig, isRunning, placesOf, powerOf } from '../sim/heroes.ts';
import type { Vec } from '../sim/town.ts';
import type { GameEvent, HeroesState, Player } from '../sim/types.ts';
import { BEATS } from './ends.ts';

const CASTS: Partial<Record<number, Effect>> = { [FIST]: 'hero_fist', [CLAP]: 'hero_swing_heavy', [SPEED]: 'hero_speed', [BLINK]: 'hero_jump', [MAGNET]: 'hero_pull', [GHOST]: 'hero_hide', [REWIND]: 'hero_rewind', [THIEF]: 'hero_swing', [LASER]: 'hero_laser', [TOSS]: 'hero_throw', [BALL]: 'hero_ball', [ARMS]: 'hero_arms', [GIANT]: 'hero_grow', [TWINS]: 'hero_twins', [REGROW]: 'hero_regrow' };
/** Poniżej tej siły serce słychać samo. */
const WEAK = 0.25;

/** Dźwięki Nadgenerałów. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_city';
  protected override readonly music = 'music_hero';
  private crashed = -99;
  private dashed = -999;
  /** Czy cios jest już naładowany, czy zostało mało siły i kto był w powietrzu, kogo trzymał i kto był Kolosem. */
  private charged = false;
  private weak = false;
  private power = true;
  private readonly pulled = new Set<number>();
  private strode = 0;
  /** Do którego ticku zagrały już trzaski wykończeń. */
  private beaten = 0;

  onEvents(events: readonly GameEvent[], human: number, state: HeroesState): void {
    const me = state.players[human]!;
    const place = (spot: Vec) => {
      const flat = Math.sqrt(me.ax * me.ax + me.ay * me.ay) || 1;
      const d = gap(me, spot);
      return { near: Math.max(0, 1 - d / 85), pan: d < 3 ? 0 : Math.max(-0.8, Math.min(0.8, ((spot.x - me.x) * me.ay - (spot.y - me.y) * me.ax) / flat / 30)) };
    };
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'half') this.effect('jingle_round', 0.6);
      if (e.type === 'start') {
        this.effect('shift_bell', 0.5);
        this.effect('hero_takeoff', 0.7, { delay: 0.2 });
      }
      if (e.type === 'break' && state.tick - this.crashed > 5) {
        this.crashed = state.tick;
        const { near, pan } = place(e);
        this.effect(e.count > 5 ? 'hero_collapse' : e.count > 2 ? 'hero_wall' : 'hero_chunk', (e.count > 2 ? 0.8 : 0.6) * near * near, { pan, wet: 0.2 });
        if (e.count > 1) this.effect('hero_glass', 0.45 * near * near, { pan });
      }
      if (e.type === 'smash' || e.type === 'pop') {
        const { near, pan } = place(e);
        this.effect(e.type === 'pop' ? 'hero_twin_pop' : e.car ? 'hero_car' : 'hero_smash', 0.8 * near, { pan });
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const byMe = 'by' in e && e.by === human;
      const { near, pan } = place(state.players[e.player]!);
      const loud = mine || byMe ? 1 : near * near * near * 0.5;
      if (e.type === 'pick' && mine) this.effect('hero_pick', 0.8);
      if (e.type === 'swing') this.effect(e.heavy ? 'hero_swing_heavy' : 'hero_swing', (mine ? 0.55 : 0.35 * near) * (e.heavy ? 1.2 : 1), { pan });
      if (e.type === 'dash' && !mine) this.effect('hero_dash', 0.25 * near, { pan });
      if (e.type === 'hit') {
        this.effect(e.heavy ? 'hero_heavy' : 'hero_punch', (e.heavy ? 0.9 : 0.75) * loud, { pan, wet: e.heavy ? 0.2 : 0.08 });
        if (e.heavy) this.grunt(e.player, 'hit', 0.7 * loud, pan);
      }
      if (e.type === 'seize') this.effect('hero_seize', 0.75 * loud, { pan });
      if (e.type === 'hurl') this.effect('hero_hurl', 0.85 * loud, { pan });
      if (e.type === 'hurl') this.grunt(e.player, 'flight', 0.7 * loud, pan);
      if (e.type === 'free') this.effect('hero_free', 0.7 * loud, { pan });
      if (e.type === 'clash') this.effect('hero_clash', 0.85 * Math.max(near, loud), { pan, wet: 0.2 });
      if (e.type === 'bowl') this.effect('hero_bowl', 0.8 * loud, { pan });
      if (e.type === 'through') this.effect('hero_through', 0.85 * Math.max(near * 0.6, loud), { pan });
      if (e.type === 'recover') this.effect('hero_recover', 0.6 * loud, { pan });
      if (e.type === 'revenge' && mine) this.effect('hero_revenge', 0.6, { delay: 0.5 });
      if (e.type === 'clash') this.grunt(e.player, 'effort', 0.5 * loud, pan);
      if (e.type === 'crater') this.effect('hero_crater', 0.9 * Math.max(near * 0.7, loud), { pan });
      if (e.type === 'ko') {
        // Wykończenie z bliska ma własne trzaski, a tu słychać tylko lot za horyzont.
        if (e.end < 0) this.effect('hero_out', 0.85 * Math.max(near * 0.5, loud), { pan, wet: 0.3 });
        else this.effect(ENDS[e.end]!.key === 'crush' ? 'hero_out' : 'gore_splat', 0.7 * loud, { pan, delay: ENDS[e.end]!.key === 'crush' ? 0 : 0.5 });
        if (byMe) this.effect('cue_kill', 0.5, { delay: 0.25 });
        if (e.by >= 0) this.grunt(e.by, 'laugh', byMe ? 0.6 : 0.5 * loud, pan);
      }
      if (e.type === 'land') this.effect('hero_return', mine ? 0.8 : 0.6 * near, { pan });
      if (e.type === 'soup' && mine) this.effect('hero_soup', 0.8);
      if (e.type === 'crash') this.effect('hero_wall', 0.7 * Math.max(near, loud), { pan });
      if (e.type === 'power' && CASTS[e.power]) this.effect(CASTS[e.power]!, mine ? 0.7 : 0.45 * near, { pan });
      if (e.type === 'blast') this.effect(e.power === CLAP ? 'hero_clap' : 'hero_heavy', mine ? 0.85 : 0.7 * near, { pan, wet: 0.2 });
      if (e.type === 'steal') this.effect('hero_steal', 0.8 * loud, { pan });
    }
  }

  /** Dźwięki, które trwają: pęd, laser i spadanie. Trzeba wołać w każdej klatce. */
  flight(state: HeroesState, human: number): void {
    const me = state.players[human]!;
    if (state.phase !== 'play') return;
    if (me.dashed !== this.dashed) {
      this.dashed = me.dashed;
      if (state.tick - me.dashed >= 0 && state.tick - me.dashed < 6) this.effect('hero_dash', 0.5);
    }
    const speed = Math.sqrt(me.vx * me.vx + me.vy * me.vy + me.vz * me.vz);
    const fast = isRunning(state, me) || speed > 0.9;
    if (me.how === 'drop' || me.how === 'flung') this.hum('lot', 'hero_fall', 0.4);
    else if (me.how !== 'gone') this.hum('lot', fast ? 'hero_fast' : 'hero_flight', Math.min(0.34, 0.06 + speed * 0.18), 0.85 + speed * 0.2);
    this.body(me, state.tick);
    const last = Math.min(this.beaten, state.tick);
    this.beaten = state.tick;
    state.players.forEach((p, id) => {
      if (!isFinishing(p)) return;
      const q = state.players[p.hold]!;
      const { key, ticks } = ENDS[p.end]!;
      const near = id === human || p.hold === human ? 1 : Math.max(0, 1 - gap(me, q) / 60) ** 2 * 0.7;
      for (const { at, sound, rate = 1, loud = 1 } of BEATS[key]) {
        const due = q.since + 1 + Math.round(at * ticks);
        if (due > last && due <= state.tick) this.effect(sound, 0.8 * near * loud, { rate, wet: 0.2 });
      }
    });
    state.players.forEach((p, id) => {
      const near = id === human ? 1 : 0.7 * Math.max(0, 1 - gap(me, p) / 60);
      if (!near) return;
      const power = powerOf(state, p);
      if (power === LASER && state.tick - p.on <= 2) this.hum(`laser${id}`, 'hero_beam', 0.5 * near);
      if (has(state, p, BALL)) this.hum(`kula${id}`, 'hero_cannonball', 0.5 * near);
      // Magnes i gumowe ręce słychać drugi raz, gdy puszczają.
      const pulls = state.players.some((q) => q.tow === id);
      if (!pulls && this.pulled.has(id)) this.effect(power === ARMS ? 'hero_snap' : 'hero_push', 0.6 * near);
      if (pulls) this.pulled.add(id);
      else this.pulled.delete(id);
      if (isBig(state, p) && id === human && p.z < 2 && state.tick - this.strode > 26 && Math.abs(p.vx) + Math.abs(p.vy) > 0.1) {
        this.strode = state.tick;
        this.effect('hero_giant_step', 0.7);
      }
    });
  }

  /** Ładowanie ciosu i resztka sił. */
  private body(me: Player, tick: number): void {
    const full = me.charge >= RULES.heavy.most;
    if (me.charge > 6 && !full) this.hum('cios', 'hero_charge', 0.35, 0.8 + (0.5 * me.charge) / RULES.heavy.most);
    if (full && !this.charged) this.effect('hero_charged', 0.6);
    this.charged = full;
    const ready = me.ready > 0 && tick >= me.ready;
    if (ready && !this.power && me.how === 'fly') this.effect('cue_ready', 0.4);
    this.power = ready;
    const weak = me.how !== 'gone' && me.hp > 0 && me.hp < RULES.hp * WEAK;
    if (weak && !this.weak) this.effect('hero_last', 0.7);
    this.weak = weak;
  }
}

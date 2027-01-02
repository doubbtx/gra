import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import { ARMS, BALL, BLINK, CLAP, FIST, GHOST, GIANT, LASER, MAGNET, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import { END, ENDS } from '../data/ends.ts';
import { isFinishing } from '../sim/grapple.ts';
import { RULES } from '../data/rules.ts';
import { gap, has, isBig, isRunning, placesOf, powerOf } from '../sim/heroes.ts';
import { look as rayTown, type Vec } from '../sim/town.ts';
import type { GameEvent, HeroesState, Player } from '../sim/types.ts';
import { BEATS } from './ends.ts';
import { HURL } from './endsByPower.ts';

const CASTS: Partial<Record<number, Effect>> = { [FIST]: 'hero_fist', [CLAP]: 'hero_swing_heavy', [SPEED]: 'hero_speed', [BLINK]: 'hero_jump', [MAGNET]: 'hero_pull', [GHOST]: 'hero_hide', [REWIND]: 'hero_rewind', [THIEF]: 'hero_swing', [LASER]: 'hero_laser', [TOSS]: 'hero_throw', [BALL]: 'hero_ball', [ARMS]: 'hero_arms', [GIANT]: 'hero_grow', [TWINS]: 'hero_twins', [REGROW]: 'hero_regrow' };
/** Poniżej tej siły serce słychać samo. */
const WEAK = 0.25;

/**
 * Dźwięki Nadgenerałów. Autor: „takie wymuszone, jakby były za krótkie”. Nagrania ciosów trwają po 0,2 s, więc każdy
 * cios to dwie warstwy (trzask i głuche uderzenie ciała), zagrane trochę wolniej, za każdym razem w innym tempie i z pogłosem ulicy.
 */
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

  /** Odgłos bójki: `slow` to tempo, mniej znaczy ciężej i dłużej. */
  private knock(name: Effect, volume: number, pan: number, slow = 0.88, wet = 0.3, delay = 0): void {
    if (volume > 0.05) this.effect(name, volume, { pan, wet, delay, rate: slow * (0.94 + Math.random() * 0.12) });
  }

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
      if (e.type === 'break' && state.tick - this.crashed > 14) {
        this.crashed = state.tick;
        const { near, pan } = place(e);
        const far = near * near * near;
        this.knock(e.count > 5 ? 'hero_collapse' : e.count > 2 ? 'hero_wall' : 'hero_chunk', (e.count > 2 ? 0.85 : 0.5) * far, pan, 0.9);
        if (e.count > 2) this.knock('hero_glass', 0.4 * far, pan, 0.95, 0.3, 0.06);
      }
      if (e.type === 'smash' || e.type === 'pop') {
        const { near, pan } = place(e);
        this.knock(e.type === 'pop' ? 'hero_twin_pop' : e.car ? 'hero_car' : 'hero_smash', 0.8 * near * near, pan, 0.92);
        continue;
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const byMe = 'by' in e && e.by === human;
      const { near, pan } = place(state.players[e.player]!);
      const loud = mine || byMe ? 1 : near * near * near * 0.5;
      if (e.type === 'pick' && mine) this.effect('hero_pick', 0.8);
      // Cudze zamachy słychać tylko tuż obok. Przy ośmiu osobach jeden ciągły świst zagłuszał same trafienia.
      if (e.type === 'swing') this.knock(e.heavy ? 'hero_swing_heavy' : 'hero_swing', mine ? (e.heavy ? 0.55 : 0.34) : 0.3 * near ** 5, pan, e.heavy ? 0.9 : 0.84, 0.16);
      if (e.type === 'dash' && !mine) this.knock('hero_dash', 0.25 * near ** 4, pan, 0.9);
      if (e.type === 'hit') {
        this.knock(e.heavy ? 'hero_heavy' : 'hero_punch', (e.heavy ? 0.95 : 0.7) * loud, pan, e.heavy ? 0.8 : 0.86, e.heavy ? 0.45 : 0.28);
        this.knock('body_thud', (e.heavy ? 0.7 : 0.38) * loud, pan, e.heavy ? 0.72 : 0.95, 0.3, 0.015);
        if (e.heavy) this.knock('hero_dash', 0.4 * loud, pan, 0.7, 0.4, 0.1);
        if (e.heavy) this.grunt(e.player, 'hit', 0.7 * loud, pan);
      }
      if (e.type === 'seize') this.knock('hero_seize', 0.75 * loud, pan);
      if (e.type === 'hurl') this.knock('hero_hurl', 0.85 * loud, pan, 0.85);
      if (e.type === 'hurl') this.grunt(e.player, 'flight', 0.7 * loud, pan);
      if (e.type === 'free') this.knock('hero_free', 0.7 * loud, pan);
      if (e.type === 'clash') this.knock('hero_clash', 0.9 * Math.max(near * near, loud), pan, 0.82, 0.5);
      if (e.type === 'bowl') this.knock('hero_bowl', 0.8 * loud, pan);
      if (e.type === 'through') this.knock('hero_through', 0.85 * Math.max(near * near * 0.6, loud), pan, 0.88, 0.35);
      if (e.type === 'recover') this.knock('hero_recover', mine ? 0.45 : 0.25 * near ** 5, pan, 0.9, 0.2);
      if (e.type === 'revenge' && mine) this.effect('hero_revenge', 0.6, { delay: 0.5 });
      if (e.type === 'clash') this.grunt(e.player, 'effort', 0.5 * loud, pan);
      if (e.type === 'crater') this.knock('hero_crater', 0.95 * Math.max(near * near * 0.7, loud), pan, 0.8, 0.45);
      if (e.type === 'ko') {
        // Wykończenie z bliska ma własne trzaski, a tu słychać tylko lot za horyzont.
        if (e.end < 0) this.knock('hero_out', 0.85 * Math.max(near * near * 0.5, loud), pan, 0.85, 0.5);
        else this.ending(state, e, 0.7 * loud, pan);
        if (byMe) this.effect('cue_kill', 0.5, { delay: 0.25 });
        if (e.by >= 0) this.grunt(e.by, 'laugh', byMe ? 0.6 : 0.5 * loud, pan);
      }
      if (e.type === 'land') this.knock('hero_return', mine ? 0.8 : 0.5 * near ** 3, pan, 0.88, 0.35);
      if (e.type === 'soup' && mine) this.effect('hero_soup', 0.8);
      if (e.type === 'crash') this.knock('hero_wall', 0.75 * Math.max(near ** 3, loud), pan, 0.85, 0.35);
      if (e.type === 'power' && CASTS[e.power]) this.knock(CASTS[e.power]!, mine ? 0.7 : 0.45 * near ** 3, pan, 0.92);
      if (e.type === 'blast') this.knock(e.power === CLAP ? 'hero_clap' : 'hero_heavy', mine ? 0.85 : 0.7 * near ** 3, pan, 0.82, 0.45);
      if (e.type === 'steal') this.effect('hero_steal', 0.8 * loud, { pan });
    }
  }

  /** Co słychać po punktach za wykończenie. */
  private ending(state: HeroesState, e: Extract<GameEvent, { type: 'ko' }>, volume: number, pan: number): void {
    const { key } = ENDS[e.end]!;
    const by = state.players[e.by];
    // Rzucony jak młot leci za horyzont albo w ścianę.
    const wall = key === 'hammer' && by ? rayTown(state, state.players[e.player]!, { x: by.ax, y: by.ay, z: 0 }, HURL.reach) : null;
    if (key === 'crush' || key === 'hammer') this.effect('hero_out', volume, { pan });
    if (wall) this.effect('gore_shape', volume * 1.2, { pan, delay: wall.far / HURL.speed });
    else if (key === 'eyes') this.effect('body_thud', volume * 0.6, { pan, delay: 0.75, rate: 0.9 });
    else if (key !== 'crush' && key !== 'hammer') this.effect('gore_splat', volume, { pan, delay: 0.5 });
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
        if (due > last && due <= state.tick) this.effect(sound, 0.9 * near * loud, { rate: rate * (0.86 + Math.random() * 0.08), wet: 0.3 });
      }
    });
    state.players.forEach((p, id) => {
      const near = id === human ? 1 : 0.7 * Math.max(0, 1 - gap(me, p) / 60);
      if (!near) return;
      const power = powerOf(state, p);
      if ((power === LASER && state.tick - p.on <= 2) || (isFinishing(p) && p.end === END.eyes && state.tick - state.players[p.hold]!.since < ENDS[END.eyes]!.ticks * 0.8)) this.hum(`laser${id}`, 'hero_beam', 0.5 * near);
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

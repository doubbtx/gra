import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import type { Scene } from '../../ui/effects.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { DARK } from '../data/things.ts';
import { placesOf, seekersOf, seeks as seeksNow } from '../sim/junk.ts';
import { placeOf, stashOf } from '../sim/stash.ts';
import type { GameEvent, JunkState } from '../sim/types.ts';

const STRIDE = 1.25;
/** Czym schowany się zdradza, gdy nie wytrzyma. */
const SLIPS: readonly Effect[]=['hiccup','tummy','effort','hide_sneeze','hide_giggle','hide_fart'];
/** Jak brzmi rozpadający się grat, w kolejności z `KINDS`. */
const BREAKS: readonly Effect[] = ['part_heavy', 'fence_crush', 'sack_burst', 'body_thud', 'kettle_swing', 'chair_crash', 'kettle_bong', 'toilet_break', 'bust_break', 'kettle_swing', 'cardboard_fall', 'table_break', 'part_heavy', 'sack_burst', 'chair_crash'];
/** Tło i podłoga, w kolejności z `PLACES`. */
const SCENES: readonly Scene[] = ['amb_store', 'amb_canteen', 'amb_office', 'amb_night'];
const FLOORS = ['step_concrete', 'step_concrete', 'step_parquet', 'step_concrete'] as const;
/** Co słychać, gdy podnosi się łup, w kolejności z `LOOT`. */
const PICKS: readonly Effect[] = ['pack_bottle', 'can_grab', 'pack_soft'];

/** Dźwięki magazynu. Hałas dobiega z tej strony, z której naprawdę jest schowany, więc słuch pomaga szukać. */
export class Sound extends Synth {
  protected override scene: Scene = 'amb_store';
  protected override readonly music = 'music_sneak';
  protected override ground: (typeof FLOORS)[number] = 'step_concrete';
  /** Dokąd patrzy gracz, żeby wiedzieć, co jest po lewej, a co po prawej. */
  yaw = 0;
  private walked = 0;
  private stalked: number[] = [];

  /** Inne miejsce, więc i inne tło. */
  place(state: JunkState): void {
    const site = placeOf(state.stash);
    this.ground = FLOORS[site]!;
    if (this.scene === SCENES[site]) return;
    this.scene = SCENES[site]!;
    this.settle();
  }

  /** Głośność i strona dla dźwięku z danego miejsca. */
  private from(state: JunkState, human: number, x: number, y: number): { loud: number; pan: number } {
    const me = state.players[human]!;
    const [dx, dy] = [x - me.x, y - me.y];
    const far = Math.hypot(dx, dy);
    const side = far > 0.3 ? (-dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw)) / far : 0;
    return { loud: Math.max(0.15, 1 - far / 17), pan: Math.max(-0.85, Math.min(0.85, side * Math.min(1, far / 2))) };
  }

  onEvents(events: readonly GameEvent[], human: number, state: JunkState): void {
    const seeks = seeksNow(state, human);
    const { things } = stashOf(state.stash);
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'round') {
        this.effect('jingle_round', 0.6);
        if (placeOf(state.stash) === DARK) this.effect('hall_dark', 0.7, { delay: 0.5 });
      }
      if (e.type === 'hunt') {
        this.effect('depot_door', 0.7);
        this.effect('bullet_load', 0.7, { delay: 0.35 });
      }
      if (e.type === 'show') this.effect('shift_bell', 0.6);
      if (!('player' in e)) continue;
      const p = state.players[e.player]!;
      const { loud, pan } = this.from(state, human, p.x, p.y);
      const mine = e.player === human;
      if (e.type === 'change' && (mine || !(seeks && state.phase === 'hide'))) this.effect('prop_change', (mine ? 0.5 : 0.25) * loud, { pan });
      if (e.type === 'noise') {
        if (!e.own) this.effect(SLIPS[p.noise % SLIPS.length]!, 0.95 * loud, { pan });
        else this.effect('cheeky_whistle',.7*loud,{pan});
        if (e.paid && mine) this.effect('coins', 0.5, { delay: 0.3 });
      }
      if (e.type === 'shot') {
        this.effect(mine ? 'pellet_shot' : 'shot_far', mine ? 0.7 : 0.9 * loud, { pan });
      }
      if (e.type === 'wrong') {
        this.effect('gun_jam',.55*loud,{pan,delay:.2});        const { x, y, kind } = things[e.thing]!;
        const at = this.from(state, human, x, y);
        this.effect(BREAKS[kind]!, 0.8 * at.loud, { pan: at.pan });
        if (mine) this.effect('exam_wrong', 0.45, { delay: 0.12 });
      }
      if (e.type === 'found') {this.effect('prop_out',.65*loud,{pan});
        const at = this.from(state, human, state.players[e.whom]!.x, state.players[e.whom]!.y);
        this.effect('pan_hit', 0.7 * at.loud, { pan: at.pan });
        if (mine) this.effect('exam_right', 0.6, { delay: 0.1 });
        if (e.whom === human) this.effect('jingle_lose', 0.45, { delay: 0.15 });
      }
      // Własny łup brzęczy cicho, a cudzy tym głośniej, im go więcej. Po tym szuka się najłatwiej.
      if (e.type === 'clink') this.effect('loot_clink', (mine ? 0.28 : 0.3 + e.count * 0.13) * loud, { pan, rate: 0.9 + Math.random() * 0.2 });
      if (e.type === 'pick') {
        this.effect('loot_take', (mine ? 0.6 : 0.2) * loud, { pan });
        this.effect(PICKS[e.kind]!, (mine ? 0.35 : 0.1) * loud, { pan, delay: 0.1 });
      }
      if (e.type === 'out') {
        this.effect('loot_out', 0.7 * loud, { pan });
        if (mine) this.effect('coins', 0.65, { delay: 0.2 });
      }
      if (e.type === 'back' && mine) this.effect('prop_change', 0.5);
      if (e.type === 'pellet') this.effect('punch', 0.7 * loud, { pan });
      if (e.type === 'kick') this.effect('junk_kick', 0.65 * loud, { pan });
      if (e.type === 'kick') this.grunt(e.whom, 'hit', 0.7 * loud, pan);
      if (e.type === 'found') this.grunt(e.whom, 'anger', 0.7 * loud, pan);
      if (e.type === 'out' && mine) this.grunt(human, 'relief', 0.6);
    }
  }

  /** Własne kroki, a u schowanych także kroki kwatermistrzów. */
  walk(state: JunkState, human: number): void {
    if (state.phase !== 'hide' && state.phase !== 'hunt') return;
    const me = state.players[human]!;
    const seeks = seeksNow(state, human);
    this.walked += Math.hypot(me.vx, me.vy) / TICKS_PER_SECOND;
    if (this.walked > STRIDE) {
      this.walked = 0;
      this.step(seeks ? 0.17 : 0.13, 0, human);
    }
    if (state.phase !== 'hunt') return;
    seekersOf(state).forEach((id, i) => {
      if (id === human) return;
      const boss = state.players[id]!;
      this.stalked[i] = (this.stalked[i] ?? 0) + Math.hypot(boss.vx, boss.vy) / TICKS_PER_SECOND;
      if (this.stalked[i]! < STRIDE) return;
      this.stalked[i] = 0;
      const { loud, pan } = this.from(state, human, boss.x, boss.y);
      this.step((seeks ? 0.2 : 0.34) * loud * loud, pan, id);
    });
  }
}

import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { placesOf, seekerOf } from '../sim/junk.ts';
import { stashOf } from '../sim/stash.ts';
import type { GameEvent, JunkState } from '../sim/types.ts';

const STRIDE = 1.25;
/** Czym schowany się zdradza, gdy nie wytrzyma. */
const SLIPS: readonly Effect[] = ['hiccup', 'tummy', 'effort', 'bottle_shake', 'cow_bell', 'helmet_bonk'];
/** Jak brzmi rozpadający się grat, w kolejności z `KINDS`. */
const BREAKS: readonly Effect[] = ['part_heavy', 'fence_crush', 'potato', 'body_thud', 'kettle_swing', 'chair_crash', 'kettle_bong', 'greenhouse_crush', 'table_break'];

/** Dźwięki magazynu. Hałas dobiega z tej strony, z której naprawdę jest schowany, więc słuch pomaga szukać. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  protected override readonly ground = 'step_concrete';
  /** Dokąd patrzy gracz, żeby wiedzieć, co jest po lewej, a co po prawej. */
  yaw = 0;
  private walked = 0;
  private stalked = 0;

  /** Głośność i strona dla dźwięku z danego miejsca. */
  private from(state: JunkState, human: number, x: number, y: number): { loud: number; pan: number } {
    const me = state.players[human]!;
    const [dx, dy] = [x - me.x, y - me.y];
    const far = Math.hypot(dx, dy);
    const side = far > 0.3 ? (-dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw)) / far : 0;
    return { loud: Math.max(0.15, 1 - far / 17), pan: Math.max(-0.85, Math.min(0.85, side * Math.min(1, far / 2))) };
  }

  onEvents(events: readonly GameEvent[], human: number, state: JunkState): void {
    const seeks = human === seekerOf(state);
    const { things } = stashOf(state.stash);
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'round') this.effect('jingle_round', 0.6);
      if (e.type === 'hunt') {
        this.effect('garage_gate', 0.55, { rate: 1.5 });
        this.effect('bullet_load', 0.7, { delay: 0.35 });
      }
      if (e.type === 'show') this.effect(e.all ? 'jingle_win' : 'shift_bell', 0.6);
      if (!('player' in e)) continue;
      const p = state.players[e.player]!;
      const { loud, pan } = this.from(state, human, p.x, p.y);
      const mine = e.player === human;
      if (e.type === 'change' && (mine || !(seeks && state.phase === 'hide'))) this.effect('cloth_rip', (mine ? 0.5 : 0.25) * loud, { pan, rate: 1.3 });
      if (e.type === 'noise') {
        if (!e.own) this.effect(SLIPS[p.noise % SLIPS.length]!, 0.95 * loud, { pan });
        // Gwizd z własnej woli: dwa bezczelne tony.
        else for (const [i, [from, to]] of ([[1050, 1650], [1500, 1180]] as const).entries()) this.tone({ from, to, time: 0.19, type: 'sine', volume: 0.42 * loud, delay: i * 0.2, pan });
        if (e.paid && mine) this.effect('coins', 0.5, { delay: 0.3 });
      }
      if (e.type === 'shot') {
        this.effect(mine ? 'shot' : 'shot_far', mine ? 0.7 : 0.9 * loud, { pan });
        this.effect('bullet_load', 0.35 * loud, { pan, delay: 0.32 });
      }
      if (e.type === 'wrong') {
        const { x, y, kind } = things[e.thing]!;
        const at = this.from(state, human, x, y);
        this.effect(BREAKS[kind]!, 0.8 * at.loud, { pan: at.pan });
        if (mine) this.effect('exam_wrong', 0.45, { delay: 0.12 });
      }
      if (e.type === 'found') {
        const at = this.from(state, human, state.players[e.whom]!.x, state.players[e.whom]!.y);
        this.effect('pan_hit', 0.7 * at.loud, { pan: at.pan });
        if (mine) this.effect('exam_right', 0.6, { delay: 0.1 });
        if (e.whom === human) this.effect('jingle_lose', 0.45, { delay: 0.15 });
      }
      if ((e.type === 'found' || e.type === 'wrong') && e.tip === human) this.effect('coins', 0.6, { delay: 0.25 });
      if (e.type === 'pellet') this.effect('punch', 0.7 * loud, { pan });
      if (e.type === 'kick') this.effect('helmet_bonk', 0.65 * loud, { pan, rate: 0.7 + (e.thing + e.whom + 2) % 5 * 0.09 });
      if (e.type === 'miss' && mine) this.whoosh(0.35);
    }
  }

  /** Własne kroki, a u schowanych także kroki kwatermistrza. */
  walk(state: JunkState, human: number): void {
    if (state.phase !== 'hide' && state.phase !== 'hunt') return;
    const me = state.players[human]!;
    const seeker = seekerOf(state);
    this.walked += Math.hypot(me.vx, me.vy) / TICKS_PER_SECOND;
    if (this.walked > STRIDE) {
      this.walked = 0;
      this.step(human === seeker ? 0.17 : 0.13, 0, human);
    }
    if (human === seeker || state.phase !== 'hunt') return;
    const boss = state.players[seeker]!;
    this.stalked += Math.hypot(boss.vx, boss.vy) / TICKS_PER_SECOND;
    if (this.stalked < STRIDE) return;
    this.stalked = 0;
    const { loud, pan } = this.from(state, human, boss.x, boss.y);
    this.step(0.34 * loud * loud, pan, seeker);
  }
}

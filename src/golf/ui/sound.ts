import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { MILL, TRACK, trainX } from '../sim/course.ts';
import { RULES as R } from '../data/rules.ts';
import { distance, placesOf, type Golf, type Event } from '../sim/golf.ts';

/** O co uderza lecący generał. */
const KNOCKS: Partial<Record<Event['type'], Effect>> = { mud: 'golf_mud', wall: 'golf_wall', roof: 'golf_roof', gate: 'golf_gate', sail: 'golf_sail', train: 'golf_train', hay: 'golf_hay', cow: 'golf_cow', ice: 'golf_ice', out: 'golf_out', flip: 'golf_flip' };

export class Sound extends Synth {
  protected override readonly scene = 'amb_golf';
  protected override readonly music = 'music_field';
  private facing = 0;
  private charging = false;

  onEvents(events: readonly Event[], human: number, state: Golf) {
    const me = state.players[human]!;
    for (const e of events) {
      const mine = e.player === human || e.victim === human;
      const volume = mine ? 0.8 : 0.14;
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'fire') this.effect(mine ? 'golf_fire' : 'golf_far', mine ? 0.85 : 0.22);
      if (e.type === 'fire') this.grunt(e.player, 'flight', mine ? 0.7 : 0.15);
      if (e.type === 'blast') this.effect('golf_flak', mine ? 0.9 : 0.25, { wet: 0.25 });
      // Gwizd pocisku ma słyszeć każdy, kto właśnie leci.
      if (e.type === 'shell') this.effect('golf_shell', mine || me.flying ? 0.6 : 0.2);
      if (e.type === 'umbrella') this.effect('golf_umbrella', mine ? 0.7 : 0.1);
      if (e.type === 'cup') {
        this.effect('golf_cup', mine ? 0.9 : 0.25);
        if (mine) this.effect(me.shots === 1 ? 'golf_ace' : 'crowd_cheer', me.shots === 1 ? 0.8 : 0.5, { delay: 0.25 });
      }
      if (e.type === 'land') this.effect('golf_turf', volume);
      if (e.type === 'land' && mine && me.sliding) this.effect('golf_roll', 0.5, { delay: 0.12 });
      if (e.type === 'crash') this.effect('body_thud', volume);
      if (e.type === 'crash') this.grunt(e.player, 'hit', volume);
      if (e.type === 'cup') this.grunt(e.player, 'cheer', mine ? 0.9 : 0.3);
      if (e.type === 'out' && mine) this.grunt(e.player, 'anger', 0.8);
      if (e.type === 'mud' && mine) this.effect('golf_stuck', 0.5, { delay: 0.3 });
      const knock = KNOCKS[e.type];
      if (knock) this.effect(knock, volume);
      if (e.type === 'shift') this.effect('golf_flag', 0.5);
      if (e.type === 'hurry') this.effect('cheeky_whistle', 0.6);
    }
    if (state.phase === 'ready' && state.hole === R.holes - 1 && state.phaseEndsAt - state.tick === R.ready - 20) this.effect('jingle_final', 0.6, { wet: 0.2 });
    this.around(me, state);
  }

  /** Korba armaty, lont, lot nad polem i to, co samo chodzi po polu. */
  private around(me: Golf['players'][number], state: Golf): void {
    if (state.tick % 4) return;
    const turned = Math.abs(me.dx - this.facing);
    this.facing = me.dx;
    if (!me.flying && !me.place && state.phase === 'play' && turned > 0.002) this.hum('korba', 'golf_crank', 0.3);
    if (!me.flying && me.charge > 0 && !this.charging) this.effect('golf_fuse', 0.6);
    this.charging = me.charge > 0;
    if (me.flying && !me.sliding) this.hum('lot', 'golf_flight', Math.min(0.45, 0.12 + Math.hypot(me.vx, me.vy, me.vz) * 0.006));
    // Wiatrak stoi w miejscu, a pociąg jeździ w poprzek pola.
    const course = state.plan[state.hole]!;
    const moving = course === 1 ? MILL : course === 2 ? { x: trainX(state.tick), y: TRACK } : null;
    const near = moving ? Math.max(0, 1 - distance(me, moving) / 70) : 0;
    if (near > 0.05) this.hum('pole', course === 1 ? 'golf_mill' : 'golf_train', 0.45 * near * near);
  }
}

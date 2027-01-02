import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { isJailed, placesOf, speedOf } from '../sim/corporal.ts';
import type { CorporalState, GameEvent } from '../sim/types.ts';

const STRIDE = 1.15;

/** Dźwięki placu. Kapral najpierw chrząka, a dopiero potem świeci, więc da się go też usłyszeć. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_night';
  protected override readonly music = 'music_sneak';
  private walked = 0;

  onEvents(events: readonly GameEvent[], human: number, state: CorporalState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'start') this.opening();
      if (e.type === 'feint') this.effect('corporal_feint', 0.7);
      if (e.type === 'turn') {
        this.effect('corporal_grunt',.7);
      }
      if (e.type === 'look') {
        this.effect('torch_on', 0.7);
      }
      if (e.type === 'back') this.effect('paper_back', 0.35);
      if (!('player' in e)) continue;
      const other = state.players[e.player]!;
      const mine = e.player === human;
      const loud = mine ? 1 : Math.max(0.12, 1 - Math.hypot(other.x - me.x, other.y - me.y) / 13);
      const pan = Math.max(-0.7, Math.min(0.7, (other.x - RULES.yard.w / 2) / 14));
      if (e.type === 'take' || e.type === 'pick') this.effect('crate_pick', 0.7 * loud, { pan });
      if (e.type === 'take' || e.type === 'pick') this.effect('bottles_run', 0.35 * loud, { pan, delay: 0.05 });
      if (e.type === 'deliver') {
        this.effect('bottles_set', 0.7 * loud, { pan });
        if (mine) this.effect('delivery', 0.7);
      }
      if (e.type === 'shove') {
        const near = e.whom === human ? 1 : loud;
        this.effect('punch', 0.75 * near, { pan });
        this.effect('effort', 0.4 * near, { pan });
      }
      if (e.type === 'shove') this.grunt(e.whom, 'hit', 0.7 * (e.whom === human ? 1 : loud), pan);
      if (e.type === 'caught') this.grunt(e.player, 'anger', 0.8 * loud, pan);
      if (e.type === 'swing' && mine) this.whoosh(0.4);
      if (e.type === 'clang') this.effect('bucket_clang', 0.9 * Math.max(0.5, loud), { pan });
      if (e.type === 'caught') {
        this.effect('whistle_caught',mine?.7:.35*loud+.1,{pan});if(mine)this.effect('pushup',.65,{delay:.55});
        if (e.crates) this.effect('bottles_found', 0.6 * loud, { pan });
      }
    }
  }

  /** Własne kroki i brzęk niesionych butelek. */
  private running=false;
  walk(state: CorporalState, human: number): void {
    const me = state.players[human]!;
    if (state.phase !== 'play' || isJailed(state, me)) return;
    const running=speedOf(me)>RULES.run.top*.52; if(this.running&&!running)this.effect('skid',.5);this.running=running;
    this.walked += speedOf(me) / 60;
    if (this.walked < STRIDE) return;
    this.walked = 0;
    const speed = speedOf(me) / RULES.run.top;
    this.step(0.06 + 0.16 * speed, 0, human);
    if (me.crates) this.effect('bottles_run', (0.12 + 0.3 * speed) * (0.5 + me.crates * 0.2), { rate: 0.95 + Math.random() * 0.15 });
  }
}

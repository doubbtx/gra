import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/airdrop.ts';
import type { AirdropState, GameEvent } from '../sim/types.ts';

/** Co tyle milisekund dokładany jest następny kawałek szumu powietrza. */
const GUST_MS = 170;

/** Dźwięki Desantu. Wiatr w uszach robi przeglądarka, bo jego siła zależy od prędkości. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_sky';
  protected override readonly music = 'music_field';
  private gustAt = 0;
  private honkAt = 0;

  onEvents(events: readonly GameEvent[], human: number, state: AirdropState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'jump') {
        this.opening();
        this.effect('plane_jump',0.7);
      }
      if (e.type === 'ready') this.effect('jingle_round', 0.5);
      if (e.type === 'show') this.effect('exam_stamp', 0.5);
      if (!('player' in e)) continue;
      const other = state.players[e.player]!;
      const mine = e.player === human;
      const far = Math.sqrt((other.x - me.x) ** 2 + (other.y - me.y) ** 2 + (other.z - me.z) ** 2);
      const near = mine ? 1 : Math.max(0, 1 - far / 90);
      const pan = Math.max(-0.7, Math.min(0.7, (other.x - me.x) / 20));
      if (e.type === 'can' && mine) {
        this.effect('can_grab',0.7);
      }
      if (e.type === 'kick') {
        const loud = Math.max(near, e.whom === human ? 1 : 0);
        this.effect('punch', 0.8 * loud, { pan });
        this.effect('whoosh_light', 0.5 * loud, { pan });
      }
      if(e.type==='goose'){this.effect('goose_honk',near*.6,{pan});this.effect('goose_grab',near*.7,{pan})}
      if(e.type==='peck'&&mine)this.effect('goose_peck',.7);
      if(e.type==='shoo')this.effect('goose_off',.7*near,{pan});
      if (e.type === 'kick') this.grunt(e.whom, 'hit', e.whom === human ? 0.8 : 0.5 * near, pan);
      if (e.type === 'crash') this.grunt(e.player, 'flight', mine ? 0.9 : 0.4 * near, pan);
      if (e.type === 'land' && mine && e.inside) this.grunt(human, 'relief', 0.7);
      if (e.type === 'swing' && mine) this.whoosh(0.4);
      if (e.type === 'grab' && (mine || e.whom === human)) this.effect('chute_yank', 0.5);
      if (e.type === 'open') {
        this.effect(other.goose>=0?'chute_goose':'chute_open',.7*near,{pan});
      }
      if (e.type === 'land') {
        this.effect('chute_land',.7*near,{pan});
        if (e.inside && mine) this.effect('exam_right', 0.6, { delay: 0.1 });
      }
      if (e.type === 'crash') {
        this.effect('ground_hole',.7*Math.max(.35,near),{pan});
      }
    }
  }

  /** Klucz gęsi słychać, zanim się go zobaczy. */
  private flock(state: AirdropState, human: number, now: number): void {
    const me = state.players[human]!;
    if (now < this.honkAt || me.how !== 'air') return;
    const near = Math.min(...state.flocks.filter((f) => f.z < me.z).map((f) => me.z - f.z + Math.hypot(f.x - me.x, f.y - me.y)));
    if (near > 170) return;
    this.effect('goose_flock',.6*(1-near/190));
    this.honkAt=now+1200;
  }

  /** Szum powietrza, tym głośniejszy, im szybciej się spada. */
  wind(state: AirdropState, human: number, now: number): void {
    const me = state.players[human]!;
    this.flock(state, human, now);
    if(state.phase==='ready')this.hum('samolot','plane_fly',.3);
    if (now < this.gustAt || (me.how !== 'air' && me.how !== 'chute')) return;
    this.gustAt = now + GUST_MS;
    const speed = me.fall / 72;
    this.hiss({ time: 0.5, volume: 0.03 + 0.2 * speed * speed, from: 300 + 900 * speed, to: 260 + 700 * speed, filter: 'bandpass', sharp: 0.6, attack: 0.16, wet: 0 });
    // Wiatr słychać w każdym wieku, ale puls dopiero przy ziemi.
    if (me.how === 'air' && me.z < 260) this.tone({ from: 62, to: 44, time: 0.1, type: 'sine', volume: 0.32 * (1 - me.z / 260), wet: 0 });
  }
}

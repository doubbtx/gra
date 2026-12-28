import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/airdrop.ts';
import type { AirdropState, GameEvent } from '../sim/types.ts';

/** Co tyle milisekund dokładany jest następny kawałek szumu powietrza. */
const GUST_MS = 170;

/** Dźwięki Desantu. Wiatr w uszach robi przeglądarka, bo jego siła zależy od prędkości. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  private gustAt = 0;
  private honkAt = 0;

  onEvents(events: readonly GameEvent[], human: number, state: AirdropState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'jump') {
        this.opening();
        this.effect('whoosh_heavy', 0.7);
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
        this.effect('magnet_clink', 0.55, { rate: 1.1 });
        for (const [i, from] of (e.worth > 1 ? [784, 988, 1319] : [988, 1319]).entries()) this.tone({ from, time: 0.12, type: 'sine', volume: 0.2, delay: i * 0.06 });
      }
      if (e.type === 'kick') {
        const loud = Math.max(near, e.whom === human ? 1 : 0);
        this.effect('punch', 0.8 * loud, { pan });
        this.effect('whoosh_light', 0.5 * loud, { pan });
      }
      if (e.type === 'goose') this.honk(near, pan, 3);
      if (e.type === 'peck' && mine) {
        this.honk(0.6, pan, 1);
        this.effect('hiccup', 0.3);
      }
      if (e.type === 'shoo') this.honk(0.7 * near, pan, 2);
      if (e.type === 'swing' && mine) this.whoosh(0.4);
      if (e.type === 'grab' && (mine || e.whom === human)) this.effect('gun_spring', 0.5);
      if (e.type === 'open') {
        this.effect('cloth_rip', 0.55 * near, { pan, rate: 0.8 });
        this.effect('whoosh_heavy', 0.9 * near, { pan, delay: 0.12, rate: 0.75 });
      }
      if (e.type === 'land') {
        this.effect('land', 0.8 * near, { pan });
        if (e.inside && mine) this.effect('exam_right', 0.6, { delay: 0.1 });
      }
      if (e.type === 'crash') {
        this.effect('ditch_land', 0.9 * Math.max(0.35, near), { pan });
        this.effect('kettle_bong', 0.5 * Math.max(0.3, near), { pan, delay: 0.12, rate: 0.7 });
      }
    }
  }

  /** Gęganie: chrapliwy ton, który najpierw idzie w górę, a potem opada. */
  private honk(loud: number, pan: number, times: number): void {
    if (loud < 0.05) return;
    for (let i = 0; i < times; i++) {
      this.tone({ from: 330 + i * 18, to: 470, time: 0.09, type: 'sawtooth', volume: 0.13 * loud, pan, delay: i * 0.2 });
      this.tone({ from: 470, to: 300, time: 0.13, type: 'square', volume: 0.08 * loud, pan, delay: i * 0.2 + 0.08 });
    }
  }

  /** Klucz gęsi słychać, zanim się go zobaczy. */
  private flock(state: AirdropState, human: number, now: number): void {
    const me = state.players[human]!;
    if (now < this.honkAt || me.how !== 'air') return;
    const near = Math.min(...state.flocks.filter((f) => f.z < me.z).map((f) => me.z - f.z + Math.hypot(f.x - me.x, f.y - me.y)));
    if (near > 170) return;
    this.honkAt = now + 340 + near * 2;
    this.honk(0.55 * (1 - near / 190), 0, 1);
  }

  /** Szum powietrza, tym głośniejszy, im szybciej się spada. */
  wind(state: AirdropState, human: number, now: number): void {
    const me = state.players[human]!;
    this.flock(state, human, now);
    if (state.phase === 'ready') this.hum('samolot', 'engine_truck', 0.12, 1.5);
    if (now < this.gustAt || (me.how !== 'air' && me.how !== 'chute')) return;
    this.gustAt = now + GUST_MS;
    const speed = me.fall / 72;
    this.hiss({ time: 0.5, volume: 0.03 + 0.2 * speed * speed, from: 300 + 900 * speed, to: 260 + 700 * speed, filter: 'bandpass', sharp: 0.6, attack: 0.16, wet: 0 });
    // Wiatr słychać w każdym wieku, ale puls dopiero przy ziemi.
    if (me.how === 'air' && me.z < 260) this.tone({ from: 62, to: 44, time: 0.1, type: 'sine', volume: 0.32 * (1 - me.z / 260), wet: 0 });
  }
}

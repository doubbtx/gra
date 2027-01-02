import { Synth } from '../../ui/synth.ts';
import { placesOf } from '../sim/cyrk.ts';
import type { CyrkState, GameEvent } from '../sim/types.ts';

/** Dźwięki Cyrku. Koło skrzypi bez przerwy, a im szybciej się kręci, tym wyżej. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_circus';
  protected override readonly music = 'music_chase';
  /** Gdzie na ekranie stoi gracz, od -1 do 1. Ustawia to `main`. */
  side: (id: number) => number = () => 0;
  /** Do jakiej prędkości dążyło koło tick temu i czy miałeś już nóż w dłoni. */
  private want = 0;
  private armed = true;

  onEvents(events: readonly GameEvent[], human: number, state: CyrkState): void {
    const mine = state.players[human]?.wheel ?? 0;
    for (const e of events) {
      if (e.type === 'round') this.effect('drum_roll', 0.5);
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'score') this.effect('crowd_cheer', 0.6);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      // Co się dzieje przy drugim kole, słychać ledwo.
      if ('wheel' in e && e.wheel !== mine) continue;
      if (e.type === 'turn') this.effect('cyrk_turn', 0.6);
      if (e.type === 'apple') this.effect('cyrk_bite', 0.5);
      if (!('player' in e)) continue;
      const own = e.player === human;
      const [loud, pan] = [own ? 1 : 0.42, this.side(e.player)];
      if (e.type === 'toss') this.effect('cyrk_throw', 0.7 * loud, { pan });
      if (e.type === 'stick') {
        const close = e.what === 'close';
        this.effect(close ? 'cyrk_near' : e.what === 'jewels' ? 'cyrk_jewels' : 'cyrk_stick', 0.85 * loud, { pan, delay: 0.05 });
        if (close) this.effect('cyrk_flinch', own ? 0.6 : 0.3, { delay: 0.3 });
        if (e.what === 'balloon') this.effect('cyrk_balloon', 0.9 * loud, { pan, delay: 0.05 });
        if (e.what === 'apple') this.effect('cyrk_apple', 0.9 * loud, { pan, delay: 0.05 });
        if (own) this.effect(e.what === 'plain' ? 'cue_point' : 'cue_big', e.what === 'plain' ? 0.35 : 0.5, { delay: 0.1 });
        if (e.what === 'jewels') this.effect('crowd_gasp', 0.6, { delay: 0.1 });
      }
      if (e.type === 'clash') {
        this.effect('cyrk_clash', 0.7 * loud, { pan, delay: 0.05 });
        this.effect('cyrk_fall', 0.5 * loud, { pan, delay: 0.5 });
        if (own) this.effect('cue_empty', 0.4, { delay: 0.1 });
      }
      if (e.type === 'split') {
        this.effect('cyrk_split', 0.9 * loud, { pan, delay: 0.05 });
        if (own) this.effect('cue_kill', 0.5, { delay: 0.12 });
        if (e.victim === human) this.effect('cue_minus', 0.6, { delay: 0.12 });
      }
      if (e.type === 'ouch') {
        this.effect('gore_splat', 0.5 * loud, { pan, delay: 0.05 });
        this.effect('cyrk_ouch', own ? 0.9 : 0.5, { delay: 0.08 });
        if (own) this.effect('cue_minus', 0.6, { delay: 0.2 });
      }
    }
    if (state.phase === 'over') return;
    const wheel = state.wheels[mine];
    const speed = Math.abs(wheel?.speed ?? 0);
    this.hum('kolo', 'cyrk_wheel', 0.12 + speed * 0.04, 0.7 + speed * 0.22);
    // Szarpnięcie nie ma swojego zdarzenia: koło jedzie w tę samą stronę, tylko nagle w innym tempie.
    const want = wheel?.want ?? 0;
    if (state.phase === 'throw' && want !== this.want && want * this.want > 0) this.effect('cyrk_jerk', 0.5);
    this.want = want;
    const me = state.players[human];
    const armed = !!me && me.left > 0 && state.tick >= me.readyAt;
    if (armed && !this.armed && state.phase === 'throw') this.effect('cyrk_reload', 0.4);
    this.armed = armed;
  }
}

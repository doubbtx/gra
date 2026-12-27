import { Synth } from '../../ui/synth.ts';
import { results } from '../sim/parade.ts';
import type { GameEvent, Show } from '../sim/types.ts';

/** Każda komenda ma własny dźwięk, więc słychać ją też wtedy, gdy oczy szukają kogoś w tłumie. */
const CALLS = {
  1: { effect: 'call_left', notes: [523, 392], pan: -0.75 },
  2: { effect: 'call_right', notes: [392, 523], pan: 0.75 },
  3: { effect: 'call_up', notes: [523, 659, 880], pan: 0 },
  4: { effect: 'call_down', notes: [392, 294, 196], pan: 0 },
} as const;

/** Dźwięki Defilady. `pan` mówi, z której strony ekranu stoi dany rekrut. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_yard';

  onEvents(events: readonly GameEvent[], human: number, state: Pick<Show, 'players' | 'order' | 'chalk'>, pan: (recruit: number) => number): void {
    const { order } = state;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(results(state).places[human]!, state.players.length);
      if (e.type === 'order' && order.pose) this.call(order.pose, order.trick);
      // Fałszywą komendę trąbi się tak samo jak prawdziwą. Zdradza ją tylko tablica.
      if (e.type === 'chalk' && state.chalk?.pose) this.call(state.chalk.pose, false);
      if (e.type === 'stop') this.effect('land', 0.5, { pan: pan(e.column) });
      // Czkawka nie jest głośniejsza, gdy to Ty. Wszyscy słyszą ją tak samo.
      if (e.type === 'hiccup') for (const delay of [0.05, 0.88, 1.71]) if (!this.effect('hiccup', 0.55, { pan: pan(e.recruit), delay, wet: 0.2 })) this.tone({ from: 330, to: 760, time: 0.09, type: 'sine', volume: 0.3, pan: pan(e.recruit), delay, wet: 0.2 });
      if (e.type === 'wrong') {
        const mine = e.player === human;
        this.bonk(mine ? 0.8 : 0.25, pan(e.recruit));
        if (mine) this.tone({ from: 196, to: 131, time: 0.35, type: 'triangle', volume: 0.4 });
      }
      if (e.type === 'caught') {
        const near = e.victim === human || e.by.includes(human) ? 1 : 0.4;
        this.whoosh(near * 0.8, pan(e.recruit));
        this.bonk(near * 0.8, pan(e.recruit));
        if (e.by.includes(human)) for (const [i, from] of [659, 880, 1047].entries()) this.tone({ from, time: 0.14, type: 'sine', volume: 0.3, delay: 0.1 + i * 0.08 });
        else if (e.victim === human) this.fanfare([392, 370, 349, 262], 0.12);
      }
    }
  }

  private call(pose: 1 | 2 | 3 | 4, trick: boolean): void {
    const { effect, notes, pan } = CALLS[pose];
    // Zmyłka to brzęczyk, a nie trąbka. Od razu słychać, że nie z żadnej strony.
    if (this.effect(trick ? 'call_trick' : effect, 0.75, { pan: trick ? 0 : pan, wet: 0.2 })) return;
    if (trick) for (const delay of [0, 0.16]) this.tone({ from: 147, time: 0.12, type: 'sawtooth', volume: 0.3, delay });
    else notes.forEach((from, i) => this.tone({ from, time: 0.13, type: 'sawtooth', volume: 0.2, pan, delay: i * 0.085, wet: 0.25 }));
  }

  /** Krok całej kolumny i werbel. */
  beat(strong: boolean): void {
    if (this.effect('march', strong ? 0.38 : 0.27, { wet: 0.2, rate: strong ? 0.96 : 1.04 })) return;
    this.hiss({ time: 0.07, volume: strong ? 0.3 : 0.22, from: strong ? 330 : 420, to: 150, wet: 0.25 });
    this.hiss({ time: 0.05, volume: strong ? 0.13 : 0.07, from: 2300, filter: 'bandpass', sharp: 0.9, wet: 0.2 });
  }
}

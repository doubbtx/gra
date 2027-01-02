import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { INDOOR } from '../data/look.ts';
import { HAMMER, SKI, type SportKey, WAY } from '../data/rules.ts';
import { clockOf, placesOf, sportOf } from '../sim/olimpiada.ts';
import type { GameEvent, OlimpiadaState, Slip } from '../sim/types.ts';

/** Co słychać po pomyłce. Gdzie nic nie ma, tam mówi za to inny dźwięk. */
const SLIPS: Partial<Record<Slip, Effect>> = { trip: 'olimp_stumble', card: 'olimp_card', rail: 'olimp_rail', chain: 'olimp_chain', drop: 'olimp_drop', crash: 'olimp_crash', splash: 'olimp_splash', tangle: 'olimp_tangle', cage: 'olimp_cage', gulp: 'olimp_splash', blunt: 'olimp_stumble', dig: 'olimp_stumble' };
/** Strzał jest tam, gdzie się gdzieś biegnie albo płynie. W pozostałych sportach zaczyna gwizdek. */
const GUN: ReadonlySet<SportKey> = new Set(['sprint', 'walk', 'horse', 'bike', 'swim']);

/** Dźwięki Olimpiady. Własne słychać w całości, a z cudzych tylko to, co głośne. */
export class Sound extends Synth {
  protected override scene: 'amb_stadium' | 'amb_pool' = 'amb_stadium';
  protected override readonly music = 'music_field';
  private steps = 0;

  onEvents(events: readonly GameEvent[], human: number, state: OlimpiadaState): void {
    const sport = sportOf(state);
    const me = state.players[human]?.body;
    const play = state.phase === 'play';
    const scene = play && INDOOR(sport) ? 'amb_pool' : 'amb_stadium';
    if (scene !== this.scene) {
      this.scene = scene;
      this.settle();
    }
    for (const e of events) {
      if (e.type === 'round') {
        this.effect('olimp_suit', 0.8, { delay: 0.25 });
        this.effect('crowd_cheer', 0.3, { delay: 0.5 });
      }
      if (e.type === 'ready') this.effect('whistle', 0.4);
      if (e.type === 'go') {
        if (GUN.has(sport)) this.effect('olimp_gun', 0.9);
        else this.effect('whistle', 0.7);
      }
      if (e.type === 'score') {
        const place = state.players[human]?.places.at(-1) ?? 9;
        this.effect('olimp_board', 0.7);
        this.effect(place <= 3 ? 'crowd_cheer' : 'olimp_aww', 0.55, { delay: 0.45 });
      }
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if ('player' in e) this.one(e, e.player === human, sport, state);
    }
    if (me && play && !me.done) this.hums(sport, state, human);
    if (sport === 'fence' && play) this.signal(state);
  }

  private one(e: Extract<GameEvent, { player: number }>, own: boolean, sport: SportKey, state: OlimpiadaState): void {
    const body = state.players[e.player]!.body;
    const loud = own ? 1 : 0.14;
    if (e.type === 'press' && own) {
      if (sport === 'sprint' || (sport === 'vault' && body.stage === 0)) this.effect('olimp_step', 0.55);
      // W górę i w dół to te same dwa machnięcia, trochę wyżej i niżej.
      if (sport === 'ribbon') this.effect(e.side < 0 || (!e.side && body.b === WAY.down) ? 'olimp_ribbon_l' : 'olimp_ribbon_r', 0.8, { pan: e.side * 0.35, rate: e.side ? 1 : body.b === WAY.up ? 1.15 : 0.88 });
      if (sport === 'hammer' && !body.stage) this.effect('olimp_gain', 0.35 + 0.5 * Math.min(1, Math.abs(body.v) / HAMMER.fast));
      if (sport === 'bike') this.effect('cue_point', 0.3, { rate: 0.85 + body.n * 0.08 });
      if (sport === 'lift' && body.stage === 1) this.effect('step_yard', 0.35, { pan: e.side * 0.4 });
    }
    if (e.type === 'good' && own) {
      if (sport === 'swim') {
        this.effect('olimp_stroke', 0.5 + 0.35 * e.q, { pan: body.side * 0.3 });
        if (++this.steps % 6 === 0) this.effect('olimp_duck', 0.3);
      }
      if (sport === 'fence') this.effect('olimp_lunge', 0.9, { pan: body.side * 0.3 });
      if (sport === 'horse') this.effect('cue_point', 0.25 + 0.25 * e.q);
    }
    if (e.type === 'good' && !own && sport === 'fence') this.effect('olimp_lunge', 0.1);
    if (e.type === 'touch' && own) this.effect('cue_big', 0.45, { delay: 0.05 });
    if (e.type === 'stage') this.stage(sport, e.stage, loud, own, body.v);
    if (e.type === 'slip') {
      if (e.why === 'hit' || e.why === 'white' || e.why === 'miss') {
        if (!own) return;
        if (e.why === 'hit') this.effect('olimp_colander', 0.8);
        if (e.why === 'white') this.effect('olimp_parry', 0.8);
        if (e.why === 'miss') this.effect('olimp_lunge', 0.3, { rate: 1.2 });
      } else if (e.why === 'early') this.effect('olimp_card', own ? 0.8 : 0.3);
      else if (e.why === 'flop') this.effect('olimp_flop', own ? 0.95 : 0.25);
      else if (e.why === 'bad') own && this.effect('cue_minus', 0.4);
      else if (SLIPS[e.why]) this.effect(SLIPS[e.why]!, own ? 0.85 : 0.12);
      if (own && (e.why === 'crash' || e.why === 'flop' || e.why === 'cage')) this.effect('olimp_aww', 0.4, { delay: 0.5 });
    }
    if (e.type === 'try') {
      if (sport === 'hammer' && e.value > 0) this.effect('olimp_pot', own ? 0.95 : 0.3);
      if (sport === 'dive' && e.value > 0) this.effect('olimp_entry', loud * 0.9);
      if (sport === 'lift') own && this.effect('olimp_lock', 0.6, { delay: 0.5 });
    }
    if (e.type === 'done') {
      if (sport === 'swim') this.effect('olimp_wall', own ? 0.8 : 0.2);
      if (sport === 'sprint' || sport === 'walk') {
        const first = state.players.filter((p) => p.body.done).length === 1;
        if (first) this.effect('olimp_tape', own ? 0.8 : 0.4);
      }
      if (own) this.effect('crowd_cheer', 0.45);
    }
  }

  private stage(sport: SportKey, stage: number, loud: number, own: boolean, v: number): void {
    if (sport === 'horse' && stage) this.effect('olimp_neigh', own ? 0.4 : 0.06);
    if (sport === 'vault') {
      if (stage === 1) this.effect('olimp_plant', 0.8 * loud);
      if (stage === 2) this.effect('olimp_fling', 0.8 * loud);
      if (stage === 4) this.effect('olimp_mat', 0.9 * loud);
    }
    if (sport === 'hammer' && stage === 1) this.effect('olimp_letgo', 0.8 * loud, { rate: 0.9 + (v / HAMMER.fast) * 0.2 });
    if (sport === 'lift' && stage === 1) this.effect('olimp_bar_up', 0.9 * loud);
    if (sport === 'ski') {
      if (stage === 1) this.effect('olimp_takeoff', 0.9 * loud);
      if (stage === 2) this.effect('olimp_land', 0.9 * loud);
    }
    if (sport === 'dive' && stage === 1) this.effect('olimp_board_up', 0.8 * loud);
  }

  /** Dźwięki ciągłe. Cichną same, gdy przestaje się o nie prosić. */
  private hums(sport: SportKey, state: OlimpiadaState, human: number): void {
    const { body } = state.players[human]!;
    const since = clockOf(state) - body.since;
    if (sport === 'bike' && body.v > 0.02) this.hum('sprzet', 'olimp_pedal', 0.35, 0.6 + body.v * 3.2);
    if (sport === 'vault' && body.stage === 1) this.hum('sprzet', 'olimp_bend', 0.5, 0.8 + body.a * 0.5);
    if (sport === 'hammer' && body.stage === 0) this.hum('sprzet', 'olimp_whirl', 0.25 + 0.4 * (body.v / HAMMER.fast), 0.55 + 0.75 * (body.v / HAMMER.fast));
    if (sport === 'lift' && body.stage === 1) this.hum('sprzet', 'olimp_sway', 0.12 + 0.6 * Math.abs(body.a), 0.9 + 0.2 * Math.abs(body.a));
    if (sport === 'ski' && body.stage === 0 && since < SKI.inrun + 4) this.hum('sprzet', 'olimp_inrun', 0.5, 0.6 + 0.7 * (since / SKI.inrun));
    if (sport === 'ski' && body.stage === 1) this.hum('sprzet', 'olimp_flight', 0.5, 0.95 + 0.15 * Math.abs(body.a));
    if (sport === 'dive' && body.stage === 1 && body.v > 0.014) this.hum('sprzet', 'olimp_tuck', 0.5, 0.6 + body.v * 18);
    if (sport === 'horse' && !body.stage && since % 15 === 0) this.effect('olimp_hoof', 0.5);
    // W chodzie klawisz się trzyma, więc kroki liczą się z prędkości.
    if (sport === 'walk') {
      const before = this.steps;
      this.steps += body.v / 1.35;
      if (Math.floor(this.steps) !== Math.floor(before)) this.effect(body.v < 0.1 ? 'olimp_waddle' : 'olimp_step', 0.55);
    }
  }

  /** Kołatka znaczy w lewo, a dzwonek w prawo. Zmyłki nie słychać, bo szeregowy wychodzi po cichu. */
  private signal(state: OlimpiadaState): void {
    const t = clockOf(state);
    for (let i = 0; i < state.course.length; i += 2) {
      if (state.course[i] !== t) continue;
      const side = state.course[i + 1]!;
      if (side) this.effect(side < 0 ? 'olimp_sign_l' : 'olimp_sign_r', 1, { pan: side * 0.5 });
    }
  }
}

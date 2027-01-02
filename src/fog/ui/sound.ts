import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { far, isUp, placesOf, replayAt } from '../sim/fog.ts';
import type { FogState, GameEvent, Player } from '../sim/types.ts';
import { Ears } from './ears.ts';

/** Dźwięki Artylerii na ślepo. Huk przychodzi po błysku i z tej strony, z której błysnęło. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_night';
  protected override readonly music = 'music_sneak';
  private readonly ears: Ears;
  private whistled = new Set<number>();
  private loading = false;
  private warned = -1;
  /** Dokąd patrzy gracz. Od tego zależy, co jest z lewej, a co z prawej. */
  yaw = 0;

  constructor(ears = new Ears()) {
    super();
    this.ears = ears;
  }

  onEvents(events: readonly GameEvent[], human: number, state: FogState): void {
    const me = state.players[human]!;
    this.ears.tick(state, human);
    // Petarda i działo brzmią tak samo, inaczej nikt by się nie nabrał.
    for (const mark of this.ears.fresh) {
      const near = Math.max(0, 1 - mark.d / 9);
      this.effect('golf_far', 0.32 + near * 0.68, { pan: this.side(mark.way.x, mark.way.y), wet: 0.35 - near * 0.3, rate: 0.9 + near * 0.12 });
    }
    this.steady(me, human, state);
    for (const e of events) {
      if (e.type === 'ready') {
        this.opening();
        this.whistled.clear();
        this.warned = -1;
        this.effect('map_fog', 0.6, { delay: 0.3, wet: 0.2 });
      }
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'calm') this.effect('map_report', 0.6);
      if (e.type === 'files') this.effect('paper_pull', 0.9);
      if (e.type === 'verdict') this.effect('ready_stamp', 1);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'shot' && e.by === human) this.effect('tank_cannon', 0.95, { rate: 1.05 });
      if (e.type === 'throw' && e.by === human) this.effect('golf_shell', 0.7);
      if (e.type === 'land') {
        const d = far(e, me);
        if (d < 2.6 || e.by === human) this.effect(d < 1 ? 'mine_blast' : 'map_shell_hit', Math.max(0.22, 0.95 - d * 0.3), { pan: this.side(e.x - me.x, e.y - me.y), wet: Math.min(0.35, d * 0.1), delay: Math.min(1.2, d * 0.2) });
      }
      if (e.type === 'silent') {
        this.effect('room_lost', 0.45, { delay: 0.5 });
        if (e.on === human) {
          this.effect('tank_wreck', 1);
          this.grunt(human, 'hit', 1);
        }
      }
      if (e.type === 'back' && e.player === human) this.effect('phone_pick', 0.7);
      if (e.type === 'squeak' && e.by !== human && isUp(me)) {
        const loud = Math.max(0, 1 - far(e, me) / RULES.squeak.hear) * 0.6;
        if (loud > 0.03) this.effect('sub_creak', loud, { pan: this.side(e.x - me.x, e.y - me.y), rate: 1.25 });
      }
      if (e.type === 'sneeze') {
        const by = state.players[e.by]!;
        this.effect('hide_sneeze', e.by === human ? 0.95 : Math.max(0.25, 0.8 - far(by, me) * 0.1), { pan: e.by === human ? 0 : this.side(by.x - me.x, by.y - me.y), wet: 0.2 });
      }
    }
    if (state.phase === 'files') this.replay(state, human);
  }

  /** W powtórce słychać tylko upadki, a te z własnym nazwiskiem dostają pieczątkę. */
  private replay(state: FogState, human: number): void {
    const [from, to] = [replayAt(state, -1), replayAt(state)];
    if (to <= from) return;
    for (const shot of state.shots) {
      if (shot.land <= from || shot.land > to) continue;
      const mine = shot.on >= 0 && (shot.on === human || shot.by === human);
      this.effect('map_shell_hit', shot.on >= 0 ? 0.3 : 0.1, { rate: 1.3 });
      if (mine) this.effect('stamp', 0.85);
      if (mine && shot.by === human && shot.on !== human) this.effect('cue_point', 0.6, { delay: 0.08 });
    }
  }

  /** Korby, koła, koniec ładowania, pocisk nad głową i szeregowy, który zaraz kichnie. */
  private steady(me: Player, human: number, state: FogState): void {
    if (state.phase !== 'fight' || !isUp(me)) return void (this.loading = false);
    const { tick } = state;
    if (me.to >= 0) this.hum('koła', 'golf_crank', 0.34, 0.7);
    if (me.load && !this.loading) this.effect('tank_shell_push', 0.45, { delay: 1.2 });
    if (!me.load && this.loading) this.effect('tank_breech', 0.7);
    this.loading = me.load > 0;
    if (me.sneezeAt - tick < RULES.sneeze.warn && me.sneezeAt !== this.warned) {
      this.warned = me.sneezeAt;
      this.effect('cue_danger', 0.5);
    }
    for (const f of state.flights) {
      if (f.what !== 'shell' || f.by === human || f.land - tick > RULES.shell.whistle || this.whistled.has(f.id)) continue;
      const d = far({ x: f.toX, y: f.toY }, me);
      if (d > RULES.blast.hear) continue;
      this.whistled.add(f.id);
      this.effect('shell_whistle', 1 - d * 0.4, { pan: this.side(f.toX - me.x, f.toY - me.y), rate: 1.2 });
    }
  }

  /** Korba skrzypi, gdy lufa jeszcze goni celownik. */
  crank(busy: number): void {
    if (busy > 0.02) this.hum('korba', 'golf_crank', Math.min(0.3, 0.1 + busy * 0.4), 1 + Math.min(0.5, busy));
  }

  /** Od -0,9 do 0,9: z której strony kierunku patrzenia. */
  private side(x: number, y: number): number {
    const long = Math.hypot(x, y) || 1;
    return Math.max(-0.9, Math.min(0.9, (-x * Math.cos(this.yaw) + y * Math.sin(this.yaw)) / long));
  }
}

import { Synth } from '../../ui/synth.ts';
import { CABIN, ENGINE, LEFT, RIGHT } from '../data/rules.ts';
import { gap, placesOf } from '../sim/planes.ts';
import type { GameEvent, PlanesState, Player } from '../sim/types.ts';

/** Seria trwa trzy strzały, więc nagranie serii gra co tyle ticków. */
const BURST = 16;
/** Tyle metrów to już „tuż obok”. */
const PASS = 28;

/** Dźwięki Dwupłatowców. Własny silnik słychać zawsze, a cudze strzały zależnie od odległości. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_sky';
  protected override readonly music = 'music_chase';
  private readonly bursts = new Map<number, number>();
  /** Kto właśnie przelatuje obok, żeby jeden przelot zahuczał raz. */
  private readonly passing = new Set<number>();
  private jammed = false;

  onEvents(events: readonly GameEvent[], human: number, state: PlanesState): void {
    const me = state.players[human]!;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'start') {
        this.bursts.clear();
        this.opening();
      }
      if (!('player' in e)) continue;
      const mine = e.player === human;
      const other = state.players[e.player]!;
      const near = mine ? 1 : Math.max(0, 1 - gap(other, me) / 420);
      const flat = Math.sqrt(me.fx * me.fx + me.fy * me.fy) || 1;
      const pan = mine ? 0 : Math.max(-0.8, Math.min(0.8, ((other.x - me.x) * me.fy - (other.y - me.y) * me.fx) / flat / 160));
      if (e.type === 'shot' && mine) this.effect('plane_single', 0.5);
      if (e.type === 'shot' && !mine && state.tick - (this.bursts.get(e.player) ?? -99) >= BURST) {
        this.bursts.set(e.player, state.tick);
        this.effect('plane_gun', 0.42 * near * near, { pan });
        if (this.aimed(other, me)) this.effect('plane_near', 0.6, { pan });
      }
      if (e.type === 'jam' && mine) this.effect('plane_jam', 0.8);
      if (e.type === 'hurt') {
        // Własne trafienie w rywala ma być słychać tak samo jak trafienie we mnie.
        this.effect('canvas_hit', mine ? 0.7 : e.by === human ? 0.55 : 0.25 * near, { pan });
      }
      if (e.type === 'off') {
        const loud = mine ? 0.85 : e.by === human ? 0.65 : 0.4 * near;
        this.effect(e.part === LEFT || e.part === RIGHT || e.part === CABIN ? 'wing_off' : e.part === ENGINE ? 'biplane_cough' : 'wing_crack', loud, { pan });
      }
      if (e.type === 'ram') this.effect('plane_ram', mine || e.whom === human ? 0.9 : 0.5 * near, { pan });
      if (e.type === 'down') this.effect('plane_smoke', mine || e.by === human ? 0.7 : 0.4 * near, { pan });
      if (e.type === 'down') this.grunt(e.player, 'flight', mine ? 0.9 : 0.4 * near, pan);
      if (e.type === 'down' && e.by === human && !mine) this.effect('cue_kill', 0.6, { delay: 0.2 });
      if (e.type === 'down' && e.by === human && !mine) this.grunt(human, 'laugh', 0.7);
      if (e.type === 'spawn' && mine) this.effect('plane_spawn', 0.6);
      if (e.type === 'roll') this.effect('plane_roll', 0.7 * near, { pan });
      if (e.type === 'crash') this.effect('plane_crash', mine ? 0.85 : 0.6 * near, { pan });
      if (e.type === 'bag' && mine) this.effect('flour_bag', 0.8);
      if (e.type === 'drop') this.effect('flour_drop', 0.7 * near, { pan });
      if (e.type === 'blind' && (mine || e.by === human)) this.effect('flour_blind', 0.8);
      if (e.type === 'fix' && mine) this.effect('plane_fix', 0.8);
    }
  }

  /** Silnik i spadanie. Trzeba wołać w każdej klatce. */
  engine(state: PlanesState, human: number): void {
    const me = state.players[human]!;
    if (me.how === 'wreck') this.hum('lot', 'plane_dive', 0.47);
    else if (me.how === 'fly' && me.hp[ENGINE]) this.hum('lot', 'biplane', 0.27, 0.62 + me.v * 0.27);
    else if (me.how === 'fly') this.hum('lot', 'plane_dive', 0.16);
    const jammed = state.tick < me.jammed;
    if (this.jammed && !jammed && me.how === 'fly') this.effect('plane_cool', 0.7);
    this.jammed = jammed;
    state.players.forEach((p, id) => {
      if (id === human || p.how !== 'fly' || me.how !== 'fly') return;
      const far = gap(p, me);
      if (far < PASS && !this.passing.has(id)) {
        this.passing.add(id);
        const flat = Math.hypot(me.fx, me.fy) || 1;
        this.effect('plane_pass', 0.6, { pan: ((p.x - me.x) * me.fy - (p.y - me.y) * me.fx) / flat / PASS });
      } else if (far > PASS * 2.5) this.passing.delete(id);
    });
  }

  /** Czy `by` strzela prawie prosto w `me`. */
  private aimed(by: Player, me: Player): boolean {
    const far = gap(by, me) || 1;
    return far < 260 && ((me.x - by.x) * by.fx + (me.y - by.y) * by.fy + (me.z - by.z) * by.fz) / far > 0.985;
  }
}

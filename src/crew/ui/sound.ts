import type { Effect } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { groundOf, isDown, placesOf, seatOf, speedOf } from '../sim/crew.ts';
import type { Thing } from '../sim/garden.ts';
import type { CrewState, GameEvent } from '../sim/types.ts';

/** Z tylu metrów jeszcze coś słychać. */
const FAR = 70;
const CRASH: Record<Thing['kind'], { name: Effect; volume: number; rate: number }> = {
  fence: { name: 'fence_crush', volume: 0.85, rate: 1 },
  glass: { name: 'greenhouse_crush', volume: 1, rate: 1 },
  gnome: { name: 'target_gnome', volume: 0.9, rate: 1 },
  flamingo: { name: 'jump', volume: 0.6, rate: 1.3 },
  pool: { name: 'pool_crush', volume: 1, rate: 1 },
  bench: { name: 'table_break', volume: 0.7, rate: 1.1 },
};

/** Dźwięki Załogi. Wszystko słychać z miejsca, w którym stoi własny czołg. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_allotment';
  protected override readonly music = 'music_field';

  /** Jak głośno i z której strony słychać miejsce na mapie. */
  private place(state: CrewState, index: number, heading: number, x: number, y: number): { v: number; pan: number } {
    const me = state.tanks[index]!;
    const [dx, dy] = [x - me.x, y - me.y];
    const far = Math.hypot(dx, dy);
    const side = far < 1 ? 0 : (dy * Math.cos(heading) - dx * Math.sin(heading)) / far;
    return { v: Math.max(0.04, 1 - far / FAR) ** 1.6, pan: side * 0.7 };
  }

  onEvents(events: readonly GameEvent[], state: CrewState, human: number, heading: number): void {
    const { tank: mine, role } = seatOf(state, human);
    const things = groundOf(state).things;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'seats' && e.round) this.effect('crew_seats', 0.7);
      if (e.type === 'end') this.effect('jingle_round', 0.7);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      const at = 'x' in e ? e : 'tank' in e ? state.tanks[e.tank]! : null;
      if (!at) continue;
      const { v, pan } = this.place(state, mine, heading, at.x, at.y);
      const own = 'tank' in e && e.tank === mine;
      if (e.type === 'shot' && !this.effect(own ? 'tank_cannon' : 'cannon', own ? 1 : v * 0.8, { pan, wet: 0.2 })) this.gunshot(v, v, pan);
      if (e.type === 'boom' && !this.effect('mine_blast', v * 0.5, { pan, rate: 1.3 })) this.thud(v * 0.7, pan);
      if (e.type === 'hit') {
        const near = own || e.by === mine ? 1 : v * 0.7;
        if (!this.effect(e.ram ? 'car_crash' : 'tank_hit', near, { pan, wet: 0.2 })) this.clunk(near, pan);
        // Trafienie działonowego dźwięczy, żeby było je czuć bez patrzenia na punkty.
        if (e.by === mine && !own) this.effect('target_steel', 0.55, { delay: 0.05, rate: e.rear ? 1.3 : 1 });
      }
      if (e.type === 'ping') this.effect('ricochet', v, { pan });
      if (e.type === 'wreck' && !this.effect('tank_wreck', own || e.by === mine ? 1.2 : v, { pan, wet: 0.25 })) this.clunk(v, pan);
      if (e.type === 'back' && !this.effect('land', own ? 1 : v * 0.6, { pan, delay: 0.5, rate: 0.7 })) this.thud(v, pan);
      if (e.type === 'boost') this.effect('tank_boost', own ? 0.9 : v * 0.6, { pan });
      if (e.type === 'click' && own) this.effect('tank_shell_push', role === 'gunner' ? 0.8 : 0.3);
      if (e.type === 'drop' && own && !this.effect('tank_shell_drop', role === 'gunner' ? 1 : 0.5)) this.bonk(0.5);
      if (e.type === 'loaded' && own) this.effect('tank_breech', role === 'gunner' ? 0.9 : 0.5);
      if (e.type === 'crash') {
        const { name, volume, rate } = CRASH[things[e.thing]!.kind];
        const near = own ? 0.8 : v * 0.5;
        if (!this.effect(name, near * volume, { pan, rate })) this.clunk(near * 0.4, pan);
      }
      if (e.type === 'crate' && own) this.effect(e.kind === 'ammo' ? 'crate_pick' : 'repair', 0.9);
      if (e.type === 'bump' && (own || v > 0.4)) {
        const force = Math.min(1, e.speed / 14) * (own ? 0.8 : v * 0.5);
        if (!this.effect('car_crash', force, { pan, rate: 1.1 })) this.thud(force, pan);
      }
    }
  }

  empty(): void {
    if (!this.effect('gun_empty', 0.8)) this.tone({ from: 900, to: 700, time: 0.05, type: 'square', volume: 0.15 });
  }

  /** Silniki. Własny słychać zawsze, a cudze z bliska, więc da się usłyszeć, że ktoś jedzie zza altanki. */
  engines(state: CrewState, human: number, heading: number): void {
    const { tank: mine } = seatOf(state, human);
    state.tanks.forEach((tank, i) => {
      if (isDown(state, tank)) return;
      const { v, pan } = this.place(state, mine, heading, tank.x, tank.y);
      const revs = Math.min(1.4, Math.max(Math.abs(speedOf(tank)), Math.abs(tank.left - tank.right) / 2) / RULES.tank.forward);
      this.hum(`czołg ${i}`, 'engine_tank', i === mine ? 0.16 + revs * 0.1 : v * 0.16, 0.75 + revs * 0.5, i === mine ? 0 : pan);
    });
  }
}

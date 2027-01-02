import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import type { GameEvent, WorkshopState } from '../sim/types.ts';
import { bayOf, placesOf, sizeOf } from '../sim/workshop.ts';

/** Dźwięki Warsztatu. Co się dzieje daleko, to słychać ciszej i z tej strony, z której się dzieje. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_garage';
  protected override readonly music = 'music_work';
  protected override readonly ground = 'step_concrete';
  private stride = 0;

  onEvents(events: readonly GameEvent[], human: number, state: WorkshopState, yaw: number): void {
    const ear = state.players[human]!;
    for (const e of events) {
      const at = 'x' in e ? e : 'player' in e ? (e.type === 'leave' ? bayOf(state, e.player) : state.players[e.player]!) : ear;
      const [dx, dy] = [at.x - ear.x, at.y - ear.y];
      const far = Math.hypot(dx, dy);
      const near = 1 / (1 + far * 0.2);
      const pan = far < 0.6 ? 0 : Math.max(-0.8, Math.min(0.8, ((-dx * Math.cos(yaw) + dy * Math.sin(yaw)) / far) * 0.8));
      const own = 'player' in e && e.player === human;
      const heavy = (part: number) => (sizeOf(part) === 2 ? 'part_heavy' : 'part_small');
      switch (e.type) {
        case 'go': this.opening(); break;
        case 'round': this.effect('jingle_round', 0.45); break;
        case 'over': this.finale(placesOf(state)[human]!, state.players.length); break;
        case 'rush': this.effect('garage_rush', 0.7); break;
        case 'loot': if (own || e.whom === human) this.effect('garage_loot', own ? 0.7 : 0.9); break;
        case 'pick': this.effect(heavy(e.part), 0.7 * near, { pan }); break;
        case 'land': this.effect(heavy(e.part), 0.9 * near, { pan }); break;
        case 'drop': this.effect('part_small', 0.6 * near, { pan }); break;
        case 'throw': this.whoosh(0.6 * near, pan); break;
        case 'fit': this.effect('part_fit', 0.85 * near, { pan }); break;
        case 'work': if (e.task === 'pump') this.effect('sub_pump', (own ? 0.85 : 0.5) * near, { pan }); else this.effect(e.task === 'hit' ? 'piston_hit' : e.task === 'wires' ? 'part_fit' : 'wrench_turn', (own ? 0.75 : 0.5) * near, { pan }); break;
        case 'slip': if (e.task === 'pump') this.effect('sub_pump_bad', (own ? 0.8 : 0.4) * near, { pan }); else this.effect(e.task === 'wires' ? 'wires_spark' : e.task === 'hit' ? 'wrench_bonk' : 'part_steal', (own ? 0.7 : 0.35) * near, { pan }); break;
        case 'puff': {
          const loud = own ? 0.85 : e.whom === human ? Math.max(0.5, near) : 0.6 * near;
          this.effect(e.how ? 'sub_pump' : 'sub_pump_bad', loud, { pan, rate: 1 + e.over * 0.35 });
          if (e.over > 0.55) this.effect('sub_creak', loud * 0.7, { pan, rate: 1.2 + e.over * 0.3 });
          break;
        }
        case 'burst': this.effect('mine_blast', Math.max(0.45, near), { pan, rate: 1.35 }); this.effect('cloth_rip', 0.8 * near, { pan, delay: 0.05 }); break;
        case 'tight': this.effect('part_fit', 0.9 * near, { pan, rate: 1.15 }); if (own) this.effect('ui_tap', 0.5, { delay: 0.1 }); break;
        case 'dug': this.effect(heavy(e.part), 0.9 * near, { pan }); break;
        case 'pry': this.effect('part_steal', (e.whom === human ? 1 : 0.55) * (e.whom === human ? Math.max(0.5, near) : near), { pan }); break;
        case 'stolen': this.effect(heavy(e.part), (e.whom === human ? 0.9 : 0.6) * near, { pan }); break;
        case 'swing': this.whoosh((own ? 0.6 : 0.4) * near, pan); break;
        case 'bonk': if (e.with !== 'burst') this.effect(e.with === 'part' ? 'part_heavy' : 'wrench_bonk', (own || e.whom === human ? 1 : 0.7) * near, { pan }); break;
        case 'leave': this.effect('engine_alive', own ? 1 : 0.75, { pan }); this.effect('garage_gate', 0.8 * Math.max(0.4, near), { pan, delay: 0.5 }); break;
        case 'tally': this.effect('drum_roll', 0.25); break;
      }
    }
    // Grzebanie, korba i klucz powtarzają się, dopóki ktoś to robi.
    if (state.phase !== 'play') return;
    state.players.forEach((p, i) => {
      if (!p.job || p.job.kind === 'work' || p.job.kind === 'burst') return;
      const since = state.tick - p.job.at;
      if (since < 1 || since % 40 !== 1) return;
      const near = 1 / (1 + Math.hypot(p.x - ear.x, p.y - ear.y) * 0.25);
      if (near < 0.2 && i !== human) return;
      this.effect(p.job.kind === 'dig' ? 'scrap_dig' : p.job.kind === 'crank' ? 'crank_turn' : 'wrench_turn', (i === human ? 0.7 : 0.45) * near);
    });
  }

  /** Klucz terkocze razem z ręką. */
  private clicks = 0;
  spin(angle: number): void {
    this.clicks += angle;
    if (this.clicks < 3.4) return;
    this.clicks = 0;
    this.effect('wrench_turn', 0.5);
  }

  /** Własne kroki. */
  walk(state: WorkshopState, human: number): void {
    if (state.phase !== 'play') return;
    const p = state.players[human]!;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 0.6) return;
    this.stride += speed / TICKS_PER_SECOND;
    if (this.stride < 0.95) return;
    this.stride = 0;
    this.step(p.held >= 0 && sizeOf(p.held) === 2 ? 0.34 : 0.22, 0, human);
  }
}

import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import type { Hum } from '../../ui/effects.ts';
import { BALL, BIKE, CANNON, COIL, DRILL, ENGINE, FLAME, FRONT, GUN, HARPOON, HOVER, JEEP, MAGNET, MINES, MORTAR, OIL, REAR, ROCKET, ROLLER, ROOF, SAW, SIDES, SMOKE, SOUP, SPRING, TOOLS, TRACKS, TRACTOR, TRUCK, WATER } from '../data/parts.ts';
import { RULES } from '../data/rules.ts';
import { machinesOf, phaseOf } from '../sim/machines.ts';
import { MACHINES } from '../data/yards.ts';
import { gap, has, isIn, placesOf } from '../sim/scrap.ts';
import type { GameEvent, ScrapState } from '../sim/types.ts';

const ENGINES: Record<number, { hum: Hum; rate: number }> = { [JEEP]: { hum: 'engine_jeep', rate: 1 }, [TRUCK]: { hum: 'engine_truck', rate: 1 }, [TRACKS]: { hum: 'engine_tank', rate: 1 }, [HOVER]: { hum: 'plane_fly', rate: 0.75 }, [BIKE]: { hum: 'engine_bike', rate: 1 }, [TRACTOR]: { hum: 'engine_kitchen', rate: 0.9 }, [ROLLER]: { hum: 'engine_tank', rate: 0.75 } };
const SHOTS: Partial<Record<number, Effect>> = { [CANNON]: 'tank_cannon', [HARPOON]: 'hook', [MORTAR]: 'cannon', [SOUP]: 'kettle_bong' };
const TAILS: Partial<Record<number, Effect>> = { [OIL]: 'soup_splash', [ROCKET]: 'rocket', [MINES]: 'part_heavy', [SMOKE]: 'smoke_barrel', [SPRING]: 'gun_spring_fly', [TOOLS]: 'wrench_turn' };

/** Dźwięki Wojny złomów. Wszystkie są pożyczone z innych minigier. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_yard';
  /** Kiedy ostatnio brzęknęło, żeby seria z karabinu nie zagłuszyła reszty. */
  private clinked = -99;
  private sizzled = -99;
  private drilled = -99;

  onEvents(events: readonly GameEvent[], human: number, state: ScrapState): void {
    const me = state.players[human]!;
    const place = (spot: { x: number; y: number }) => {
      const d = gap(me, spot);
      return { near: Math.max(0, 1 - d / 62), pan: d < 2 ? 0 : Math.max(-0.8, Math.min(0.8, ((spot.x - me.x) * me.hy - (spot.y - me.y) * me.hx) / 24)) };
    };
    const { tick } = state;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'rest') this.effect('jingle_round', 0.6);
      if (e.type === 'ready') this.effect('garage_gate', 0.7);
      if (e.type === 'start') this.effect('engine_alive', 0.8);
      if (e.type === 'squeeze') this.effect('storm_horn', 0.7);
      if (e.type === 'machine') {
        const { near, pan } = place(machinesOf(state)[e.machine]!);
        this.effect('button_push', e.by === human ? 0.9 : 0.5 * near, { pan });
        this.effect('trap_alarm', 0.3 + 0.5 * near, { pan, delay: 0.08 });
      }
      if (e.type === 'slam') {
        const { near, pan } = place(machinesOf(state)[e.machine]!);
        this.effect('hammer_slam', near, { pan, rate: 0.7, wet: 0.3 });
        this.effect('piston_hit', 0.7 * near, { pan, rate: 0.7 });
      }
      if (e.type === 'boom') {
        const { near, pan } = place(e);
        this.effect(e.what === 'mine' || e.what === 'mortar' ? 'mine_blast' : e.what === 'barrel' ? 'bomb_blast' : 'blast', (e.what === 'wreck' ? 1 : 0.7) * near, { pan, wet: 0.3 });
      }
      if (e.type === 'splat') {
        const { near, pan } = place(e);
        this.effect('cake_splat', e.player === human ? 1 : 0.8 * near, { pan, rate: 0.85 });
        this.effect('soup_splash', e.player === human ? 0.7 : 0.4 * near, { pan, delay: 0.06 });
      }
      if (e.type === 'ignite') this.effect('whoosh_heavy', 0.8 * place(e).near, { pan: place(e).pan, rate: 0.7 });
      if (e.type === 'junk') {
        const { near, pan } = place(e);
        this.effect('car_crash', 0.85 * near, { pan, rate: 0.85 });
        if (e.by === human && e.hits) this.effect('medal', 0.5, { delay: 0.1 });
      }
      if (e.type === 'ray' && e.hit && tick - this.clinked > 8) {
        this.clinked = tick;
        this.effect('magnet_clink', 0.3 * place({ x: e.tx, y: e.ty }).near, { pan: place({ x: e.tx, y: e.ty }).pan, rate: 1.4 });
      }
      // Spudłowana grochówka też jest zdarzeniem z graczem, tylko że o numerze -1.
      if (!('player' in e) || !state.players[e.player]) continue;
      const mine = e.player === human;
      const byMe = 'by' in e && e.by === human;
      const { near, pan } = place(state.players[e.player]!);
      const loud = mine || byMe ? 1 : near * near * 0.7;
      if (e.type === 'pick') this.effect(mine ? 'part_fit' : 'wrench_turn', mine ? 0.7 : 0.08);
      if (e.type === 'done') this.effect('ready_stamp', mine ? 0.7 : 0.25);
      if (e.type === 'fire') {
        // Własny pocisk z moździerza słychać dopiero nad celem, a cudzy gwiżdże temu, na kogo leci.
        const bomb = e.roof === MORTAR ? state.junk.filter((junk) => junk.by === e.player && junk.look < 0).at(-1) : undefined;
        if (bomb) this.effect('shell_whistle', 0.7 * place(bomb).near, { pan: place(bomb).pan, delay: 0.3 });
        if (e.roof === GUN) this.effect('plane_gun', mine ? 0.3 : 0.22 * near, { pan });
        else if (SHOTS[e.roof]) this.effect(SHOTS[e.roof]!, 0.75 * loud, { pan, wet: 0.2 });
      }
      if (e.type === 'rear' && TAILS[e.rear]) this.effect(TAILS[e.rear]!, 0.7 * loud, { pan });
      if (e.type === 'bump' && e.power > 0.13) this.effect(e.power > 0.3 ? 'car_crash' : 'fence_crush', Math.min(0.9, e.power * 2) * Math.max(loud, near * 0.7), { pan });
      if (e.type === 'hit' && e.cause === 'saw' && tick - this.sizzled > 14) {
        this.sizzled = tick;
        this.effect('wires_spark', 0.45 * Math.max(loud, near * 0.5), { pan, rate: 0.7 });
      }
      if (e.type === 'hit' && (e.cause === 'drill' || e.cause === 'blades') && tick - this.drilled > 12) {
        this.drilled = tick;
        this.effect(e.cause === 'drill' ? 'gun_screw' : 'sabre_hit', 0.45 * Math.max(loud, near * 0.5), { pan, rate: e.cause === 'drill' ? 1.5 : 1.1 });
      }
      if (e.type === 'punch') {
        this.effect('glove_spring', 0.85 * loud, { pan });
        this.effect('whoosh_heavy', 0.4 * loud, { pan });
      }
      if (e.type === 'hit' && e.cause === 'fist') this.effect('punch', 0.9 * Math.max(loud, near * 0.6), { pan, rate: 0.75 });
      if (e.type === 'grab') this.effect('gun_slide', 0.9 * loud, { pan, rate: 0.7 });
      if (e.type === 'arc') {
        this.effect('wires_spark', 0.8 * Math.max(loud, near * 0.5), { pan, rate: 1.2 });
        this.effect('hook_hit', 0.3 * loud, { pan, rate: 1.6 });
      }
      if (e.type === 'fix') this.effect('repair', 0.8 * loud, { pan, delay: 0.1 });
      if (e.type === 'clang') this.effect('bucket_clang', Math.min(1, 0.4 + e.power) * Math.max(loud, near * 0.7), { pan, rate: 0.6 });
      if (e.type === 'zap') this.effect('wires_spark', 0.85 * loud, { pan });
      if (e.type === 'flip') this.effect('car_land', 0.9 * loud, { pan, delay: 0.45 });
      if (e.type === 'hook') this.effect('hook_hit', 0.8 * loud, { pan });
      if (e.type === 'crush') this.effect('car_crash', Math.max(loud, near * 0.7), { pan, rate: 0.75 });
      if (e.type === 'land') this.effect('car_land', Math.max(loud, near * 0.7), { pan, rate: 0.85 });
      if (e.type === 'tear') this.effect(e.slot === ROOF ? 'gun_broken' : e.slot === ENGINE ? 'engine_choke' : e.slot === SIDES ? 'fence_crush' : 'wheel_off', 0.8 * Math.max(loud, near * 0.5), { pan });
      if (e.type === 'wreck') {
        this.effect('wreck', 0.9 * Math.max(loud, near * 0.7), { pan });
        this.effect(e.player === human ? 'crowd_gasp' : 'crowd_cheer', 0.3, { delay: 0.25 });
        if (byMe) this.effect('medal', 0.6, { delay: 0.3 });
      }
      if (e.type === 'drop' && mine) this.effect('crate_drop', 0.6);
      if (e.type === 'alive' && mine) this.effect('crowd_cheer', 0.6);
    }
  }

  /** Silniki i to, co działa bez przerwy. Trzeba wołać w każdej klatce. */
  engines(state: ScrapState, human: number): void {
    if (state.phase !== 'fight' && state.phase !== 'rest') return;
    const me = state.players[human]!;
    state.players.forEach((p, id) => {
      if (!isIn(p)) return;
      const mine = id === human;
      const d = gap(me, p);
      // Słychać siebie i najbliższych, bo osiem silników naraz to już tylko szum.
      if (!mine && d > 26) return;
      const near = mine ? 1 : (1 - d / 26) ** 2;
      const pan = mine ? 0 : Math.max(-0.8, Math.min(0.8, ((p.x - me.x) * me.hy - (p.y - me.y) * me.hx) / 18));
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      const side = Math.abs(p.vx * p.hy - p.vy * p.hx);
      const { hum, rate } = ENGINES[p.car[0]!]!;
      if (state.tick >= p.stun) this.hum(`silnik${id}`, hum, (mine ? 0.26 : 0.3) * near * (0.55 + speed * 1.6), rate * (0.7 + speed * 2.1), pan);
      if (side > 0.06 && p.car[0] !== HOVER) this.hum(`poślizg${id}`, 'tyre_squeal', Math.min(0.22, side * 1.1) * near, 1, pan);
      const cuts = has(p, FRONT, SAW) ? 2.4 : has(p, FRONT, DRILL) ? 1.7 + p.grind * 0.006 : 0;
      if (p.front && (cuts || has(p, FRONT, FLAME))) this.hum(`przód${id}`, cuts ? 'engine_bike' : 'plane_dive', 0.3 * near, cuts || 0.6, pan);
      if (p.roof && has(p, ROOF, COIL)) this.hum(`dach${id}`, 'bomb_tick', 0.2 * near, 2, pan);
      const rolling = has(p, REAR, BALL) ? Math.hypot(p.ball.vx, p.ball.vy) : 0;
      if (rolling > 0.08) this.hum(`kula${id}`, 'target_cart', Math.min(0.2, rolling * 0.6) * near, 0.6 + rolling, pan);
      if (p.roof && (has(p, ROOF, WATER) || has(p, ROOF, MAGNET))) this.hum(`dach${id}`, has(p, ROOF, WATER) ? 'plane_dive' : 'target_cart', 0.26 * near, has(p, ROOF, WATER) ? 1.5 : 1.8, pan);
    });
    machinesOf(state).forEach((machine, k) => {
      const { phase } = phaseOf(state, k);
      const near = Math.max(0, 1 - gap(me, machine) / 40);
      const hum = ([['engine_truck', 0.5], ['plane_dive', 0.45], ['engine_tank', 1.3], ['target_cart', 1.5]] as const)[machine.kind]!;
      if (phase !== 'idle' && near && MACHINES[machine.kind]) this.hum(`maszyna${k}`, hum[0], 0.4 * near * near, hum[1]);
    });
    if (state.phase === 'fight' && state.phaseEndsAt - state.tick < RULES.yard.squeezeTicks) this.hum('prasa', 'engine_tank', 0.16, 0.5);
  }
}

import { Synth } from '../../ui/synth.ts';
import type { Effect, Hum } from '../../ui/effects.ts';
import { BALL, BIKE, CANNON, COIL, DRILL, ELECTRIC, ENGINE, FLAME, FRONT, GUN, HARPOON, HOVER, JEEP, MAGNET, MINES, MOONSHINE, MORTAR, OIL, RACE, REAR, ROCKET, ROLLER, ROOF, SAW, SIDES, SMOKE, SOUP, SPIKES, SPRING, TOOLS, TRACKS, TRACTOR, TRUCK, TYRES, WATER } from '../data/parts.ts';
import { RULES } from '../data/rules.ts';
import { machinesOf, phaseOf } from '../sim/machines.ts';
import { BEAM, GRILL, LIFT, PRESS } from '../data/yards.ts';
import { driveOf, gap, has, isIn, placesOf } from '../sim/scrap.ts';
import type { Cause, GameEvent, ScrapState } from '../sim/types.ts';

const ENGINES: Record<number, Hum> = { [JEEP]: 'engine_jeep', [TRUCK]: 'scrap_truck', [TRACKS]: 'scrap_tracks', [HOVER]: 'scrap_hover', [BIKE]: 'engine_bike', [TRACTOR]: 'scrap_tractor', [ROLLER]: 'scrap_roller' };
const SHOTS: Partial<Record<number, Effect>> = { [CANNON]: 'scrap_cannon', [HARPOON]: 'scrap_harpoon', [MORTAR]: 'scrap_mortar', [SOUP]: 'scrap_soup' };
const TAILS: Partial<Record<number, Effect>> = { [OIL]: 'scrap_oil', [ROCKET]: 'scrap_rocket', [MINES]: 'scrap_mine', [SMOKE]: 'scrap_smoke', [SPRING]: 'scrap_spring', [TOOLS]: 'wrench_turn' };
const MOTORS: Partial<Record<number, Hum>> = { [RACE]: 'scrap_race', [ELECTRIC]: 'scrap_electric' };
/** Zgniatarka nie szumi, tylko uderza. */
const RUNNING: Partial<Record<number, Hum>> = { [GRILL]: 'scrap_grill', [BEAM]: 'scrap_beam', [LIFT]: 'scrap_lift' };
/** Poniżej tej części wytrzymałości własne auto rzęzi. */
const LOW = 0.25;
/** Co słychać, gdy auto dostaje czymś, co tnie albo pali bez przerwy, i co ile ticków wolno to powtórzyć. */
const CUTS: Partial<Record<Cause, { name: Effect; every: number; loud: number }>> = { saw: { name: 'scrap_saw_cut', every: 16, loud: 0.6 }, drill: { name: 'scrap_drill_bite', every: 26, loud: 0.6 }, blades: { name: 'scrap_blades', every: 18, loud: 0.6 }, water: { name: 'scrap_water_hit', every: 40, loud: 0.45 } };

/** Dźwięki Wojny złomów. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_scrapyard';
  protected override readonly music = 'music_fight';
  /** Kiedy ostatnio brzęknęło, żeby seria z karabinu nie zagłuszyła reszty. */
  private clinked = -99;
  private readonly cut = new Map<Cause, number>();
  private tanked = -99;
  private readonly flaming = new Set<number>();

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
      if (e.type === 'squeeze') this.effect('scrap_squeeze', 0.8);
      if (e.type === 'machine') {
        const { near, pan } = place(machinesOf(state)[e.machine]!);
        this.effect('scrap_button', e.by === human ? 0.9 : 0.5 * near, { pan });
        this.effect('scrap_alarm', 0.3 + 0.5 * near, { pan, delay: 0.08 });
      }
      if (e.type === 'slam') {
        const { near, pan } = place(machinesOf(state)[e.machine]!);
        this.effect('scrap_press', near, { pan, wet: 0.2 });
      }
      if (e.type === 'boom') {
        const { near, pan } = place(e);
        this.effect(e.what === 'mine' || e.what === 'mortar' ? 'mine_blast' : e.what === 'barrel' ? 'scrap_barrel' : 'blast', (e.what === 'wreck' ? 1 : 0.7) * near, { pan, wet: 0.3 });
      }
      if (e.type === 'splat') {
        const { near, pan } = place(e);
        this.effect('scrap_soup_hit', e.player === human ? 1 : 0.8 * near, { pan });
      }
      if (e.type === 'ignite') this.effect('scrap_ignite', 0.8 * place(e).near, { pan: place(e).pan });
      if (e.type === 'junk') {
        const { near, pan } = place(e);
        this.effect('car_crash', 0.85 * near, { pan, rate: 0.85 });
        if (e.by === human && e.hits) this.effect('cue_point', 0.5, { delay: 0.1 });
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
      if (e.type === 'pick') this.effect(mine ? 'scrap_part' : 'scrap_swap', mine ? 0.7 : 0.08);
      if (e.type === 'done') this.effect('scrap_ready', mine ? 0.7 : 0.25);
      if (e.type === 'fire') {
        // Własny pocisk z moździerza słychać dopiero nad celem, a cudzy gwiżdże temu, na kogo leci.
        const bomb = e.roof === MORTAR ? state.junk.filter((junk) => junk.by === e.player && junk.look < 0).at(-1) : undefined;
        if (bomb) this.effect('shell_whistle', 0.7 * place(bomb).near, { pan: place(bomb).pan, delay: 0.3 });
        if (e.roof === GUN) this.effect('scrap_gun', mine ? 0.4 : 0.28 * near, { pan });
        else if (SHOTS[e.roof]) this.effect(SHOTS[e.roof]!, 0.75 * loud, { pan, wet: 0.2 });
      }
      if (e.type === 'rear' && TAILS[e.rear]) {
        this.effect(TAILS[e.rear]!, 0.8 * loud, { pan });
        if (e.rear === ROCKET && has(state.players[e.player]!, ENGINE, MOONSHINE)) this.effect('scrap_moonshine', 0.5 * loud, { pan, delay: 0.3 });
      }
      if (e.type === 'bump' && e.power > 0.13) {
        const hits = Math.max(loud, near * 0.7);
        this.effect(e.power > 0.3 ? 'scrap_crash' : 'scrap_bump', Math.min(0.9, e.power * 2) * hits, { pan });
        if (e.other >= 0) {
          const pair = [state.players[e.player]!, state.players[e.other]!];
          if (pair.some((p) => has(p, FRONT, SPIKES))) this.effect('scrap_spikes', 0.7 * hits, { pan });
          if (pair.some((p) => has(p, SIDES, TYRES))) this.effect('scrap_bounce', 0.7 * hits, { pan });
        }
      }
      const cut = e.type === 'hit' ? CUTS[e.cause] : undefined;
      if (e.type === 'hit' && cut && tick - (this.cut.get(e.cause) ?? -99) > cut.every) {
        this.cut.set(e.cause, tick);
        this.effect(cut.name, cut.loud * Math.max(loud, near * 0.5), { pan });
      }
      if (e.type === 'hit' && e.cause === 'machine') {
        // Zgniatarka ma własny huk przy uderzeniu, więc tu zostają kręcioła i elektromagnes.
        const machine = machinesOf(state).reduce((a, b) => (gap(b, state.players[e.player]!) < gap(a, state.players[e.player]!) ? b : a));
        if (machine.kind !== PRESS) this.effect(machine.kind === LIFT ? 'scrap_lift_drop' : 'scrap_beam', 0.9 * Math.max(loud, near * 0.6), { pan });
      }
      if (e.type === 'hit' && e.tank && tick - this.tanked > 14) {
        this.tanked = tick;
        this.effect('scrap_ignite', 0.8 * Math.max(loud, near * 0.5), { pan });
      }
      if (e.type === 'punch') {
        this.effect('scrap_fist', 0.9 * loud, { pan });
      }
      if (e.type === 'hit' && e.cause === 'fist') this.effect('scrap_fist_hit', 0.95 * Math.max(loud, near * 0.6), { pan });
      if (e.type === 'grab') this.effect('scrap_claws', 0.9 * loud, { pan });
      if (e.type === 'arc') {
        this.effect('scrap_coil', 0.85 * Math.max(loud, near * 0.5), { pan });
      }
      if (e.type === 'fix') this.effect('scrap_fix', 0.8 * loud, { pan, delay: 0.1 });
      if (e.type === 'clang') this.effect('scrap_ball', Math.min(1, 0.4 + e.power) * Math.max(loud, near * 0.7), { pan });
      if (e.type === 'zap') this.effect(e.wet ? 'scrap_wet_zap' : 'scrap_zap', 0.85 * loud, { pan });
      if (e.type === 'flip') {
        this.effect('scrap_wedge', 0.9 * loud, { pan });
        this.effect('scrap_flip', 0.9 * loud, { pan, delay: 0.4 });
      }
      if (e.type === 'stall') this.effect('engine_choke', 0.95 * Math.max(loud, near * 0.5), { pan });
      if (e.type === 'crank') this.effect(e.good ? 'crank_turn' : 'wrench_bonk', 0.8 * loud, { pan, rate: e.good ? 1 + state.players[e.player]!.cranked * 0.12 : 0.8 });
      if (e.type === 'running') this.effect('engine_alive', 0.8 * loud, { pan });
      if (e.type === 'snap') this.effect('scrap_rope', 0.8 * loud, { pan });
      if (e.type === 'hook') this.effect('scrap_harpoon_hit', 0.8 * loud, { pan });
      if (e.type === 'crush') this.effect('scrap_crash', Math.max(loud, near * 0.7), { pan, rate: 0.85 });
      if (e.type === 'land') this.effect('scrap_slam', Math.max(loud, near * 0.7), { pan });
      if (e.type === 'tear') this.effect('scrap_tear', 0.8 * Math.max(loud, near * 0.5), { pan });
      if (e.type === 'wreck') this.grunt(e.player, 'anger', 0.8 * Math.max(loud, near * 0.5), pan);
      if (e.type === 'revenge') this.grunt(e.player, 'laugh', 0.7 * loud, pan);
      if (e.type === 'flip') this.grunt(e.player, 'flight', 0.6 * loud, pan);
      if (e.type === 'wreck') {
        this.effect('scrap_wreck', 0.9 * Math.max(loud, near * 0.7), { pan });
        this.effect(e.player === human ? 'crowd_gasp' : 'crowd_cheer', 0.3, { delay: 0.25 });
        if (byMe && !mine) this.effect('cue_kill', 0.6, { delay: 0.3 });
        if (mine) this.effect('cue_dead', 0.5, { delay: 0.3 });
      }
      if (e.type === 'drop' && mine) this.effect('crate_drop', 0.6);
      if (e.type === 'revenge' && mine) this.effect('cue_big', 0.5, { delay: 0.5 });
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
      if (state.tick >= p.stun && !p.stall) this.hum(`silnik${id}`, ENGINES[p.car[0]!]!, (mine ? 0.3 : 0.32) * near * (0.55 + speed * 1.6), 0.75 + speed * 1.6, pan);
      const motor = MOTORS[p.car[ENGINE]!];
      if (mine && motor && speed > 0.05 && !p.stall) this.hum('napęd', motor, 0.12 + speed * 0.3, 0.7 + speed * 1.8);
      if (side > 0.06 && p.car[0] !== HOVER) this.hum(`poślizg${id}`, 'scrap_skid', Math.min(0.35, side * 1.6) * near, 1, pan);
      const front: Hum | null = has(p, FRONT, SAW) ? 'scrap_saw' : has(p, FRONT, DRILL) ? 'scrap_drill' : has(p, FRONT, FLAME) ? 'scrap_flame' : null;
      const flames = p.front && front === 'scrap_flame';
      if (flames && !this.flaming.has(id)) this.effect('scrap_flame_on', 0.6 * near, { pan });
      if (flames) this.flaming.add(id);
      else this.flaming.delete(id);
      if (p.front && front) this.hum(`przód${id}`, front, 0.42 * near, front === 'scrap_drill' ? 0.9 + p.grind * 0.003 : 1, pan);
      if (p.roof && has(p, ROOF, COIL)) this.hum(`dach${id}`, 'scrap_coil', 0.3 * near, 1, pan);
      if (state.tick < p.burning) this.hum(`ogień${id}`, 'scrap_burn', 0.28 * near, 1, pan);
      const rolling = has(p, REAR, BALL) ? Math.hypot(p.ball.vx, p.ball.vy) : 0;
      if (rolling > 0.08) this.hum(`kula${id}`, 'scrap_chain', Math.min(0.35, rolling) * near, 0.85 + rolling * 0.6, pan);
      if (p.roof && (has(p, ROOF, WATER) || has(p, ROOF, MAGNET))) this.hum(`dach${id}`, has(p, ROOF, WATER) ? 'scrap_water' : 'scrap_magnet', 0.34 * near, 1, pan);
    });
    machinesOf(state).forEach((machine, k) => {
      const { phase } = phaseOf(state, k);
      const near = Math.max(0, 1 - gap(me, machine) / 40);
      const hum = RUNNING[machine.kind];
      if (phase !== 'idle' && near && hum) this.hum(`maszyna${k}`, hum, 0.5 * near * near);
    });
    if (isIn(me) && me.hp < (driveOf(me).hp * LOW)) this.hum('ledwo', 'scrap_low', 0.3);
    if (state.phase === 'fight' && state.phaseEndsAt - state.tick < RULES.yard.squeezeTicks) this.hum('prasa', 'scrap_squeeze', 0.24);
  }
}

import type { Hum } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type VehicleKey } from '../data/vehicles.ts';
import { slipOf } from '../sim/drive.ts';
import { flightOf, inRace, placesOf, speedOf, WEAPON } from '../sim/race.ts';
import type { GameEvent, Racer, RallyState } from '../sim/types.ts';

/** Nagranie silnika. `pitch` powyżej 1 to wyższe obroty niż w nagraniu. */
const ENGINES: Record<VehicleKey, { hum: Hum; pitch: number }> = {
  jeep: { hum: 'engine_jeep', pitch: 1 },
  tow: { hum: 'engine_truck', pitch: 1 },
  launcher: { hum: 'engine_truck', pitch: 0.86 },
  bike: { hum: 'engine_bike', pitch: 1.05 },
  kitchen: { hum: 'engine_kitchen', pitch: 1 },
  tank: { hum: 'engine_tank', pitch: 0.95 },
};
/** Co tyle ticków poprawia się obroty silników i pisk opon. */
const HUM_TICKS = 4;
/** Tyle metrów dalej nic już nie słychać. */
const FAR = 65;

/** Dźwięki Rajdu. Wszystko słychać z miejsca kierowcy: z której strony i jak daleko. */
export class Sound extends Synth {
  protected override readonly scene = null;
  protected override readonly music = 'music_chase';
  private turn = 0;

  onEvents(events: readonly GameEvent[], state: RallyState, human: number, gas: number): void {
    const place = (x: number, y: number) => this.hear(state.racers[human]!, x, y);
    for (const e of events) {
      if (e.type === 'count') this.tone({ from: 523, time: 0.12, volume: 0.4 });
      if (e.type === 'go') this.fanfare([1047], 0.35);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.racers.length);
      if (e.type === 'boom') {
        const { v, pan } = place(e.x, e.y);
        if (!this.effect('blast', v * 1.2, { pan, wet: 0.25 })) this.clunk(v, pan);
      }
      if (e.type === 'splash') {
        const { v, pan } = place(e.x, e.y);
        this.effect('soup_splash', v, { pan });
      }
      if (!('player' in e)) continue;
      const r = state.racers[e.player]!;
      const mine = e.player === human;
      const { v, pan, far } = place(r.x, r.y);
      if (e.type === 'ready') {
        this.hiss({ time: 0.04, volume: mine ? 0.5 : 0.15, from: 1800, filter: 'bandpass', sharp: 2 });
        this.tone({ from: mine ? 660 : 440, to: mine ? 880 : 440, time: 0.1, volume: mine ? 0.35 : 0.1, delay: 0.03 });
      }
      if (e.type === 'shot') {
        if (!this.effect('rifle', v * 0.6, { pan, wet: 0.15 })) this.hiss({ time: 0.07, volume: v * 0.4, from: 2600, to: 500, pan, wet: 0.35 });
        if (e.victim === human) e.armour ? this.ricochet(0.3) : this.hiss({ time: 0.05, volume: 0.35, from: 1500, to: 400, filter: 'bandpass', sharp: 2 });
      }
      if (e.type === 'rocket' && !this.effect('rocket', v, { pan, wet: 0.2 })) this.whoosh(v, pan);
      if (e.type === 'hook' && !this.effect('hook', v * 0.9, { pan })) this.whoosh(v * 0.7, pan);
      if (e.type === 'hooked') {
        const loud = mine || e.victim === human ? 1 : v * 0.5;
        if (!this.effect('hook_hit', loud, { pan })) this.bonk(loud * 0.8, pan);
      }
      if (e.type === 'sling') this.whoosh(v * 0.8, pan);
      if (e.type === 'soup') this.whoosh(v * 0.5, pan);
      if (e.type === 'potato') {
        this.tone({ from: 260, to: 90, time: 0.12, type: 'sine', volume: v * 0.7, pan });
        this.hiss({ time: 0.12, volume: v * 0.4, from: 1400, to: 300, filter: 'bandpass', sharp: 1, pan });
      }
      if (e.type === 'cannon' && !this.effect('cannon', v * 1.2, { pan, wet: 0.2 })) this.gunshot(v * 0.9, Math.max(0, 1 - far / FAR), pan);
      if (e.type === 'choke') {
        // Kartofel ląduje w rurze i silnik się krztusi. Od pancerza się odbija.
        const loud = mine ? 1 : v * 0.6;
        if (!this.effect('potato', loud, { pan })) this.bonk(loud * 0.6, pan);
        if (!e.armour) this.effect('engine_choke', loud * 0.9, { pan, delay: 0.12 });
      }
      if (e.type === 'mortar') {
        if (!this.effect('rally_mortar', v * 1.2, { pan, wet: 0.2 })) this.gunshot(v * 0.9, Math.max(0, 1 - far / FAR), pan);
        // Świst pocisku słychać tam, gdzie zaraz spadnie, i urywa się w chwili wybuchu.
        const there = place(r.x + r.aimX, r.y + r.aimY);
        this.effect('shell_whistle', there.v * 0.7, { pan: there.pan, ends: flightOf(Math.hypot(r.aimX, r.aimY)) / TICKS_PER_SECOND });
      }
      if (e.type === 'post' && mine) this.bonk(0.5);
      if (e.type === 'prize' && mine) this.effect('cue_point', 0.6);
      if (e.type === 'broken') this.crunch(mine ? 1 : v * 0.5, pan);
      if (e.type === 'part') {
        const loud = mine ? 1 : v * 0.7;
        if (!this.effect(e.part === WEAPON ? 'gun_broken' : 'wheel_off', loud, { pan })) this.bonk(loud, pan);
      }
      if (e.type === 'fixed') {
        this.effect('repair', mine ? 0.8 : v * 0.4, { pan });
        if (mine) this.fanfare([659, 880], 0.07);
      }
      if (e.type === 'wreck' && !this.effect('wreck', mine ? 1.2 : v, { pan, wet: 0.25 })) this.clunk(mine ? 1 : v, pan);
      if (e.type === 'wreck') this.grunt(e.player, 'anger', mine ? 0.9 : v * 0.6, pan);
      if (e.type === 'fall') this.grunt(e.player, 'flight', mine ? 0.9 : v * 0.6, pan);
      if (e.type === 'knock' && e.by === human && !mine) this.grunt(human, 'laugh', 0.6);
      if (e.type === 'mult' && mine) {
        // Każdy stopień mnożnika brzmi wyżej, więc słychać go bez patrzenia.
        const from = [587, 698, 784, 1047][e.mult - 2]!;
        this.tone({ from, time: 0.08, volume: 0.28 });
        this.tone({ from: from * 1.335, time: 0.12, volume: 0.28, delay: 0.06 });
      }
      if (e.type === 'bank' && mine && e.points > 150) this.effect(e.points > 1000 ? 'cue_big' : 'cue_point', e.points > 3000 ? 0.8 : 0.6);
      if (e.type === 'lost' && mine && e.points > 150) this.effect('cue_minus', 0.7);
      if (e.type === 'lost' && e.by === human && e.taken > 0) for (let i = 0; i < 4; i++) this.tone({ from: 1320 + i * 220, time: 0.05, volume: 0.22, delay: 0.05 + i * 0.05 });
      if (e.type === 'spin' && !mine) this.hiss({ time: 0.6, volume: v * 0.5, from: 2300, to: 1500, filter: 'bandpass', sharp: 7, attack: 0.03, pan });
      if (e.type === 'knock' && e.cause !== 'soup') this.crunch(mine ? 0.8 : v * 0.4, pan);
      if (e.type === 'crash' && e.speed > 1.5) this.crunch(Math.min(1, e.speed / 9) * (mine ? 1 : v * 0.4), pan);
      if (e.type === 'bump' && e.speed > 1) this.crunch(Math.min(1, e.speed / 8) * (mine || e.other === human ? 1 : v * 0.35), pan);
      if (e.type === 'jump' && mine) this.whoosh(0.4);
      // Długi zjazd w dół, a na końcu głuche uderzenie z samego dna.
      if (e.type === 'fall') {
        this.tone({ from: mine ? 620 : 520, to: 90, time: 0.95, type: 'triangle', volume: mine ? 0.3 : v * 0.12, pan });
        if (mine) this.clunk(0.5, pan);
      }
      if (e.type === 'back' && mine) this.effect('cue_back', 0.6);
      if (e.type === 'land' && (mine || far < 25) && !this.effect('car_land', mine ? 0.9 : v * 0.4, { pan })) this.clunk(mine ? 0.7 : v * 0.3, pan);
      if (e.type === 'lap' && mine) this.effect('cue_ready', 0.6);
      if (e.type === 'flown' && mine) this.effect('cue_big', 0.7);
      if (e.type === 'finish') mine ? this.fanfare([659, 784, 1047], 0.12) : this.tone({ from: 700, time: 0.08, volume: 0.12 });
    }
    if (this.turn++ % HUM_TICKS === 0) this.engines(state, human, gas);
  }

  /** Głośność i strona, z której dobiega dźwięk. */
  private hear(me: Racer, x: number, y: number): { v: number; pan: number; far: number } {
    const [dx, dy] = [x - me.x, y - me.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    return { v: Math.max(0, 1 - far / FAR) ** 1.5, pan: (dy * me.hx - dx * me.hy) / (far + 7), far };
  }

  /** Blacha o blachę albo o bandę. */
  private crunch(volume: number, pan: number): void {
    if (!this.effect('car_crash', volume, { pan })) this.clunk(volume, pan);
  }

  /** Własny silnik i silniki rywali, którzy są blisko, a do tego własne opony w poślizgu. */
  private engines(state: RallyState, human: number, gas: number): void {
    if (state.phase === 'garage' || state.phase === 'over') return;
    const me = state.racers[human]!;
    for (const r of state.racers) {
      const mine = r === me;
      const { v, pan } = this.hear(me, r.x, r.y);
      if (!inRace(r) || state.tick < r.chokedUntil || v < 0.05) continue;
      const { key, top } = VEHICLES[r.vehicle]!;
      const push = mine ? gas > 0 : true;
      const revs = Math.min(1.25, speedOf(r) / top) * 0.85 + (push ? 0.15 : 0);
      const { hum, pitch } = ENGINES[key];
      this.hum(`silnik ${r.id}`, hum, mine ? 0.2 + revs * 0.12 + (push ? 0.06 : 0) : v * 0.14, pitch * (0.6 + revs * 0.75), mine ? 0 : pan);
    }
    const deep = Math.abs(slipOf(me).sin);
    // Opony piszczą chwilę przed tym, jak puszczą. Im głębszy kąt, tym głośniej i wyżej.
    if (me.z > 0 || deep < 0.1 || speedOf(me) < 7 || !inRace(me)) return;
    this.hum('opony', 'tyre_squeal', Math.min(0.32, deep * 0.6), 0.85 + deep * 0.4);
  }

  /** Karta w garażu. */
  flip(): void {
    this.hiss({ time: 0.03, volume: 0.25, from: 1500, filter: 'bandpass', sharp: 1.5 });
  }

  /** Sprzęt znów gotowy. */
  charged(): void {
    this.tone({ from: 740, time: 0.05, volume: 0.22 });
    this.tone({ from: 988, time: 0.08, volume: 0.22, delay: 0.05 });
  }

  alarm(): void {
    this.tone({ from: 1320, time: 0.06, type: 'square', volume: 0.12 });
  }
}

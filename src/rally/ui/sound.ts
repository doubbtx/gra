import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type VehicleKey } from '../data/vehicles.ts';
import { slipOf } from '../sim/drive.ts';
import { flightOf, inRace, placesOf, speedOf } from '../sim/race.ts';
import type { GameEvent, RallyState } from '../sim/types.ts';

/** Jak nisko i jak gęsto pyka silnik na postoju i na pełnym gazie. */
const ENGINES: Record<VehicleKey, { low: number; high: number; volume: number }> = {
  jeep: { low: 62, high: 118, volume: 0.1 },
  tow: { low: 52, high: 98, volume: 0.12 },
  launcher: { low: 48, high: 90, volume: 0.12 },
  bike: { low: 92, high: 205, volume: 0.08 },
  kitchen: { low: 58, high: 110, volume: 0.1 },
  tank: { low: 38, high: 66, volume: 0.17 },
};
/** Tyle metrów dalej nic już nie słychać. */
const FAR = 65;

/** Dźwięki Rajdu. Wszystko słychać z miejsca kierowcy: z której strony i jak daleko. */
export class Sound extends Synth {
  protected override readonly scene = null;
  private putt = 0;
  private squeal = 0;

  /** Tu zderzają się pojazdy, a nie generałowie. */
  override thud(volume: number, pan = 0): void {
    this.clunk(volume, pan);
  }

  onEvents(events: readonly GameEvent[], state: RallyState, human: number, gas: number): void {
    const place = (x: number, y: number) => {
      const me = state.racers[human]!;
      const [dx, dy] = [x - me.x, y - me.y];
      const far = Math.sqrt(dx * dx + dy * dy);
      return { v: Math.max(0, 1 - far / FAR) ** 1.5, pan: (dy * me.hx - dx * me.hy) / (far + 7), far };
    };
    for (const e of events) {
      if (e.type === 'count') this.tone({ from: 523, time: 0.12, volume: 0.4 });
      if (e.type === 'go') this.fanfare([1047], 0.35);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.racers.length);
      if (e.type === 'boom') {
        const { v, pan } = place(e.x, e.y);
        this.hiss({ time: 0.7, volume: v, from: 1800, to: 90, pan, wet: 0.6 });
        this.tone({ from: 110, to: 28, time: 0.5, type: 'sine', volume: v, pan, wet: 0.4 });
      }
      if (e.type === 'splash') {
        const { v, pan } = place(e.x, e.y);
        this.hiss({ time: 0.22, volume: v * 0.6, from: 800, to: 200, filter: 'bandpass', sharp: 1.2, attack: 0.01, pan });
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
        this.hiss({ time: 0.07, volume: v * 0.4, from: 2600, to: 500, pan, wet: 0.35 });
        this.tone({ from: 190, to: 60, time: 0.07, type: 'sine', volume: v * 0.4, pan });
        if (e.victim === human) e.armour ? this.ricochet(0.3) : this.hiss({ time: 0.05, volume: 0.35, from: 1500, to: 400, filter: 'bandpass', sharp: 2 });
      }
      if (e.type === 'rocket') this.hiss({ time: 0.8, volume: v * 0.8, from: 700, to: 2600, filter: 'bandpass', sharp: 0.8, attack: 0.04, pan, wet: 0.4 });
      if (e.type === 'hook') {
        this.whoosh(v * 0.7, pan);
        // Terkocze lina na bębnie.
        for (let i = 0; i < 7; i++) this.hiss({ time: 0.015, volume: v * 0.3, from: 2400, filter: 'bandpass', sharp: 4, delay: i * 0.045, pan });
      }
      if (e.type === 'hooked') {
        const loud = mine || e.victim === human ? 0.9 : v * 0.5;
        this.bonk(loud * 0.8, pan);
        this.tone({ from: 130, to: 175, time: 0.35, type: 'sawtooth', volume: loud * 0.12, delay: 0.05, pan });
      }
      if (e.type === 'sling') this.whoosh(v * 0.8, pan);
      if (e.type === 'soup') this.whoosh(v * 0.5, pan);
      if (e.type === 'potato') {
        this.tone({ from: 260, to: 90, time: 0.12, type: 'sine', volume: v * 0.7, pan });
        this.hiss({ time: 0.12, volume: v * 0.4, from: 1400, to: 300, filter: 'bandpass', sharp: 1, pan });
      }
      if (e.type === 'cannon') {
        this.gunshot(v * 0.9, Math.max(0, 1 - far / FAR), pan);
        this.tone({ from: 90, to: 30, time: 0.4, type: 'sine', volume: v * 0.9, pan, wet: 0.4 });
      }
      if (e.type === 'choke') {
        const loud = mine ? 0.8 : v * 0.5;
        if (e.armour) this.bonk(loud * 0.6, pan);
        // Silnik krztusi się trzy razy.
        else for (let i = 0; i < 3; i++) this.tone({ from: 120 - i * 18, to: 48, time: 0.13, type: 'sawtooth', volume: loud * 0.4, delay: i * 0.2, pan });
      }
      if (e.type === 'mortar') {
        this.gunshot(v * 0.9, Math.max(0, 1 - far / FAR), pan);
        this.tone({ from: 80, to: 26, time: 0.5, type: 'sine', volume: v, pan, wet: 0.5 });
        // Świst pocisku słychać tam, gdzie zaraz spadnie.
        const there = place(r.x + r.aimX, r.y + r.aimY);
        const flight = flightOf(Math.hypot(r.aimX, r.aimY)) / TICKS_PER_SECOND;
        this.tone({ from: 1500, to: 420, time: 0.8, type: 'sine', volume: there.v * 0.3, delay: Math.max(0, flight - 0.85), pan: there.pan });
      }
      if (e.type === 'post' && mine) this.bonk(0.5);
      if (e.type === 'prize' && mine) this.fanfare([784, 1047], 0.08);
      if (e.type === 'broken') {
        const loud = mine ? 0.8 : v * 0.4;
        this.bonk(loud, pan);
        this.hiss({ time: 0.3, volume: loud * 0.5, from: 3200, to: 900, filter: 'bandpass', sharp: 3, delay: 0.05, pan });
      }
      if (e.type === 'part') {
        // Trzask śruby, a potem metal dzwoni po drodze coraz ciszej.
        const loud = mine ? 0.9 : v * 0.6;
        this.bonk(loud, pan);
        for (let i = 0; i < 4; i++) this.tone({ from: 1180 - i * 130, to: 760 - i * 90, time: 0.16, type: 'triangle', volume: (loud * 0.34) / (1 + i * 0.6), delay: 0.03 + i * 0.13, pan, wet: 0.3 });
      }
      if (e.type === 'fixed') {
        // Klucz pneumatyczny.
        const loud = mine ? 0.5 : v * 0.3;
        for (let i = 0; i < 9; i++) this.hiss({ time: 0.02, volume: loud, from: 3000, filter: 'bandpass', sharp: 3, delay: i * 0.03, pan });
        if (mine) this.fanfare([659, 880], 0.07);
      }
      if (e.type === 'wreck') {
        const loud = mine ? 1 : v;
        this.hiss({ time: 1.1, volume: loud, from: 2000, to: 70, pan, wet: 0.7 });
        this.tone({ from: 120, to: 24, time: 0.8, type: 'sine', volume: loud, pan, wet: 0.5 });
        for (let i = 0; i < 4; i++) this.bonk(loud * 0.5, pan);
      }
      if (e.type === 'mult' && mine) {
        // Każdy stopień mnożnika brzmi wyżej, więc słychać go bez patrzenia.
        const from = [587, 698, 784, 1047][e.mult - 2]!;
        this.tone({ from, time: 0.08, volume: 0.28 });
        this.tone({ from: from * 1.335, time: 0.12, volume: 0.28, delay: 0.06 });
      }
      if (e.type === 'bank' && mine && e.points > 150) this.fanfare(e.points > 3000 ? [784, 988, 1175, 1568] : e.points > 1000 ? [784, 988, 1175] : [784, 988], 0.07);
      if (e.type === 'lost' && mine && e.points > 150) this.tone({ from: 392, to: 130, time: 0.4, type: 'sawtooth', volume: 0.2 });
      if (e.type === 'lost' && e.by === human && e.taken > 0) for (let i = 0; i < 4; i++) this.tone({ from: 1320 + i * 220, time: 0.05, volume: 0.22, delay: 0.05 + i * 0.05 });
      if (e.type === 'spin' || e.type === 'knock') {
        // Pisk opon.
        const loud = mine ? 0.7 : v * 0.5;
        this.hiss({ time: e.type === 'spin' ? 0.6 : 0.25, volume: loud, from: 2300, to: 1500, filter: 'bandpass', sharp: 7, attack: 0.03, pan });
        this.thud(loud, pan);
      }
      if (e.type === 'crash' && e.speed > 1.5) this.thud(Math.min(1, e.speed / 9) * (mine ? 0.8 : v * 0.35), pan);
      if (e.type === 'bump' && e.speed > 1) {
        const loud = Math.min(1, e.speed / 8) * (mine || e.other === human ? 0.7 : v * 0.3);
        this.thud(loud, pan);
        this.bonk(loud * 0.4, pan);
      }
      if (e.type === 'jump' && mine) this.whoosh(0.4);
      if (e.type === 'land' && (mine || far < 25)) this.thud(mine ? 0.7 : v * 0.3, pan);
      if (e.type === 'lap' && mine) this.fanfare([659, 880], 0.1);
      if (e.type === 'finish') mine ? this.fanfare([659, 784, 1047], 0.12) : this.tone({ from: 700, time: 0.08, volume: 0.12 });
    }
    this.engine(state, human, gas);
    this.tyres(state, human);
  }

  /** Pisk opon w poślizgu, tym wyższy, im głębszy kąt. */
  private tyres(state: RallyState, human: number): void {
    const r = state.racers[human]!;
    this.squeal++;
    const deep = Math.abs(slipOf(r).sin);
    // Opony piszczą chwilę przed tym, jak puszczą.
    if (r.z > 0 || deep < 0.1 || speedOf(r) < 7 || !inRace(r) || this.squeal < 6) return;
    this.squeal = 0;
    this.hiss({ time: 0.16, volume: Math.min(0.24, deep * 0.45), from: 1250 + deep * 900, to: 1150 + deep * 800, filter: 'bandpass', sharp: 6, attack: 0.03 });
  }

  /** Silnik to seria pyknięć, tym gęstszych i wyższych, im szybciej jedzie pojazd. */
  private engine(state: RallyState, human: number, gas: number): void {
    const r = state.racers[human]!;
    const { key, top } = VEHICLES[r.vehicle]!;
    if (state.phase === 'garage' || state.phase === 'over' || !inRace(r)) return;
    const { low, high, volume } = ENGINES[key];
    if (state.tick < r.chokedUntil) return;
    const revs = Math.min(1.25, speedOf(r) / top) * 0.85 + (gas > 0 ? 0.15 : 0);
    this.putt += (9 + revs * 13) / TICKS_PER_SECOND;
    if (this.putt < 1) return;
    this.putt %= 1;
    const from = low + (high - low) * revs;
    this.tone({ from: from * (0.97 + Math.random() * 0.06), to: from * 0.72, time: 0.075, type: 'sawtooth', volume: volume * (gas > 0 ? 1 : 0.6), wet: 0.03 });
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

import { Synth } from '../../ui/synth.ts';
import { RULES } from '../data/rules.ts';
import { far, isUp, placesOf, replayAt } from '../sim/fog.ts';
import type { FogState, GameEvent, Player } from '../sim/types.ts';
import { Ears } from './ears.ts';

/** Dźwięki Artylerii na ślepo. Huk przychodzi po błysku i z tej strony, z której błysnęło. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_guns';
  protected override readonly music = 'music_sneak';
  private readonly ears: Ears;
  private whistled = new Set<number>();
  private load = 0;
  private warned = -1;
  private rolling = false;
  /** Jak długo kręci się korba, żeby było słychać, kiedy lufa staje. */
  private cranked = 0;
  /** Kiedy ostatnio co zagrało, żeby w tłoku nic nie zlało się w hałas. */
  private last = new Map<string, number>();
  /** Czy gracz trzyma Shift i pcha po cichu. */
  soft = false;
  /** Dokąd patrzy gracz. Od tego zależy, co jest z lewej, a co z prawej. */
  yaw = 0;

  constructor(ears = new Ears()) {
    super();
    this.ears = ears;
  }

  onEvents(events: readonly GameEvent[], human: number, state: FogState): void {
    const me = state.players[human]!;
    const { tick } = state;
    this.ears.tick(state, human);
    // Petarda i działo brzmią tak samo, inaczej nikt by się nie nabrał.
    for (const mark of this.ears.fresh) {
      const near = Math.max(0, 1 - mark.d / 9);
      this.effect(mark.d < 2.5 ? 'fog_boom_near' : mark.d < 5.5 ? 'fog_boom_mid' : 'fog_boom_far', 0.42 + near * 0.58, { pan: this.side(mark.way.x, mark.way.y), wet: 0.06, rate: 0.97 + Math.random() * 0.06 });
    }
    this.steady(me, human, state);
    for (const e of events) {
      if (e.type === 'ready') {
        this.opening();
        this.whistled.clear();
        this.last.clear();
        Object.assign(this, { warned: -1, load: 0, rolling: false, cranked: 0 });
        this.effect('map_fog', 0.6, { delay: 0.3, wet: 0.2 });
      }
      if (e.type === 'go') this.effect('whistle', 0.7);
      if (e.type === 'calm') this.effect('fog_cease', 0.5, { wet: 0.25 });
      if (e.type === 'files') this.effect('fog_files', 1);
      if (e.type === 'verdict') this.effect('ready_stamp', 1);
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'shot' && e.by === human) this.effect('fog_shot', 1);
      if (e.type === 'throw' && e.by === human) this.effect('fog_cracker', 0.7);
      if (e.type === 'land') {
        const d = far(e, me);
        const place = { pan: this.side(e.x - me.x, e.y - me.y), wet: Math.min(0.3, d * 0.1), delay: Math.min(1.2, d * 0.2) };
        // Własny pocisk z daleka brzmi zawsze tak samo. Gdyby było słychać blachę, zdradziłby trafienie.
        if (d < 2.6) this.effect('fog_land', 1 - d * 0.28, place);
        else if (e.by === human) this.effect('fog_land_far', 0.42, place);
      }
      if (e.type === 'silent') {
        if (e.on === human) {
          this.effect('fog_wreck', 1);
          this.grunt(human, 'hit', 1);
        } else if (this.once('telefon', tick, 7)) this.effect('fog_phone', 0.32, { delay: 0.5, pan: -0.5 });
      }
      if (e.type === 'back' && e.player === human) this.effect('fog_gun', 0.6);
      if (e.type === 'squeak' && e.by !== human && isUp(me)) {
        const loud = Math.max(0, 1 - far(e, me) / RULES.squeak.hear) * 0.75;
        if (loud > 0.03 && this.once(`oś ${e.by}`, tick, 1.3)) this.effect('fog_creak', loud, { pan: this.side(e.x - me.x, e.y - me.y), wet: 0.15 });
      }
      if (e.type === 'sneeze') {
        const by = state.players[e.by]!;
        this.effect('fog_sneeze', e.by === human ? 1 : Math.max(0.28, 0.85 - far(by, me) * 0.1), { pan: e.by === human ? 0 : this.side(by.x - me.x, by.y - me.y), wet: 0.2 });
      }
    }
    if (state.phase === 'files') this.replay(state, human);
  }

  /** Czy minęło już tyle sekund od ostatniego razu. */
  private once(what: string, tick: number, seconds: number): boolean {
    if (tick - (this.last.get(what) ?? -9999) < seconds * 60) return false;
    this.last.set(what, tick);
    return true;
  }

  /** Powtórka: taśma, ołówek przy strzałach, czerwona kreska przy trafieniach, a przy własnych pieczątka. */
  private replay(state: FogState, human: number): void {
    const [from, to] = [replayAt(state, -1), replayAt(state)];
    if (to <= from) return;
    this.hum('taśma', 'fog_tape', 0.12);
    for (const shot of state.shots) {
      const { tick } = state;
      if (shot.at > from && shot.at <= to && this.once('ołówek', tick, 0.8)) this.effect('fog_pencil', 0.2, { rate: 1.5 });
      if (shot.land <= from || shot.land > to || shot.on < 0) continue;
      const [won, lost] = [shot.by === human && shot.on !== human, shot.on === human];
      if (won || lost) this.effect(won ? 'fog_mine' : 'fog_got', 0.85);
      else if (this.once('krzyżyk', tick, 0.9)) this.effect('fog_cross', 0.3, { rate: 1.6 });
    }
  }

  /** Koła, ładowanie po kolei, pocisk nad głową i szeregowy, który zaraz kichnie. */
  private steady(me: Player, human: number, state: FogState): void {
    const { tick } = state;
    const { load: was, rolling } = this;
    this.load = me.load;
    this.rolling = isUp(me) && me.to >= 0;
    if (state.phase !== 'fight' || !isUp(me)) return;
    if (this.rolling) this.hum('koła', this.soft ? 'fog_soft' : 'fog_push', this.soft ? 0.3 : 0.5);
    else if (rolling) this.effect('fog_nest', 0.7);
    const { load } = RULES.shell;
    if (was > load - 55 && me.load <= load - 55) this.effect('fog_eject', 0.6);
    if (was > load * 0.5 && me.load <= load * 0.5) this.effect('fog_shove', 0.55);
    if (was && !me.load) this.effect('fog_shut', 0.8);
    if (me.sneezeAt > tick && me.sneezeAt - tick < RULES.sneeze.warn && me.sneezeAt !== this.warned) {
      this.warned = me.sneezeAt;
      this.effect('fog_sniff', 0.8);
    }
    for (const f of state.flights) {
      if (f.what !== 'shell' || f.by === human || f.land - tick > RULES.shell.whistle || this.whistled.has(f.id)) continue;
      const d = far({ x: f.toX, y: f.toY }, me);
      if (d > RULES.blast.hear) continue;
      this.whistled.add(f.id);
      this.effect('fog_whistle', 1 - d * 0.35, { pan: this.side(f.toX - me.x, f.toY - me.y), ends: (f.land - tick) / 60 });
    }
  }

  /** Dwie korby: w bok i w górę. Skrzypią, dopóki lufa goni celownik, a gdy go dogoni, słychać, że stanęła. */
  crank({ side, lift }: { side: number; lift: number }): void {
    if (side > 0.03) this.hum('korba', 'fog_crank', Math.min(0.34, 0.12 + side * 0.4), 0.85 + side * 0.45);
    if (lift > 0.03) this.hum('śruba', 'fog_lift', Math.min(0.3, 0.1 + lift * 0.35), 0.85 + lift * 0.45);
    if (side > 0.03 || lift > 0.03) return void (this.cranked = Math.min(60, this.cranked + 1));
    if (this.cranked > 40) this.effect('fog_settle', 0.3);
    this.cranked = 0;
  }

  /** Strzał z pustej lufy, bo działo jeszcze się ładuje. */
  dry(): void {
    this.effect('fog_dry', 0.5);
  }

  /** Od -0,9 do 0,9: z której strony kierunku patrzenia. */
  private side(x: number, y: number): number {
    const long = Math.hypot(x, y) || 1;
    return Math.max(-0.9, Math.min(0.9, (-x * Math.cos(this.yaw) + y * Math.sin(this.yaw)) / long));
  }
}

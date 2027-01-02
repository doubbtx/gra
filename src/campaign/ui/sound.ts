import type { Effect, Music, Scene } from '../../ui/effects.ts';
import { Synth } from '../../ui/synth.ts';
import type { RoomInfo } from '../../online/session.ts';
import type { MinigameKey } from '../data/minigames.ts';
import type { Order } from '../sim/types.ts';

/** Co słychać po kliknięciu. Reszta przycisków ma dźwięk tam, gdzie coś robi, a nie tu. */
const CLICKS: Partial<Record<string, Effect>> = {
  nick: 'ui_ok', start: 'ui_ok', practice: 'ui_ok', play: 'ui_ok', draw: 'ui_ok', rename: 'ui_tap', war: 'ui_tap', photos: 'ui_tap', look: 'ui_card', dress: 'ui_ok',
  exit: 'ui_back', unname: 'ui_back', menu: 'ui_back', apel: 'ui_back', cancel: 'ui_back',
  terms: 'ui_card', rules: 'ui_card',
  players: 'ui_slide', rounds: 'ui_slide', level: 'ui_slide', orders: 'ui_slide', shopping: 'ui_slide', less: 'ui_slide', more: 'ui_slide',
  bots: 'ui_switch', arcade: 'ui_switch', shops: 'ui_switch', soup: 'ui_switch', strange: 'ui_switch', bets: 'ui_switch', pool: 'ui_switch', mute: 'ui_switch', faster: 'ui_switch',
  copy: 'room_copy', drop: 'map_undo', ready: 'map_orders_done', evening: 'evening_open', lobby: 'evening_again', confirm: 'map_order',
};
export const BUILT = { factory: 'map_factory', barracks: 'map_barracks', battery: 'map_battery', fort: 'map_fort' } as const;

/** Dźwięki makiety: figurki, budynki i bitwy na drewnianym stole, a także menu, pokój i apel. */
export class MapSound extends Synth {
  protected override scene: Scene = 'amb_map';
  protected override music: Music = 'music_menu';
  protected override readonly musicVolume = 0.5;

  /** Co gra teraz na mapie. Kto wraca z minigry, słyszy to samo. */
  mood(music: Music, scene: Scene = 'amb_map'): void {
    this.music = music;
    this.scene = scene;
    this.settle();
  }

  click(act: string): void {
    const name = CLICKS[act];
    if (name) this.effect(name, 0.6);
  }

  /** Dwie minigry mają na karcie własny sygnał orkiestry. */
  card(key: MinigameKey): void {
    if (key === 'submarine') this.effect('jingle_sub', 0.6, { delay: 0.5, wet: 0.15 });
    else this.effect('ui_card', 0.6, { delay: 0.3 });
  }

  /** Generał wykonuje własny rozkaz przy stole. */
  order(order: Order): void {
    if (order.act === 'march') this.effect(order.tanks > 0 ? 'map_tank_go' : 'map_drop', 0.7);
    else if (order.act === 'spy') this.effect('map_spy', 0.7);
    else if (order.act === 'build') this.effect(BUILT[order.what], 0.7);
    else if (order.act === 'recruit') this.effect(order.unit === 'tank' ? 'map_tank_new' : 'map_recruits', 0.7);
  }

  /** Wychodzi na jaw, co wszyscy zbudowali: najwyżej trzy różne odgłosy, jeden po drugim. */
  raise(what: readonly Effect[]): void {
    [...new Set(what)].slice(0, 3).forEach((name, i) => this.effect(name, 0.65, { delay: i * 0.3 }));
  }

  /** Wszystkie oddziały ruszają naraz. */
  charge(): void {
    if (!this.effect('map_march', 0.7)) this.clunk(0.5);
  }

  /** Bateria strzela, a pocisk gwiżdże nad stołem. */
  fire(mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (!this.effect('map_shell', 0.8 * v)) this.clunk(0.7 * v);
  }

  /** Pocisk spadł: na mur albo na ludzi. */
  boom(fort: boolean, mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (!this.effect('map_shell_hit', 0.8 * v)) this.clunk(0.8 * v);
    if (fort) this.effect('map_fort_fall', 0.8 * v, { delay: 0.1 });
  }

  /** Zderzenie oddziałów. `resisted` to prawda, gdy ktoś się broni. */
  clash(tanks: boolean, resisted: boolean, mine: boolean): void {
    const v = mine ? 1 : 0.55;
    if (!resisted) return;
    if (!this.effect('map_fight', 0.75 * v)) this.hiss({ time: 0.12, volume: 0.6 * v, from: 900, filter: 'bandpass', sharp: 1.5 });
    if (tanks) this.effect('tank_cannon', 0.35 * v, { delay: 0.16 });
  }

  /** Czym skończyła się bitwa: prowincja zdobyta, mury rozwalone albo atak odparty. `who` to ja, gdy ją wziąłem, straciłem albo patrzę z boku. */
  verdict(won: boolean, fort: boolean, fought: boolean, who: 'taker' | 'loser' | 'other'): void {
    const v = who === 'other' ? 0.5 : 1;
    if (won && fort) this.effect('map_fort_fall', 0.8 * v);
    if (fought) this.effect('map_fallen', 0.6 * v);
    if (!this.effect(!won ? 'map_block' : who === 'taker' ? 'map_own' : who === 'loser' ? 'map_lost' : 'map_take', 0.8 * v, { delay: 0.1 })) this.clunk(0.45 * v);
  }

  /** Ktoś wykonał tajne zadanie. */
  task(): void {
    if (!this.effect('map_task', 0.7)) this.clunk(0.4);
    this.effect('coins', 0.7, { delay: 0.4 });
  }

  /** Wypłata po minigrze, a zaraz po niej żołd. */
  income(upkeep: boolean): void {
    this.effect('map_money', 0.7, { delay: 0.3 });
    if (upkeep) this.effect('map_upkeep', 0.6, { delay: 1 });
  }

  /** Ktoś nowy wyszedł na prowadzenie w wojnie. */
  leads(me: boolean): void {
    this.effect(me ? 'jingle_steal' : 'map_lead', 0.7, { wet: 0.15 });
  }

  /** Co zmieniło się w pokoju od ostatniej wiadomości. */
  room(was: RoomInfo | null, now: RoomInfo): void {
    if (!was) return void this.effect(now.host === now.me && now.guests.length === 1 ? 'room_make' : 'room_join', 0.6);
    const { guests } = now;
    if (guests.length > was.guests.length) this.effect('room_join', 0.6);
    else if (guests.length < was.guests.length) this.effect('room_leave', 0.6);
    else {
      const changed = (test: (now: RoomInfo['guests'][number], was: RoomInfo['guests'][number]) => boolean) => guests.some((g, i) => i !== now.me && test(g, was.guests[i]!));
      if (changed((g, old) => !g.here && old.here)) this.effect('room_lost', 0.6);
      else if (changed((g, old) => g.here && !old.here)) this.effect('room_back', 0.6);
      else if (changed((g, old) => g.ready && !old.ready)) this.effect('room_ready', 0.5);
      // W nowym etapie nikt jeszcze nie jest gotowy i to nie jest cofnięcie.
      else if (now.stage === was.stage && changed((g, old) => !g.ready && old.ready) && guests.some((g) => g.ready)) this.effect('room_unready', 0.5);
    }
    if (was.stage === 'lobby' && now.stage !== 'lobby') this.effect('room_start', 0.7);
  }

  /** Koniec wojny i wiadomo, kto ją wygrał. */
  victory(): void {
    if (!this.effect('jingle_win', 0.8, { wet: 0.2 })) this.fanfare([523, 659, 784, 1047], 0.13);
  }

  /** Marsz na apel z medalami. Gra raz i cichnie, a w menu wraca zwykła muzyka. */
  parade(): void {
    this.scene = 'amb_hall';
    this.music = 'music_medals';
    super.settle();
  }

  /** Werbel, który kończy się za `seconds`, w chwili ogłoszenia złotego medalu. */
  roll(seconds: number): void {
    this.effect('drum_roll', 0.6, { ends: seconds });
  }

  /** Podnosi się żaluzja sklepu. */
  open(): void {
    this.effect('shop_open', 0.6);
  }

  /** Zapłacone. */
  /** Pieczątka z nazwą dziwnej rundy spada na zdjęcie. */
  stamp(): void {
    this.effect('ready_stamp', 0.9);
  }

  pay(): void {
    if (!this.effect('coins', 0.9)) this.tap();
  }

  /** Złoty medal wali w pierś i dzwoni, a kapsel najpierw odbija się od czapki. */
  medal(gold: boolean): void {
    if (gold) this.effect('medal_slam', 0.7);
    else if (this.effect('cap_drop', 0.7)) return void this.effect('medal', 0.6, { delay: 0.5 });
    if (this.effect(gold ? 'medal_gold' : 'medal', 0.9)) return;
    this.clunk(gold ? 0.5 : 0.35);
    this.tone({ from: gold ? 1760 : 940, to: gold ? 1740 : 880, time: gold ? 0.5 : 0.09, type: 'sine', volume: gold ? 0.22 : 0.16, delay: 0.05 });
    if (gold) this.fanfare([659, 784, 1047], 0.09);
  }

  /** Wielki medal zjeżdża spod sufitu na łańcuchu. */
  chain(): void {
    this.effect('medal_chain', 0.7);

    this.effect('crowd_gasp', 0.5, { delay: 0.7 });
  }

  /** Gaśnie światło i coś nadjeżdża z góry. */
  dark(): void {
    this.effect('hall_dark', 0.7);
    this.effect('tank_fall', 0.7, { delay: 0.45 });
  }

  /** Czołg spada na stos. */
  tank(): void {
    if (!this.effect('tank_crash', 0.8)) this.clunk(1);

    this.effect('crowd_gasp', 0.8, { delay: 0.15 });
  }

  /** Lufa pluje konfetti, a czapki lecą w górę. */
  salute(): void {
    this.effect('tank_party', 0.7);
    this.effect('hats_up', 0.7, { delay: 1.9 });
    this.effect('hats_fall', 0.7, { delay: 3.4 });
  }

  /** Kartka z podsumowaniem: wiersz po wierszu, a na końcu zwycięzca. */
  evening(rows: number): void {
    this.mood('music_evening', 'amb_hall');
    for (let i = 0; i < Math.min(rows, 6); i++) this.effect('evening_row', 0.4, { delay: 0.45 + i * 0.16 });
    this.effect('evening_crown', 0.7, { delay: 1.5 });
  }

  /** Jedno stuknięcie bębna przy losowaniu minigry. */
  reel(last: boolean): void {
    if (this.effect(last ? 'reel_stop' : 'reel_tick', last ? 0.9 : 0.6)) return;
    if (last) this.fanfare([523, 784], 0.1);
    else this.tone({ from: 880, to: 700, time: 0.03, type: 'square', volume: 0.08 });
  }

  /** Klik w prowincję albo przycisk. */
  tap(): void {
    if (!this.effect('ui_tap', 0.8)) this.tone({ from: 620, to: 480, time: 0.04, volume: 0.2 });
  }
}

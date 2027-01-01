import { Synth } from '../../ui/synth.ts';

/** Dźwięki makiety: figurki, budynki i bitwy na drewnianym stole. */
export class MapSound extends Synth {
  protected override scene: 'amb_map'|'amb_hall'='amb_map';
  override settle(){this.scene='amb_map';super.settle()}
  protected override readonly music = 'music_menu';

  /** Budowa albo rekruci na placu. */
  raise(): void {
    if (!this.effect('map_build', 0.7)) this.clunk(0.4);
  }

  /** Wszystkie oddziały ruszają naraz. */
  charge(): void {
    if (!this.effect('map_march', 0.7)) this.clunk(0.5);
  }

  /** Bateria strzela, a pocisk gwiżdże nad stołem. */
  fire(mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (!this.effect('cannon', 0.7 * v)) this.clunk(0.7 * v);
    this.effect('shell_whistle', 0.5 * v, { delay: 0.1 });
  }
  /** Pocisk spadł: na mur albo na ludzi. */
  boom(fort: boolean, mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (!this.effect('blast', 0.7 * v)) this.clunk(0.8 * v);
    if (fort) this.effect('map_fence', 0.8 * v, { delay: 0.1 });
  }

  /** Zderzenie oddziałów. `resisted` to prawda, gdy ktoś się broni. */
  clash(tanks: boolean, resisted: boolean, mine: boolean): void {
    const v = mine ? 1 : 0.55;
    if (!resisted) return;
    if (!this.effect(tanks ? 'tank_cannon' : 'map_battle', 0.7 * v)) this.hiss({ time: 0.12, volume: 0.6 * v, from: 900, filter: 'bandpass', sharp: 1.5 });
    if (tanks) this.effect('map_battle', 0.6 * v, { delay: 0.16 });
  }

  /** Czym skończyła się bitwa: prowincja zdobyta, mury rozwalone albo atak odparty. */
  verdict(won: boolean, fort: boolean, mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (won && fort) this.effect('map_fence', 0.9 * v);
    if (won ? !this.effect('map_take', 0.8 * v) : !this.effect('map_block', 0.8 * v)) this.clunk(0.45 * v);
  }

  /** Ktoś wykonał tajne zadanie. */
  task(): void {
    if (!this.effect('exam_stamp', 0.7)) this.clunk(0.4);
    this.effect('coins', 0.8, { delay: 0.25 });
  }

  /** Koniec wojny i wiadomo, kto ją wygrał. */
  victory(): void {
    if (!this.effect('jingle_win', 0.8, { wet: 0.2 })) this.fanfare([523, 659, 784, 1047], 0.13);
  }

  /** Marsz na apel z medalami. Gra raz i cichnie, a w menu wraca zwykła muzyka. */
  parade(): void {
    this.scene='amb_hall';super.settle();this.play('music_results', false);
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

import { GENERALS } from '../../data/generals.ts';
import type { RoomInfo } from '../../online/session.ts';
import type { Art } from '../../ui/figure.ts';
import { plain } from '../../ui/plain.ts';
import { isGold, MEDALS, type Gold } from '../data/medals.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { APEL, EVENING, ONLINE, powerText, TEXTS } from '../data/texts.ts';
import { medals, ranking } from '../sim/campaign.ts';
import type { Award, CampaignState, Service } from '../sim/types.ts';
import { eveningHtml } from './evening.ts';
import { Hall, type Spot } from './hall.ts';
import { medalPicture } from './medal.ts';

type Hooks = {
  /** Za tyle sekund będzie wiadomo, kto dostaje złoty medal. */
  onDrum: (seconds: number) => void;
  /** Medal zjeżdża na łańcuchu. */
  onLayer: () => void;
  onChain: () => void;
  onMedal: (gold: boolean) => void;
  /** Gaśnie światło, a po nim spada czołg. */
  onDark: () => void;
  onTank: () => void;
  onSalute: () => void;
  onWinner: (player: number) => void;
};
/** Skończona wojna: kto w niej grał, kim jest człowiek przy tym komputerze i zdjęcia z rund. `room` jest tylko w grze przez internet. */
export type War = { state: CampaignState; cast: readonly number[]; me: number; photos: readonly (HTMLCanvasElement | HTMLImageElement)[]; room: RoomInfo | null };

/** Ile sekund światło stoi na kolejnych osobach, zanim wskaże tę właściwą. Coraz dłużej, tak jak werbel. */
const HOPS = { medal: [0.24, 0.24, 0.28, 0.34, 0.42, 0.56, 0.8], winner: [0.4, 0.4, 0.5, 0.6, 0.8, 1.1] };
/** Z czego jest potęga, od dołu stosu. */
const PARTS = ['land', 'factories', 'battles', 'tasks', 'minigames'] as const;
/** Kto był blisko złota: ta sama liczba, za którą jest medal. */
const CHASED: Readonly<Record<Gold, (s: Service) => number>> = { minigames: (s) => s.minigames, conquest: (s) => s.taken, damage: (s) => s.hits };
/** Same minigry są bez medali: liczą się tylko miejsca. */
const awardsOf = (state: CampaignState): Award[] => (state.settings.arcade ? [] : medals(state));
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

const scoreOf = ({ state }: Pick<War, 'state'>, { total }: { total: number }) => (state.settings.arcade ? `${total} pkt` : APEL.score(total));

/** Podpisy pod stosami, a w nich kartka z liczbami, która wychodzi po najechaniu. Napisy z nazwisk przechodzą przez `plain`. */
export function standsHtml({ state, cast, me }: War, awards: readonly Award[]): string {
  const table = ranking(state, awards);
  const { arcade } = state.settings;
  return state.players.map(({ id }) => {
    const row = table.find((one) => one.player === id)!;
    const name = plain(GENERALS[cast[id]!]!.name);
    const won = awards.filter((a) => a.player === id);
    const rows = arcade ? [[APEL.columns.minigames, row.minigames] as const] : [...PARTS, 'gold' as const].map((key) => [APEL.columns[key], row[key]] as const);
    return `<li class="stand${id === me ? ' me' : ''}" tabindex="0" style="--uniform:${GENERALS[cast[id]!]!.uniform}">
      <p><b>${arcade ? row.total : row.total - row.gold}</b><span>${name}</span></p>
      <div class="slip"><h3>${row.place}. ${name}</h3><p>${plain(GENERALS[cast[id]!]!.country)}</p>
        ${arcade ? '' : `<dl>${rows.map(([what, n]) => `<dt>${what}</dt><dd>${n}</dd>`).join('')}<dt>${APEL.total}</dt><dd>${row.total}</dd></dl>`}
        ${won.map(({ medal, n }) => `<div class="won">${medalPicture(medal)}<p><b>${MEDALS[medal].name}</b>${MEDALS[medal].why(n)}</p></div>`).join('')}</div></li>`;
  }).join('');
}

/** Ostatni obraz apelu: kto wygrał. Główny przycisk w prawym dolnym rogu prowadzi do podsumowania, wyjście jest w lewym górnym. */
export function endHtml({ state, cast, me, room }: War, awards: readonly Award[]): string {
  const table = ranking(state, awards);
  const best = table[0]!;
  const second = table[1];
  // Remis widać po tym, że dwie osoby mają tyle samo, a tylko jedna siedzi w czołgu.
  const tie = second && second.total === best.total ? ` ${APEL.ties}` : '';
  return `<button type="button" class="link-like back" data-act="${room ? 'exit' : 'menu'}">${room ? ONLINE.leave : TEXTS.menu}</button>
    <div class="foot"><div><h1>${best.player === me ? APEL.youWin : APEL.wins(plain(GENERALS[cast[best.player]!]!.name))}</h1><p>${scoreOf({ state }, best)}.${tie}</p></div><button type="button" class="press" data-act="evening">${EVENING.open}</button></div>`;
}

/** Kartka z podsumowaniem, a pod nią następna wojna. */
export function tellHtml(war: War, awards: readonly Award[], heads: readonly string[]): string {
  const { cast, room } = war;
  const main = room
    ? room.me === room.host && !room.place ? `<button type="button" class="press" data-act="lobby">${ONLINE.again}</button>` : `<p class="slip wait">${ONLINE.hostStarts(plain(GENERALS[cast[room.host]!]!.name))}</p>`
    : `<button type="button" class="press" data-act="start">${TEXTS.again}</button>`;
  return `<button type="button" class="link-like back" data-act="apel">${EVENING.back}</button>${eveningHtml(war, awards, heads)}<div class="foot"><div></div>${main}</div>`;
}

/**
 * Apel na koniec wojny. Każdy stoi na stosie tak wysokim jak jego potęga, a złoty medal dokłada następną płytę.
 * Kapsle na pocieszenie spadają na czapkę. Przy złotym gaśnie światło, a reflektor szuka tego, kto go dostał. Zwycięzcę widać dopiero na samym końcu.
 * Ostatni obraz zostaje i jest zarazem wynikami: liczby są na kartce przy każdym stosie.
 */
export class Ceremony {
  private readonly root: HTMLElement;
  private readonly art: Art;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private hall: Hall | null = null;
  private section: HTMLElement | null = null;
  private zoom = 1;
  private war: War | null = null;
  private readonly heads: readonly string[];

  /** `heads` to obrazki głów wszystkich generałów, te same co w rankingu na mapie. */
  constructor(root: HTMLElement, art: Art, heads: readonly string[]) {
    this.root = root;
    this.heads = heads;
    this.art = art;
  }

  get open(): boolean {
    return this.section !== null;
  }

  set speed(speed: number) {
    if (this.hall) this.hall.speed = speed;
  }

  stop(): void {
    const { section } = this;
    if (!section) return;
    this.section = null;
    this.hall!.stop();
    section.inert = true;
    section.classList.add('gone');
    setTimeout(() => section.remove(), 300);
  }

  /** Otwiera podsumowanie wieczoru na ostatnim obrazie apelu albo do niego wraca. */
  tell(open: boolean): void {
    const { section, war } = this;
    if (!section?.classList.contains('done') || !war) return;
    section.classList.toggle('told', open);
    section.querySelector('.scene')!.innerHTML = open ? tellHtml(war, awardsOf(war.state), this.heads) : endHtml(war, awardsOf(war.state));
  }

  /** `zoom` to powiększenie napisów, takie samo jak na mapie. */
  resize(zoom: number): void {
    this.zoom = zoom;
    this.section?.style.setProperty('--zoom', String(zoom));
    if (this.section) this.hall!.resize();
  }

  /** Buduje salę z szeregiem. Złote płyty dochodzą dopiero z medalami. */
  private build(war: War, awards: readonly Award[]): { section: HTMLElement; hall: Hall } {
    this.stop();
    this.war = war;
    const { state, cast, photos } = war;
    const table = ranking(state, awards);
    const section = document.createElement('section');
    section.className = 'apel';
    section.style.setProperty('--zoom', String(this.zoom));
    section.innerHTML = `<ol class="stands">${standsHtml(war, awards)}</ol><div class="over"><div class="award" aria-live="polite"></div><div class="scene"></div></div>`;
    this.root.append(section);
    this.section = section;
    const hall = (this.hall ??= new Hall(this.art));
    hall.calm = this.calm.matches;
    hall.set(state.players.map(({ id }) => {
      const row = table.find((one) => one.player === id)!;
      const slabs = state.settings.arcade ? [{ name: APEL.columns.minigames, high: row.total }] : PARTS.filter((key) => row[key]).map((key) => ({ name: APEL.columns[key], high: row[key] }));
      return { general: cast[id]!, slabs: slabs.filter((slab) => slab.high > 0) };
    }), photos);
    const stands = [...section.querySelectorAll<HTMLElement>('.stand')];
    hall.onSpots = (spots: readonly Spot[]) => spots.forEach(({ x, y, top }, i) => {
      const stand = stands[i]!;
      stand.style.transform = `translate(${x}px, ${top}px) scale(${this.zoom})`;
      stand.style.setProperty('--tall', `${Math.max(0, y - top) / this.zoom}px`);
    });
    return { section, hall };
  }

  /** Cały apel. Oddaje fałsz, gdy ktoś go przerwał. */
  async play(war: War, speed: number, { onDrum, onLayer, onChain, onMedal, onDark, onTank, onSalute, onWinner }: Hooks): Promise<boolean> {
    const { state, cast, me } = war;
    const awards = awardsOf(state);
    const table = ranking(state, awards);
    const { section, hall } = this.build(war, awards);
    hall.speed = speed;
    hall.start(section);
    const running = () => this.section === section;
    const name = (player: number) => plain(GENERALS[cast[player]!]!.name);
    const paint = (player: number) => [GENERALS[cast[player]!]!.uniform, GENERALS[cast[player]!]!.trim, '#ffbf3a', '#f7eedf'];
    const board = section.querySelector<HTMLElement>('.award')!;
    const stands = [...section.querySelectorAll<HTMLElement>('.stand')];
    const totals = state.players.map(({ id }) => table.find((row) => row.player === id)!).map((row) => (state.settings.arcade ? row.total : row.total - row.gold));
    const show = (title: string, text = '') => (board.innerHTML = `<h1>${title}</h1><p>${text}</p>`);
    const tell = (text: string) => (board.querySelector('p')!.outerHTML = `<p class="news">${text}</p>`);
    const far = (on: boolean) => section.classList.toggle('near', !on);
    /** Światło skacze po ludziach i staje na tym, na kogo padło. */
    const search = async (among: readonly number[], found: number, hops: readonly number[]) => {
      onDrum(sum(hops));
      let last = -1;
      for (const [i, seconds] of hops.entries()) {
        // Przedostatni przystanek to zawsze ktoś inny, żeby do końca nie było pewne.
        const others = among.filter((id) => id !== last && (i < hops.length - 1 || id !== found));
        last = others[Math.floor(Math.random() * others.length)] ?? found;
        hall.light(last);
        await hall.wait(seconds);
        if (!running()) return;
      }
      hall.light(found);
    };

    section.querySelector('.scene')!.innerHTML = `<button type="button" class="link-like corner" data-act="faster" aria-pressed="${speed > 1}">${TEXTS.faster}</button>`;
    void hall.all(0);
    if (awards.length) {
      show(APEL.title, APEL.lead);
      await hall.wait(3);
    }
    for (const { medal, player, n } of awards) {
      if (!running()) return false;
      const why = `<b>${name(player)}.</b> ${MEDALS[medal].why(n)}`;
      if (!isGold(medal)) {
        board.innerHTML = '';
        far(false);
        await hall.zoom(player, 0.5);
        if (!running()) return false;
        show(MEDALS[medal].name, APEL.comfort);
        await hall.wait(0.5);
        if (!running()) return false;
        await hall.drop(player, medal, () => running() && onMedal(false));
        if (!running()) return false;
        tell(why);
        await hall.wait(1.9);
        continue;
      }
      board.innerHTML = '';
      hall.dim(1);
      await hall.all(0.5);
      if (!running()) return false;
      far(true);
      onChain();
      await hall.lower(medal);
      if (!running()) return false;
      // Najpierw wiadomo tylko, za co jest medal.
      show(MEDALS[medal].name, APEL.gold);
      await hall.wait(1.4);
      if (!running()) return false;
      await hall.lift();
      if (!running()) return false;
      const chase = [...state.players].sort((a, b) => CHASED[medal](b.service) - CHASED[medal](a.service)).map((p) => p.id);
      await search([player, ...chase.filter((id) => id !== player).slice(0, 2)], player, HOPS.medal);
      if (!running()) return false;
      far(false);
      await hall.zoom(player, 0.4);
      if (!running()) return false;
      await hall.strike(player, medal);
      if (!running()) return false;
      onMedal(true);
      hall.light(-1);
      hall.dim(0);
      hall.confetti(player, paint(player));
      tell(why);
      await hall.wait(1);
      if (!running()) return false;
      // Złota płyta podnosi całego człowieka i może go postawić wyżej od innych.
      const before = totals[player]!;
      totals[player] = before + CAMPAIGN.power.medal;
      const beaten = totals.flatMap((total, id) => (id !== player && total >= before && total < totals[player]! ? [name(id)] : []));
      stands[player]!.querySelector('b')!.textContent = String(totals[player]);
      tell(`<b>${name(player)}.</b> ${APEL.total}: ${powerText(totals[player]!)}. ${beaten.length ? `<b>${APEL.passes(beaten.join(', '))}</b>` : ''}`);
      await hall.raise(player, APEL.columns.gold, CAMPAIGN.power.medal, 0.45);
      if (running()) onLayer();
      await hall.wait(2.3);
    }
    if (!running()) return false;
    const winner = table[0]!.player;
    board.innerHTML = '';
    hall.dim(1);
    await hall.all(0.6);
    if (!running()) return false;
    far(true);
    show(APEL.finale);
    await search(table.slice(0, 3).map((row) => row.player), winner, HOPS.winner);
    await hall.wait(0.6);
    if (!running()) return false;
    // Gaśnie wszystko, a z ciemności spada czołg.
    board.innerHTML = '';
    hall.light(-1);
    hall.blackout(true);
    onDark();
    far(false);
    await hall.zoom(winner, 0.6, true);
    await hall.wait(0.5);
    if (!running()) return false;
    void hall.wait(0.12).then(() => running() && hall.blackout(false));
    await hall.crown(winner, 0.45, () => running() && onTank());
    if (!running()) return false;
    show(winner === me ? APEL.youWin : APEL.wins(name(winner)), `${scoreOf(war, table[0]!)}.`);
    onWinner(winner);
    await hall.wait(1.6);
    if (!running()) return false;
    onSalute();
    hall.salute(paint(winner));
    await hall.wait(1.7);
    if (!running()) return false;
    board.innerHTML = '';
    await hall.all(0.9);
    if (!running()) return false;
    far(true);
    hall.hats();
    hall.rain(paint(winner));
    section.querySelector('.scene')!.innerHTML = endHtml(war, awards);
    section.classList.add('done');
    return true;
  }

  /** Od razu ostatni obraz, dla kogoś, kto wrócił do pokoju po wojnie. */
  show(war: War): void {
    const awards = awardsOf(war.state);
    const { section, hall } = this.build(war, awards);
    const table = ranking(war.state, awards);
    for (const { medal, player } of awards) {
      hall.pin(player, medal);
      if (isGold(medal)) void hall.raise(player, APEL.columns.gold, CAMPAIGN.power.medal, 0);
    }
    section.querySelectorAll('.stand > p b').forEach((b, id) => (b.textContent = String(table.find((row) => row.player === id)!.total)));
    void hall.crown(table[0]!.player, 0, () => {});
    void hall.all(0);
    hall.start(section);
    section.querySelector('.scene')!.innerHTML = endHtml(war, awards);
    section.classList.add('done');
  }
}
